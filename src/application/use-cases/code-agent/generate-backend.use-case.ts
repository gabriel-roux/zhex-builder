/* eslint-disable prettier/prettier */

import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { BuilderFile } from '../../../domain/entities/builder-file';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { cleanMarkdownFences } from '../../../shared/utils/code-content-cleaner';
import { GenerateBackendRequestDto, GenerateBackendResponseDto } from '../../../domain/dtos/generate-backend.dto';
import { GenerateFrontendUseCase } from './generate-frontend.use-case';
import { GenerateUIUseCase } from './generate-ui.use-case';
import { GenerateIntegrationUseCase } from './generate-integration.use-case';
import { needsContext } from '../../providers/context-needs-helper';
import { executeConcurrently, groupByDependencyLevel } from '../../../shared/utils/concurrent-executor';
import { StructureValidator } from '../../../shared/utils/structure-validator';

export interface GenerateBackendRequest extends GenerateBackendRequestDto {}
export interface GenerateBackendResponse extends GenerateBackendResponseDto {}

@Injectable()
export class GenerateBackendUseCase {
  private readonly logger = new Logger(GenerateBackendUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    @Inject(forwardRef(() => GenerateFrontendUseCase))
    private readonly generateFrontendUseCase: GenerateFrontendUseCase,
    @Inject(forwardRef(() => GenerateUIUseCase))
    private readonly generateUIUseCase: GenerateUIUseCase,
    @Inject(forwardRef(() => GenerateIntegrationUseCase))
    private readonly generateIntegrationUseCase: GenerateIntegrationUseCase,
  ) {}

  async execute(request: GenerateBackendRequest): Promise<GenerateBackendResponse> {
    try {
      this.logger.log(`Generating backend for project: ${request.projectId}, run: ${request.codeRunId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar codeRun existe e está RUNNING
      const codeRun = await this.agentRunRepository.findById(request.codeRunId);
      if (!codeRun) {
        throw new Error('CodeRun não encontrado');
      }
      if (codeRun.agentType !== AgentTypeEnum.CODE) {
        throw new Error('AgentRun não é do tipo CODE');
      }
      if (codeRun.status !== AgentStatusEnum.RUNNING) {
        throw new Error(`CodeRun não está RUNNING. Status atual: ${codeRun.status}`);
      }

      // 3. Validar contexto existe e tem engineeringPlan
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      if (!context.engineeringPlan || context.engineeringPlan.trim().length === 0) {
        throw new Error('Plano de engenharia não encontrado.');
      }

      // 4. Parsear engineeringPlan
      let engineeringPlan: any = null;
      try {
        engineeringPlan = JSON.parse(context.engineeringPlan);
      } catch (parseError) {
        throw new Error(`Erro ao parsear engineering-plan.json: ${parseError.message}`);
      }

      // 5. Validar backendModules existe
      if (!engineeringPlan.backendModules || !Array.isArray(engineeringPlan.backendModules)) {
        throw new Error('Engineering plan inválido: backendModules não encontrado ou não é array');
      }

      const hasBackendModules = engineeringPlan.backendModules.length > 0;

      if (!hasBackendModules) {
        this.logger.warn('backendModules está vazio. Pulando geração de backend e indo direto para frontend.');
        
        // Buscar snapshot ativo atual
        const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
        if (!activeSnapshot) {
          throw new Error('Snapshot ativo não encontrado.');
        }

        // Buscar todos os arquivos existentes
        const allFiles = await this.fileRepository.findByProjectId(request.projectId);
        const fileTree = this.buildFileTree(allFiles);
        const totalLinesOfCode = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

        // Atualizar snapshot para indicar que backend foi pulado
        const updatedSnapshot = BuilderSnapshot.create(
          request.projectId,
          'Backend Skipped - Frontend Only',
          '2.3.2',
          fileTree,
          AgentTypeEnum.CODE.toString(),
          'Projeto frontend-only. Backend pulado.',
          activeSnapshot.context || {},
          {
            ...(activeSnapshot.agentState || {}),
            phase2Skipped: true,
            phase2Completed: false,
            phase2ModulesCount: 0,
            phase2FilesCount: 0,
            phase2SkippedAt: new Date().toISOString(),
          },
          allFiles.length,
          totalLinesOfCode,
          context.tokensUsed,
        );

        // Desativar snapshot anterior
        activeSnapshot.deactivate();
        await this.snapshotRepository.update(activeSnapshot);

        // Salvar novo snapshot
        const savedSnapshot = await this.snapshotRepository.save(updatedSnapshot);
        savedSnapshot.activate();
        await this.snapshotRepository.update(savedSnapshot);

        this.logger.log(`Snapshot updated: ${savedSnapshot.id} (${savedSnapshot.version})`);

        // Atualizar project.progress = 70% (mesmo sem backend, avançamos para frontend)
        project.progress = 70;
        await this.projectRepository.update(project);
        this.logger.log(`Project progress updated to 70%: ${project.id}`);

        // Chamar automaticamente o GenerateFrontendUseCase para iniciar fase 3
        this.logger.log('Calling GenerateFrontendUseCase to begin Phase 3 (Frontend Core)...');
        const frontendResult = await this.generateFrontendUseCase.execute({
          projectId: request.projectId,
          codeRunId: codeRun.id,
        });

        if (!frontendResult.success) {
          this.logger.error(`GenerateFrontendUseCase failed: ${frontendResult.error}`);
          throw new Error(`Erro ao gerar frontend: ${frontendResult.error}`);
        }

        this.logger.log(
          `Phase 3 (Frontend Core) completed: ${frontendResult.pages?.length || 0} pages, ${frontendResult.components?.length || 0} components generated`,
        );

        return {
          success: true,
          modules: [],
          snapshot: {
            id: savedSnapshot.id,
            version: savedSnapshot.version,
            filesCount: savedSnapshot.filesCount,
            linesOfCode: savedSnapshot.linesOfCode,
          },
          project: {
            id: project.id,
            progress: project.progress,
          },
          message: 'Backend pulado (projeto frontend-only). Frontend gerado com sucesso.',
        };
      }

      // 6. Carregar phase 2 (buildPhases[1])
      if (!engineeringPlan.buildPhases || !Array.isArray(engineeringPlan.buildPhases) || engineeringPlan.buildPhases.length < 2) {
        throw new Error('Engineering plan inválido: buildPhases[1] (Phase 2) não encontrado');
      }

      const phase2 = engineeringPlan.buildPhases[1];
      if (phase2.phase !== 2) {
        this.logger.warn(`Phase 2 esperada, mas encontrada phase ${phase2.phase}. Continuando...`);
      }

      // 7. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado.');
      }

      // 8. Buscar arquivos existentes para contexto
      const existingFiles = await this.fileRepository.findByProjectId(request.projectId);
      const existingFilePaths = existingFiles.map(f => f.path);

      // 9. Preparar para gerar arquivos
      // Sonnet 4.5 para código
      // Universal prompt + personalidade XYRON + prompt específico da fase
      const aiAdapter = this.aiAdapterFactory.createCodingAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('CODING');
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const xyronPersonality = this.xyronPrompts.buildXyronPersonalityPrompt();
      const phaseSystemPrompt = this.xyronPrompts.buildBackendSystemPrompt(
        project.name,
        project.stackType,
        project.framework || 'nestjs',
        project.language || 'typescript',
        context.requirements,
        context.architecture,
      );

      const generatedModules: Array<{ name: string; files: BuilderFile[] }> = [];
      let totalTokensUsed = 0;
      let totalLinesOfCode = 0;
      let isFirstModule = true;
      let isFirstFile = true;

      // 10. Gerar módulos backend (paralelizados com limite de concorrência)
      this.logger.log(`Generating ${engineeringPlan.backendModules.length} backend modules...`);

      // Processar módulos em paralelo (com limite de concorrência)
      const moduleResults = await executeConcurrently(
        engineeringPlan.backendModules,
        async (module: any, moduleIndex) => {
          const moduleName = (module as any).name;
          const moduleFiles: BuilderFile[] = [];
          let moduleTokensUsed = 0;
          let moduleLinesOfCode = 0;

          this.logger.log(`Generating module: ${moduleName}`);

          // Ordenar arquivos por prioridade e dependências
          const sortedFiles = this.sortFilesByDependencies((module as any).files || []);

          // Agrupar arquivos por nível de dependência
          const dependencyBatches = groupByDependencyLevel(
            sortedFiles,
            (fileItem: any) => fileItem.dependencies || [],
          );

          // Processar cada batch sequencialmente, mas arquivos dentro do batch em paralelo
          for (let batchIndex = 0; batchIndex < dependencyBatches.length; batchIndex++) {
            const batch = dependencyBatches[batchIndex];
            const isFirstBatch = batchIndex === 0;
            const isFirstFileInBatch = isFirstModule && isFirstFile && isFirstBatch;

            // Gerar arquivos do batch em paralelo
            const fileResults = await executeConcurrently(
              batch,
              async (fileItem: any, fileIndexInBatch) => {
                const filePath = fileItem.path;
                const description = fileItem.description || '';
                const fileType = this.detectFileType(filePath, fileItem.type);
                const dependencies = fileItem.dependencies || [];

                if (!filePath) {
                  throw new Error('path não encontrado');
                }

                this.logger.log(`Generating file: ${filePath}`);

                const shouldIncludeContext = needsContext(filePath, fileType);
                const contextToPass = shouldIncludeContext && isFirstFileInBatch && fileIndexInBatch === 0
                  ? {
                      requirements: context.requirements,
                      architecture: context.architecture,
                    }
                  : undefined;

                const moduleData = {
                  name: (module as any).name,
                  description: (module as any).description,
                  files: (module as any).files?.map((f: any) => ({ path: f.path, type: f.type, description: f.description })),
                };

                const fileItemAny = fileItem as any;
                const fileData = fileType === 'controller' && fileItemAny.endpoints
                  ? { endpoints: fileItemAny.endpoints }
                  : fileType === 'service' && fileItemAny.methods
                  ? { methods: fileItemAny.methods }
                  : fileType === 'repository' && fileItemAny.methods
                  ? { methods: fileItemAny.methods, entity: fileItemAny.entity }
                  : fileType === 'dto' && fileItemAny.fields
                  ? { fields: fileItemAny.fields, validation: fileItemAny.validation }
                  : undefined;

                const filePrompt = this.xyronPrompts.buildBackendFilePrompt(
                  filePath,
                  description,
                  project.name,
                  project.stackType,
                  project.framework || 'nestjs',
                  project.language || 'typescript',
                  moduleName,
                  fileType,
                  dependencies,
                  existingFilePaths,
                  moduleData,
                  fileData,
                  contextToPass,
                );

                const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = 
                  isFirstFileInBatch && fileIndexInBatch === 0
                    ? [
                        { role: 'system' as const, content: xyronPersonality },
                        { role: 'system' as const, content: phaseSystemPrompt },
                      ]
                    : [];

                const aiResponse = await aiAdapter.generateText({
                  prompt: filePrompt,
                  systemPrompt: isFirstFileInBatch && fileIndexInBatch === 0 ? universalSystemPrompt : undefined,
                  conversationHistory,
                  maxTokens: 6000,
                  model,
                  temperature: 0.2,
                  timeout: 120000, // 120s para código
                });

                const cleanedContent = cleanMarkdownFences(aiResponse.content);
                const builderFile = BuilderFile.create(
                  request.projectId,
                  filePath,
                  cleanedContent,
                  AgentTypeEnum.CODE,
                  true,
                );

                const savedFile = await this.fileRepository.save(builderFile);

                // Validar estrutura
                const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
                if (!validation.isValid) {
                  this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
                }

                this.logger.log(`File ${filePath} generated and saved (tokens: ${aiResponse.tokensUsed}, lines: ${savedFile.linesOfCode})`);

                return {
                  file: savedFile,
                  tokensUsed: aiResponse.tokensUsed,
                  filePath,
                };
              },
              {
                concurrency: 6, // 6 arquivos simultâneos por batch
                continueOnError: true,
              },
            );

            // Processar resultados do batch
            for (const fileResult of fileResults) {
              if (fileResult.error) {
                this.logger.error(`Error generating file: ${fileResult.error.message}`);
                continue;
              }

              if (fileResult.result) {
                moduleFiles.push(fileResult.result.file);
                moduleTokensUsed += fileResult.result.tokensUsed;
                moduleLinesOfCode += fileResult.result.file.linesOfCode;
                existingFilePaths.push(fileResult.result.filePath);
              }
            }

            if (isFirstFile) isFirstFile = false;
          }

          this.logger.log(`Module ${moduleName} completed: ${moduleFiles.length} files generated`);

          return {
            moduleName,
            files: moduleFiles,
            tokensUsed: moduleTokensUsed,
            linesOfCode: moduleLinesOfCode,
          };
        },
        {
          concurrency: 4, // 4 módulos simultâneos
          continueOnError: true,
          onProgress: (completed, total) => {
            this.logger.log(`Module progress: ${completed}/${total} modules completed`);
          },
        },
      );

      // Processar resultados dos módulos
      for (const moduleResult of moduleResults) {
        if (moduleResult.error) {
          this.logger.error(`Error generating module: ${moduleResult.error.message}`);
          continue;
        }

        if (moduleResult.result) {
          generatedModules.push({
            name: moduleResult.result.moduleName,
            files: moduleResult.result.files,
          });
          totalTokensUsed += moduleResult.result.tokensUsed;
          totalLinesOfCode += moduleResult.result.linesOfCode;
        }
      }

      if (isFirstModule) isFirstModule = false;

      // 11. Construir fileTree atualizado
      const allFiles = await this.fileRepository.findByProjectId(request.projectId);
      const fileTree = this.buildFileTree(allFiles);

      // Calcular total de linhas de código de todos os arquivos
      const totalLinesOfCodeAllFiles = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

      // 12. Atualizar contexto com tokens usados
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);
      this.logger.log(`Backend generation tokens used: ${totalTokensUsed}`);

      // 13. Atualizar snapshot (v2.3.2)
      const phase2FilesCount = generatedModules.reduce((sum, m) => sum + m.files.length, 0);
      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Backend Core Completed',
        '2.3.2',
        fileTree,
        AgentTypeEnum.CODE.toString(),
        `Backend core gerado. ${generatedModules.length} módulos, ${allFiles.length} arquivos totais.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase2Completed: true,
          phase2ModulesCount: generatedModules.length,
          phase2FilesCount,
          phase2CompletedAt: new Date().toISOString(),
        },
        allFiles.length,
        totalLinesOfCodeAllFiles,
        context.tokensUsed,
      );

      // Desativar snapshot anterior
      activeSnapshot.deactivate();
      await this.snapshotRepository.update(activeSnapshot);

      // Salvar novo snapshot
      const savedSnapshot = await this.snapshotRepository.save(updatedSnapshot);
      savedSnapshot.activate();
      await this.snapshotRepository.update(savedSnapshot);

      this.logger.log(`Snapshot updated: ${savedSnapshot.id} (${savedSnapshot.version})`);

      // 14. Atualizar project.progress = 70%
      project.progress = 70;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 70%: ${project.id}`);

      // 15. Chamar Frontend e UI em paralelo após Backend
      this.logger.log('Calling GenerateFrontendUseCase and GenerateUIUseCase in parallel (Phase 3 & 4)...');
      const [frontendResult, uiResult] = await Promise.all([
        this.generateFrontendUseCase.execute({
          projectId: request.projectId,
          codeRunId: codeRun.id,
        }),
        this.generateUIUseCase.execute({
          projectId: request.projectId,
          codeRunId: codeRun.id,
        }),
      ]);

      if (!frontendResult.success) {
        this.logger.error(`GenerateFrontendUseCase failed: ${frontendResult.error}`);
        throw new Error(`Erro ao gerar frontend: ${frontendResult.error}`);
      }

      if (!uiResult.success) {
        this.logger.error(`GenerateUIUseCase failed: ${uiResult.error}`);
        throw new Error(`Erro ao gerar UI: ${uiResult.error}`);
      }

      this.logger.log(
        `Phase 3 (Frontend) completed: ${frontendResult.pages?.length || 0} pages, ${frontendResult.components?.length || 0} components`,
      );
      this.logger.log(
        `Phase 4 (UI) completed: ${uiResult.primitives?.length || 0} primitives, ${uiResult.components?.length || 0} components`,
      );

      // Atualizar progress para 80% (Frontend + UI completos)
      project.progress = 80;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 80%: ${project.id}`);

      // 16. Garantir que o snapshot tenha ambas as fases marcadas como completas
      // (resolvendo race condition quando ambos atualizam em paralelo)
      const finalSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!finalSnapshot) {
        throw new Error('Snapshot ativo não encontrado após Frontend e UI completarem.');
      }

      const currentAgentState = finalSnapshot.agentState || {};
      
      // Merge do agentState garantindo que ambas as fases estejam completas
      const mergedAgentState = {
        ...currentAgentState,
        // Garantir Phase 3 (Frontend) está completa
        phase3Completed: true,
        phase3PagesCount: frontendResult.pages?.length || 0,
        phase3ComponentsCount: frontendResult.components?.length || 0,
        phase3HooksCount: frontendResult.hooks?.length || 0,
        phase3ProvidersCount: frontendResult.providers?.length || 0,
        phase3CompletedAt: new Date().toISOString(),
        // Garantir Phase 4 (UI) está completa
        phase4Completed: true,
        phase4TokensCount: uiResult.tokens?.files?.length || 0,
        phase4PrimitivesCount: uiResult.primitives?.length || 0,
        phase4ComponentsCount: uiResult.components?.length || 0,
        phase4LayoutsCount: uiResult.layouts?.length || 0,
        phase4AnimationsCount: uiResult.animations?.length || 0,
        phase4CompletedAt: new Date().toISOString(),
      };

      // Atualizar snapshot com agentState merged
      finalSnapshot.agentState = mergedAgentState;
      await this.snapshotRepository.update(finalSnapshot);
      
      this.logger.log(
        `Snapshot agentState merged and updated: phase3Completed=${mergedAgentState.phase3Completed}, phase4Completed=${mergedAgentState.phase4Completed}`,
      );

      // 17. Chamar GenerateIntegrationUseCase após garantir snapshot atualizado
      this.logger.log('Calling GenerateIntegrationUseCase to begin Phase 5 (Integration & Runtime Binding)...');
      const integrationResult = await this.generateIntegrationUseCase.execute({
        projectId: request.projectId,
        codeRunId: codeRun.id,
      });

      if (!integrationResult.success) {
        this.logger.error(`GenerateIntegrationUseCase failed: ${integrationResult.error}`);
        throw new Error(`Erro ao gerar integração: ${integrationResult.error}`);
      }

      this.logger.log(
        `🎉 Phase 5 (Integration & Runtime Binding) completed! Project is now COMPLETE and ready to run.`,
      );

      // 17. Disparar evento build.completed
      // O evento será disparado pelo GenerateIntegrationUseCase
      this.logger.log(
        `✅ Phase 5 completed. build.completed will be dispatched by GenerateIntegrationUseCase for project: ${request.projectId}`,
      );

      // 16. Retornar resposta
      return {
        success: true,
        modules: generatedModules.map(m => ({
          name: m.name,
          files: m.files.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        })),
        snapshot: {
          id: savedSnapshot.id,
          version: savedSnapshot.version,
          filesCount: savedSnapshot.filesCount,
          linesOfCode: savedSnapshot.linesOfCode,
        },
        project: {
          id: project.id,
          progress: project.progress,
        },
        message: `Backend core gerado com sucesso! ${generatedModules.length} módulos, ${allFiles.length} arquivos totais.`,
      };
    } catch (error) {
      this.logger.error(`Error generating backend: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar backend',
        message: `Erro ao gerar backend: ${error.message}`,
      };
    }
  }

  /**
   * Sort files by dependencies (files without dependencies first)
   */
  private sortFilesByDependencies(
    files: Array<{ path: string; description?: string; type?: string; dependencies?: string[] }>,
  ): Array<{ path: string; description?: string; type?: string; dependencies?: string[] }> {
    const sorted: Array<{ path: string; description?: string; type?: string; dependencies?: string[] }> = [];
    const remaining = [...files];
    const processed = new Set<string>();

    while (remaining.length > 0) {
      let progress = false;

      for (let i = remaining.length - 1; i >= 0; i--) {
        const file = remaining[i];
        const deps = file.dependencies || [];
        const allDepsProcessed = deps.every(dep => processed.has(dep));

        if (deps.length === 0 || allDepsProcessed) {
          sorted.push(file);
          processed.add(file.path);
          remaining.splice(i, 1);
          progress = true;
        }
      }

      if (!progress) {
        // Circular dependency or missing dependency - add remaining files anyway
        this.logger.warn('Possible circular dependency or missing dependency detected. Adding remaining files.');
        sorted.push(...remaining);
        break;
      }
    }

    return sorted;
  }

  /**
   * Detect file type from path
   */
  private detectFileType(filePath: string, explicitType?: string): 'module' | 'controller' | 'service' | 'repository' | 'entity' | 'dto' | 'schema' | 'migration' | 'other' {
    if (explicitType) {
      const validTypes = ['module', 'controller', 'service', 'repository', 'entity', 'dto', 'schema', 'migration', 'other'];
      if (validTypes.includes(explicitType)) {
        return explicitType as any;
      }
    }

    const lowerPath = filePath.toLowerCase();
    if (lowerPath.includes('.module.ts') || lowerPath.includes('.module.js')) return 'module';
    if (lowerPath.includes('.controller.ts') || lowerPath.includes('.controller.js')) return 'controller';
    if (lowerPath.includes('.service.ts') || lowerPath.includes('.service.js')) return 'service';
    if (lowerPath.includes('.repository.ts') || lowerPath.includes('.repository.js')) return 'repository';
    if (lowerPath.includes('.entity.ts') || lowerPath.includes('.entity.js')) return 'entity';
    if (lowerPath.includes('/dto/') || lowerPath.includes('.dto.ts') || lowerPath.includes('.dto.js')) return 'dto';
    if (lowerPath.includes('schema.prisma')) return 'schema';
    if (lowerPath.includes('migration') || lowerPath.includes('migrations/')) return 'migration';

    return 'other';
  }

  /**
   * Build file tree structure from files
   */
  private buildFileTree(files: BuilderFile[]): Record<string, any> {
    const tree: Record<string, any> = {};

    for (const file of files) {
      const parts = file.path.split('/').filter(p => p.length > 0);
      let current = tree;

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isLast = i === parts.length - 1;

        if (isLast) {
          // É um arquivo
          // Se já existe um diretório com esse nome, isso é um erro de estrutura
          // Mas vamos sobrescrever para evitar crash
          if (current[part] && current[part].type === 'directory') {
            this.logger.warn(
              `Conflict: path ${file.path} conflicts with existing directory. Overwriting.`,
            );
          }
          current[part] = {
            type: 'file',
            path: file.path,
            size: file.size,
            linesOfCode: file.linesOfCode,
            extension: file.extension,
            status: file.status,
            generatedBy: file.generatedBy,
            createdAt: file.createdAt.toISOString(),
          };
        } else {
          // É um diretório
          if (!current[part]) {
            current[part] = {
              type: 'directory',
              children: {},
            };
          } else if (current[part].type !== 'directory') {
            // Se já existe um arquivo com esse nome, criar um diretório e mover o arquivo
            this.logger.warn(
              `Conflict: directory ${part} conflicts with existing file. Creating directory structure.`,
            );
            current[part] = {
              type: 'directory',
              children: {},
            };
          }
          // Garantir que children existe
          if (!current[part].children) {
            current[part].children = {};
          }
          current = current[part].children;
        }
      }
    }

    return tree;
  }
}

