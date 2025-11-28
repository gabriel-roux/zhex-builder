/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { BuilderFile } from '../../../domain/entities/builder-file';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { cleanMarkdownFences } from '../../../shared/utils/code-content-cleaner';
import { GenerateRootStructureRequestDto, GenerateRootStructureResponseDto } from '../../../domain/dtos/generate-root-structure.dto';
import { GenerateBackendUseCase } from './generate-backend.use-case';
import { needsContext } from '../../providers/context-needs-helper';
import { executeConcurrently } from '../../../shared/utils/concurrent-executor';
import { StructureValidator } from '../../../shared/utils/structure-validator';

export interface GenerateRootStructureRequest extends GenerateRootStructureRequestDto {}
export interface GenerateRootStructureResponse extends GenerateRootStructureResponseDto {}

@Injectable()
export class GenerateRootStructureUseCase {
  private readonly logger = new Logger(GenerateRootStructureUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly generateBackendUseCase: GenerateBackendUseCase,
  ) {}

  async execute(request: GenerateRootStructureRequest): Promise<GenerateRootStructureResponse> {
    try {
      this.logger.log(`Generating root structure for project: ${request.projectId}, run: ${request.codeRunId}`);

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
      if (codeRun.projectId !== request.projectId) {
        throw new Error('CodeRun não pertence ao projeto');
      }

      // 3. Validar contexto existe e tem engineeringPlan
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      if (!context.engineeringPlan || context.engineeringPlan.trim().length === 0) {
        throw new Error('Plano de engenharia não encontrado. Execute o EngineerPlanUseCase primeiro.');
      }

      // 4. Parsear engineeringPlan
      let engineeringPlan: any = null;
      try {
        engineeringPlan = JSON.parse(context.engineeringPlan);
      } catch (parseError) {
        this.logger.error(`Error parsing engineering plan: ${parseError.message}`);
        throw new Error(`Erro ao parsear engineering-plan.json: ${parseError.message}`);
      }

      // 5. Validar rootStructure existe e é array
      if (!engineeringPlan.rootStructure || !Array.isArray(engineeringPlan.rootStructure)) {
        throw new Error('Engineering plan inválido: rootStructure não encontrado ou não é array');
      }

      if (engineeringPlan.rootStructure.length === 0) {
        throw new Error('Engineering plan inválido: rootStructure está vazio');
      }

      // 6. Carregar phase 1 (buildPhases[0])
      if (!engineeringPlan.buildPhases || !Array.isArray(engineeringPlan.buildPhases) || engineeringPlan.buildPhases.length === 0) {
        throw new Error('Engineering plan inválido: buildPhases não encontrado ou vazio');
      }

      const phase1 = engineeringPlan.buildPhases[0];
      if (phase1.phase !== 1) {
        this.logger.warn(`Phase 1 esperada, mas encontrada phase ${phase1.phase}. Continuando...`);
      }

      // 7. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado. Execute o CodeAgentStartUseCase primeiro.');
      }

      // 8. Preparar para gerar arquivos - Sonnet 4.5 para código
      // System prompts serão passados apenas na primeira iteração
      const aiAdapter = this.aiAdapterFactory.createCodingAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('CODING');
      
      // Preparar system prompts (serão passados apenas na primeira iteração)
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const xyronPersonality = this.xyronPrompts.buildXyronPersonalityPrompt();
      const phaseSystemPrompt = this.xyronPrompts.buildCodeGenerationSystemPrompt(
        project.name,
        project.stackType,
        project.framework,
        project.language,
      );

      const generatedFiles: BuilderFile[] = [];
      let totalTokensUsed = 0;
      let totalLinesOfCode = 0;

      // 9. Gerar arquivos em rootStructure (primeiro sequencial, demais paralelos)
      this.logger.log(`Generating ${engineeringPlan.rootStructure.length} root structure files...`);

      // Separar primeiro arquivo dos demais
      const firstFileItem = engineeringPlan.rootStructure[0];
      const remainingFiles = engineeringPlan.rootStructure.slice(1);

      // Gerar primeiro arquivo sequencialmente (para passar system prompts)
      if (firstFileItem) {
        // Pular diretórios - eles são criados automaticamente quando arquivos são salvos dentro deles
        if (firstFileItem.type === 'directory') {
          this.logger.log(`Skipping directory: ${firstFileItem.filePath || firstFileItem.path} (directories are created automatically)`);
        } else {
          const firstFilePath = firstFileItem.filePath || firstFileItem.path;
          const firstDescription = firstFileItem.description || '';

          if (firstFilePath) {
          try {
            this.logger.log(`Generating file 1/${engineeringPlan.rootStructure.length}: ${firstFilePath}`);

            const shouldIncludeContext = needsContext(firstFilePath);
            const contextToPass = shouldIncludeContext
              ? {
                  requirements: context.requirements,
                  design: context.design,
                  architecture: context.architecture,
                }
              : undefined;

            const filePrompt = this.xyronPrompts.buildFileGenerationPrompt(
              firstFilePath,
              firstDescription,
              project.name,
              project.stackType,
              project.framework,
              project.language,
              contextToPass,
            );

            const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
              { role: 'system' as const, content: xyronPersonality },
              { role: 'system' as const, content: phaseSystemPrompt },
            ];

            const aiResponse = await aiAdapter.generateText({
              prompt: filePrompt,
              systemPrompt: universalSystemPrompt,
              conversationHistory,
              maxTokens: 4000,
              temperature: 0.2,
              model,
              timeout: 120000, // 120s para código
            });

            totalTokensUsed += aiResponse.tokensUsed;
            this.logger.log(`File ${firstFilePath} generated (tokens: ${aiResponse.tokensUsed})`);

            const cleanedContent = cleanMarkdownFences(aiResponse.content);
            const builderFile = BuilderFile.create(
              request.projectId,
              firstFilePath,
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
            generatedFiles.push(savedFile);
            totalLinesOfCode += savedFile.linesOfCode;

            this.logger.log(`File saved: ${savedFile.id} (${savedFile.linesOfCode} lines, ${savedFile.size} bytes)`);
          } catch (fileError) {
            this.logger.error(`Error generating first file ${firstFilePath}: ${fileError.message}`, fileError.stack);
          }
        }
        }
      }

      // Gerar demais arquivos em paralelo
      if (remainingFiles.length > 0) {
        this.logger.log(`Generating remaining ${remainingFiles.length} files in parallel...`);

        const parallelResults = await executeConcurrently(
          remainingFiles,
          async (fileItem: any, index) => {
            // Pular diretórios - eles são criados automaticamente quando arquivos são salvos dentro deles
            if (fileItem.type === 'directory') {
              this.logger.log(`Skipping directory: ${fileItem.filePath || fileItem.path} (directories are created automatically)`);
              return null;
            }

            const filePath = fileItem.filePath || fileItem.path;
            const description = fileItem.description || '';

            if (!filePath) {
              throw new Error('filePath não encontrado');
            }

            this.logger.log(`Generating file ${index + 2}/${engineeringPlan.rootStructure.length}: ${filePath}`);

            const shouldIncludeContext = needsContext(filePath);
            const contextToPass = shouldIncludeContext
              ? {
                  requirements: context.requirements,
                  design: context.design,
                  architecture: context.architecture,
                }
              : undefined;

            const filePrompt = this.xyronPrompts.buildFileGenerationPrompt(
              filePath,
              description,
              project.name,
              project.stackType,
              project.framework,
              project.language,
              contextToPass,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt: filePrompt,
              systemPrompt: undefined, // Não passa system prompt para arquivos paralelos
              conversationHistory: [], // Conversation history vazio para paralelos
              maxTokens: 4000,
              temperature: 0.2,
              model,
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
            };
          },
          {
            concurrency: 8, // 8 requisições simultâneas (reduzido de 12)
            continueOnError: true,
            onProgress: (completed, total) => {
              if (completed % 5 === 0 || completed === total) {
                this.logger.log(`Progress: ${completed}/${total} files generated`);
              }
            },
          },
        );

        // Processar resultados paralelos
        for (const result of parallelResults) {
          if (result.error) {
            this.logger.error(`Error generating file: ${result.error.message}`);
            continue;
          }

          if (result.result) {
            generatedFiles.push(result.result.file);
            totalTokensUsed += result.result.tokensUsed;
            totalLinesOfCode += result.result.file.linesOfCode;
          }
        }
      }

      // 10. Construir fileTree atualizado
      const allFiles = await this.fileRepository.findByProjectId(request.projectId);
      const fileTree = this.buildFileTree(allFiles);

      // 11. Atualizar contexto com tokens usados
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);

      // 12. Atualizar snapshot (v2.3.1)
      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Root Structure Completed',
        '2.3.1',
        fileTree,
        AgentTypeEnum.CODE.toString(),
        `Estrutura base do projeto gerada. ${generatedFiles.length} arquivos criados.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase1Completed: true,
          phase1FilesCount: generatedFiles.length,
          phase1CompletedAt: new Date().toISOString(),
        },
        allFiles.length, // filesCount
        totalLinesOfCode, // linesOfCode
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

      // 13. Atualizar project.progress = 60%
      project.progress = 60;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 60%: ${project.id}`);

      // 14. Marcar phase como COMPLETED
      this.logger.log(`Phase 1 (Root Structure) completed: ${generatedFiles.length} files generated`);

      // 15. Chamar automaticamente o GenerateBackendUseCase para iniciar fase 2
      this.logger.log('Calling GenerateBackendUseCase to begin Phase 2 (Backend Core)...');
      const backendResult = await this.generateBackendUseCase.execute({
        projectId: request.projectId,
        codeRunId: codeRun.id,
      });

      if (!backendResult.success) {
        this.logger.error(`GenerateBackendUseCase failed: ${backendResult.error}`);
        throw new Error(`Erro ao gerar backend: ${backendResult.error}`);
      }

      this.logger.log(
        `Phase 2 (Backend Core) completed: ${backendResult.modules?.length || 0} modules generated`,
      );

      // 16. Disparar evento build.phase.3.start
      // O evento será disparado pelo GenerateBackendUseCase
      this.logger.log(
        `✅ Phase 2 completed. build.phase.3.start will be dispatched by GenerateBackendUseCase for project: ${request.projectId}`,
      );

      // 16. Retornar resposta
      return {
        success: true,
        files: generatedFiles.map(f => ({
          id: f.id,
          path: f.path,
          size: f.size,
          linesOfCode: f.linesOfCode,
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
        message: `Estrutura base gerada com sucesso! ${generatedFiles.length} arquivos criados.`,
      };
    } catch (error) {
      this.logger.error(`Error generating root structure: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar estrutura base',
        message: `Erro ao gerar estrutura base: ${error.message}`,
      };
    }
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

