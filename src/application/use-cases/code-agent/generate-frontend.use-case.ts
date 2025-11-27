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
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { HektorPromptsProvider } from '../../providers/hektor-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { cleanMarkdownFences } from '../../../shared/utils/code-content-cleaner';
import { GenerateFrontendRequestDto, GenerateFrontendResponseDto } from '../../../domain/dtos/generate-frontend.dto';
import { GenerateUIUseCase } from './generate-ui.use-case';
import { needsContext } from '../../providers/context-needs-helper';

export interface GenerateFrontendRequest extends GenerateFrontendRequestDto {}
export interface GenerateFrontendResponse extends GenerateFrontendResponseDto {}

@Injectable()
export class GenerateFrontendUseCase {
  private readonly logger = new Logger(GenerateFrontendUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly hektorPrompts: HektorPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly generateUIUseCase: GenerateUIUseCase,
  ) {}

  async execute(request: GenerateFrontendRequest): Promise<GenerateFrontendResponse> {
    try {
      this.logger.log(`Generating frontend for project: ${request.projectId}, run: ${request.codeRunId}`);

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

      // 5. Validar frontendPages e uiComponents
      if (!engineeringPlan.frontendPages || !Array.isArray(engineeringPlan.frontendPages)) {
        this.logger.warn('frontendPages não encontrado ou não é array. Continuando sem páginas...');
      }

      if (!engineeringPlan.uiComponents || !Array.isArray(engineeringPlan.uiComponents)) {
        this.logger.warn('uiComponents não encontrado ou não é array. Continuando sem componentes...');
      }

      const hasFrontendPages = engineeringPlan.frontendPages && engineeringPlan.frontendPages.length > 0;
      const hasUIComponents = engineeringPlan.uiComponents && engineeringPlan.uiComponents.length > 0;

      if (!hasFrontendPages && !hasUIComponents) {
        this.logger.warn('Nenhuma página ou componente frontend para gerar. Pulando Phase 3 (Frontend) e indo direto para Phase 4 (UI)...');
        
        // Buscar snapshot ativo atual
        const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
        if (!activeSnapshot) {
          throw new Error('Snapshot ativo não encontrado.');
        }

        // Buscar todos os arquivos existentes
        const allFiles = await this.fileRepository.findByProjectId(request.projectId);
        const fileTree = this.buildFileTree(allFiles);
        const totalLinesOfCode = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

        // Atualizar snapshot para indicar que frontend foi pulado
        const updatedSnapshot = BuilderSnapshot.create(
          request.projectId,
          'Frontend Skipped - Backend Only',
          '2.3.3',
          fileTree,
          AgentTypeEnum.CODE.toString(),
          'Projeto backend-only. Frontend pulado.',
          activeSnapshot.context || {},
          {
            ...(activeSnapshot.agentState || {}),
            phase3Skipped: true,
            phase3Completed: false,
            phase3PagesCount: 0,
            phase3ComponentsCount: 0,
            phase3FilesCount: 0,
            phase3SkippedAt: new Date().toISOString(),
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

        // Atualizar project.progress = 80% (mesmo sem frontend, avançamos para UI)
        project.progress = 80;
        await this.projectRepository.update(project);
        this.logger.log(`Project progress updated to 80%: ${project.id}`);

        // Chamar automaticamente o GenerateUIUseCase para iniciar fase 4
        this.logger.log('Calling GenerateUIUseCase to begin Phase 4 (UI/Design System)...');
        const uiResult = await this.generateUIUseCase.execute({
          projectId: request.projectId,
          codeRunId: codeRun.id,
        });

        if (!uiResult.success) {
          this.logger.error(`GenerateUIUseCase failed: ${uiResult.error}`);
          throw new Error(`Erro ao gerar Design System: ${uiResult.error}`);
        }

        this.logger.log(
          `Phase 4 (UI/Design System) completed: ${uiResult.primitives?.length || 0} primitives, ${uiResult.components?.length || 0} components generated`,
        );

        return {
          success: true,
          pages: [],
          components: [],
          hooks: [],
          providers: [],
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
          message: 'Frontend pulado (projeto backend-only). Design System gerado com sucesso.',
        };
      }

      // 6. Carregar phase 3 (buildPhases[2])
      if (!engineeringPlan.buildPhases || !Array.isArray(engineeringPlan.buildPhases) || engineeringPlan.buildPhases.length < 3) {
        throw new Error('Engineering plan inválido: buildPhases[2] (Phase 3) não encontrado');
      }

      const phase3 = engineeringPlan.buildPhases[2];
      if (phase3.phase !== 3) {
        this.logger.warn(`Phase 3 esperada, mas encontrada phase ${phase3.phase}. Continuando...`);
      }

      // 7. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado.');
      }

      // 8. Buscar arquivos existentes (backend + root) para contexto
      const existingFiles = await this.fileRepository.findByProjectId(request.projectId);
      const existingFilePaths = existingFiles.map(f => f.path);

      // Extrair endpoints backend disponíveis dos arquivos existentes
      const backendEndpoints = this.extractBackendEndpoints(existingFiles);

      // 9. Preparar para gerar arquivos
      // Sonnet 4.5 para código
      const aiAdapter = this.aiAdapterFactory.createCodingAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('CODING');
      // Universal prompt + personalidade HEKTOR + prompt específico da fase
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const hektorPersonality = this.hektorPrompts.buildHektorPersonalityPrompt();
      const phaseSystemPrompt = this.hektorPrompts.buildFrontendSystemPrompt(
        project.name,
        project.stackType,
        project.framework || 'nextjs',
        project.language || 'typescript',
        context.requirements,
        context.design,
      );

      const generatedPages: Array<{ path: string; files: BuilderFile[] }> = [];
      const generatedComponents: Array<{ name: string; files: BuilderFile[] }> = [];
      const generatedHooks: Array<{ name: string; files: BuilderFile[] }> = [];
      const generatedProviders: Array<{ name: string; files: BuilderFile[] }> = [];
      let totalTokensUsed = 0;
      let isFirstPage = true;
      let isFirstComponent = true;

      // 10. Loop de páginas frontend
      if (hasFrontendPages) {
        this.logger.log(`Generating ${engineeringPlan.frontendPages.length} frontend pages...`);

        for (const page of engineeringPlan.frontendPages) {
          const pagePath = page.path;
          const route = page.route || pagePath;
          const description = page.description || '';
          const components = page.components || [];

          if (!pagePath) {
            this.logger.warn(`Skipping page: path não encontrado`);
            continue;
          }

          try {
            this.logger.log(`Generating page: ${pagePath} (route: ${route})`);

            // Apply needsContext() - pages always need context
            const shouldIncludeContext = needsContext(pagePath, 'page');
            const contextToPass = shouldIncludeContext && isFirstPage
              ? {
                  requirements: context.requirements,
                  design: context.design,
                }
              : undefined;

            // Pass only relevant page data, not full engineering plan
            const pageData = {
              description: page.description,
              route: page.route || page.path,
              components: page.components || [],
            };

            // Gerar página principal
            const pagePrompt = this.hektorPrompts.buildFrontendPagePrompt(
              pagePath,
              route,
              description,
              components,
              project.name,
              backendEndpoints,
              pageData,
              contextToPass,
            );

            // Pass system prompts only on first iteration
            const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = isFirstPage
              ? [
                  { role: 'system' as const, content: hektorPersonality },
                  { role: 'system' as const, content: phaseSystemPrompt },
                ]
              : [];

            const aiResponse = await aiAdapter.generateText({
              prompt: pagePrompt,
              systemPrompt: isFirstPage ? universalSystemPrompt : undefined,
              conversationHistory,
              maxTokens: 5000,
              temperature: 0.2,
              model, // Claude Sonnet 4.5 para código
            });

            isFirstPage = false;

            totalTokensUsed += aiResponse.tokensUsed;
            this.logger.log(`Page ${pagePath} generated (tokens: ${aiResponse.tokensUsed})`);

            // Limpar markdown fences do conteúdo gerado
            const cleanedContent = cleanMarkdownFences(aiResponse.content);

            // Criar BuilderFile para a página
            const pageFile = BuilderFile.create(
              request.projectId,
              pagePath,
              cleanedContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedPageFile = await this.fileRepository.save(pageFile);
            existingFilePaths.push(pagePath);
            const pageFiles = [savedPageFile];

            // Gerar loading.tsx e error.tsx se necessário
            const loadingPath = pagePath.replace('/page.tsx', '/loading.tsx');
            const errorPath = pagePath.replace('/page.tsx', '/error.tsx');

            // Gerar loading.tsx
            try {
              const loadingPrompt = `Gere um componente de loading para a página ${route}.
Use Next.js 15 loading.tsx pattern.
Retorne APENAS o código, sem markdown.`;

              const loadingResponse = await aiAdapter.generateText({
                prompt: loadingPrompt,
                systemPrompt: universalSystemPrompt,
                conversationHistory: [
                  { role: 'system', content: hektorPersonality },
                  { role: 'system', content: phaseSystemPrompt },
                ],
                maxTokens: 1000,
                temperature: 0.2,
                model, // Claude Sonnet 4.5 para código
              });

              // Limpar markdown fences
              const cleanedLoadingContent = cleanMarkdownFences(loadingResponse.content);

              const loadingFile = BuilderFile.create(
                request.projectId,
                loadingPath,
                cleanedLoadingContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedLoadingFile = await this.fileRepository.save(loadingFile);
              pageFiles.push(savedLoadingFile);
              existingFilePaths.push(loadingPath);
              totalTokensUsed += loadingResponse.tokensUsed;
            } catch (loadingError) {
              this.logger.warn(`Error generating loading.tsx for ${pagePath}: ${loadingError.message}`);
            }

            // Gerar error.tsx
            try {
              const errorPrompt = `Gere um componente de error boundary para a página ${route}.
Use Next.js 15 error.tsx pattern com 'use client'.
Retorne APENAS o código, sem markdown.`;

              const errorResponse = await aiAdapter.generateText({
                prompt: errorPrompt,
                systemPrompt: universalSystemPrompt,
                conversationHistory: [
                  { role: 'system', content: hektorPersonality },
                  { role: 'system', content: phaseSystemPrompt },
                ],
                maxTokens: 1000,
                temperature: 0.2,
                model, // Claude Sonnet 4.5 para código
              });

              // Limpar markdown fences
              const cleanedErrorContent = cleanMarkdownFences(errorResponse.content);

              const errorFile = BuilderFile.create(
                request.projectId,
                errorPath,
                cleanedErrorContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedErrorFile = await this.fileRepository.save(errorFile);
              pageFiles.push(savedErrorFile);
              existingFilePaths.push(errorPath);
              totalTokensUsed += errorResponse.tokensUsed;
            } catch (errorError) {
              this.logger.warn(`Error generating error.tsx for ${pagePath}: ${errorError.message}`);
            }

            generatedPages.push({
              path: pagePath,
              files: pageFiles,
            });

            this.logger.log(`Page ${pagePath} completed: ${pageFiles.length} files generated`);
          } catch (pageError) {
            this.logger.error(`Error generating page ${pagePath}: ${pageError.message}`, pageError.stack);
          }
        }
      }

      // 11. Loop de componentes UI
      if (hasUIComponents) {
        this.logger.log(`Generating ${engineeringPlan.uiComponents.length} UI components...`);

        for (const component of engineeringPlan.uiComponents) {
          const componentName = component.name;
          const componentPath = component.path;
          const description = component.description || '';
          const dependencies = component.dependencies || [];

          if (!componentPath || !componentName) {
            this.logger.warn(`Skipping component: path ou name não encontrado`);
            continue;
          }

          try {
            this.logger.log(`Generating component: ${componentName} (${componentPath})`);

            // Apply needsContext() for components
            const shouldIncludeContext = needsContext(componentPath, 'component');
            const contextToPass = shouldIncludeContext && isFirstComponent
              ? {
                  design: context.design,
                }
              : undefined;

            const componentPrompt = this.hektorPrompts.buildFrontendComponentPrompt(
              componentPath,
              componentName,
              description,
              dependencies,
              project.name,
              undefined, // No full engineering plan
              contextToPass,
            );

            // Pass system prompts only on first component iteration
            const conversationHistory = isFirstComponent
              ? [
                  { role: 'system' as const, content: hektorPersonality },
                  { role: 'system' as const, content: phaseSystemPrompt },
                ]
              : [];

            const aiResponse = await aiAdapter.generateText({
              prompt: componentPrompt,
              systemPrompt: isFirstComponent ? universalSystemPrompt : undefined,
              conversationHistory,
              maxTokens: 4000,
              temperature: 0.2,
              model, // Claude Sonnet 4.5 para código
            });

            isFirstComponent = false;

            totalTokensUsed += aiResponse.tokensUsed;
            this.logger.log(`Component ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);

            // Limpar markdown fences
            const { cleanMarkdownFences } = await import('../../../shared/utils/code-content-cleaner');
            const cleanedComponentContent = cleanMarkdownFences(aiResponse.content);

            const componentFile = BuilderFile.create(
              request.projectId,
              componentPath,
              cleanedComponentContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedComponentFile = await this.fileRepository.save(componentFile);
            existingFilePaths.push(componentPath);

            generatedComponents.push({
              name: componentName,
              files: [savedComponentFile],
            });

            this.logger.log(`Component ${componentName} saved: ${savedComponentFile.linesOfCode} lines`);
          } catch (componentError) {
            this.logger.error(`Error generating component ${componentName}: ${componentError.message}`, componentError.stack);
          }
        }
      }

      // 12. Gerar hooks customizados (se necessário)
      // Por enquanto, geramos hooks básicos baseados nas páginas
      if (hasFrontendPages) {
        this.logger.log('Generating custom hooks for data fetching...');

        for (const page of engineeringPlan.frontendPages) {
          const route = page.route || page.path;
          const hookName = this.generateHookNameFromRoute(route);

          if (!hookName) continue;

          try {
            const hookPath = `src/hooks/${hookName}.ts`;
            if (existingFilePaths.includes(hookPath)) {
              continue; // Já existe
            }

            const hookPrompt = this.hektorPrompts.buildFrontendHookPrompt(
              hookPath,
              hookName,
              `Hook para buscar dados da rota ${route}`,
              ['id?', 'filters?'],
              project.name,
              backendEndpoints,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt: hookPrompt,
              systemPrompt: universalSystemPrompt,
              conversationHistory: [
                { role: 'system', content: hektorPersonality },
                { role: 'system', content: phaseSystemPrompt },
              ],
              maxTokens: 2000,
              temperature: 0.2,
              model, // Claude Sonnet 4.5 para código
            });

            totalTokensUsed += aiResponse.tokensUsed;

            // Limpar markdown fences
            const cleanedHookContent = cleanMarkdownFences(aiResponse.content);

            const hookFile = BuilderFile.create(
              request.projectId,
              hookPath,
              cleanedHookContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedHookFile = await this.fileRepository.save(hookFile);
            existingFilePaths.push(hookPath);

            generatedHooks.push({
              name: hookName,
              files: [savedHookFile],
            });

            this.logger.log(`Hook ${hookName} generated`);
          } catch (hookError) {
            this.logger.warn(`Error generating hook for ${route}: ${hookError.message}`);
          }
        }
      }

      // 13. Gerar providers globais (Theme, Query, Auth, etc.)
      const providersToGenerate = [
        { name: 'ThemeProvider', type: 'theme' as const, description: 'Provider para gerenciar tema (light/dark mode)' },
        { name: 'QueryProvider', type: 'query' as const, description: 'Provider para React Query' },
      ];

      this.logger.log(`Generating ${providersToGenerate.length} global providers...`);

      for (const provider of providersToGenerate) {
        try {
          const providerPath = `src/providers/${provider.name}.tsx`;
          if (existingFilePaths.includes(providerPath)) {
            continue; // Já existe
          }

          const providerPrompt = this.hektorPrompts.buildFrontendProviderPrompt(
            providerPath,
            provider.name,
            provider.description,
            project.name,
            provider.type,
          );

          const aiResponse = await aiAdapter.generateText({
            prompt: providerPrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory: [
              { role: 'system', content: hektorPersonality },
              { role: 'system', content: phaseSystemPrompt },
            ],
            maxTokens: 3000,
            temperature: 0.2,
            model, // Claude Sonnet 4.5 para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const providerFile = BuilderFile.create(
            request.projectId,
            providerPath,
            aiResponse.content.trim(),
            AgentTypeEnum.CODE,
            true,
          );

          const savedProviderFile = await this.fileRepository.save(providerFile);
          existingFilePaths.push(providerPath);

          generatedProviders.push({
            name: provider.name,
            files: [savedProviderFile],
          });

          this.logger.log(`Provider ${provider.name} generated`);
        } catch (providerError) {
          this.logger.warn(`Error generating provider ${provider.name}: ${providerError.message}`);
        }
      }

      // 14. Construir fileTree atualizado
      const allFiles = await this.fileRepository.findByProjectId(request.projectId);
      const fileTree = this.buildFileTree(allFiles);

      // Calcular total de linhas de código
      const totalLinesOfCodeAllFiles = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

      // 15. Atualizar contexto com tokens usados
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);
      this.logger.log(`Frontend generation tokens used: ${totalTokensUsed}`);

      // 16. Atualizar snapshot (v2.3.3)
      const phase3FilesCount = generatedPages.reduce((sum, p) => sum + p.files.length, 0) +
        generatedComponents.reduce((sum, c) => sum + c.files.length, 0) +
        generatedHooks.reduce((sum, h) => sum + h.files.length, 0) +
        generatedProviders.reduce((sum, p) => sum + p.files.length, 0);

      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Frontend Core Completed',
        '2.3.3',
        fileTree,
        AgentTypeEnum.CODE.toString(),
        `Frontend core gerado. ${generatedPages.length} páginas, ${generatedComponents.length} componentes, ${allFiles.length} arquivos totais.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase3Completed: true,
          phase3PagesCount: generatedPages.length,
          phase3ComponentsCount: generatedComponents.length,
          phase3HooksCount: generatedHooks.length,
          phase3ProvidersCount: generatedProviders.length,
          phase3FilesCount,
          phase3CompletedAt: new Date().toISOString(),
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

      // 17. Atualizar project.progress = 80%
      project.progress = 80;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 80%: ${project.id}`);

      // 18. Chamar automaticamente o GenerateUIUseCase para iniciar fase 4
      this.logger.log('Calling GenerateUIUseCase to begin Phase 4 (UI/Design System)...');
      const uiResult = await this.generateUIUseCase.execute({
        projectId: request.projectId,
        codeRunId: codeRun.id,
      });

      if (!uiResult.success) {
        this.logger.error(`GenerateUIUseCase failed: ${uiResult.error}`);
        throw new Error(`Erro ao gerar Design System: ${uiResult.error}`);
      }

      this.logger.log(
        `Phase 4 (UI/Design System) completed: ${uiResult.primitives?.length || 0} primitives, ${uiResult.components?.length || 0} components generated`,
      );

      // 19. Disparar evento build.phase.5.start
      // O evento será disparado pelo GenerateUIUseCase
      this.logger.log(
        `✅ Phase 4 completed. build.phase.5.start will be dispatched by GenerateUIUseCase for project: ${request.projectId}`,
      );

      // 19. Retornar resposta
      return {
        success: true,
        pages: generatedPages.map(p => ({
          path: p.path,
          files: p.files.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        })),
        components: generatedComponents.map(c => ({
          name: c.name,
          files: c.files.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        })),
        hooks: generatedHooks.map(h => ({
          name: h.name,
          files: h.files.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        })),
        providers: generatedProviders.map(p => ({
          name: p.name,
          files: p.files.map(f => ({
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
        message: `Frontend core gerado com sucesso! ${generatedPages.length} páginas, ${generatedComponents.length} componentes, ${allFiles.length} arquivos totais.`,
      };
    } catch (error) {
      this.logger.error(`Error generating frontend: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar frontend',
        message: `Erro ao gerar frontend: ${error.message}`,
      };
    }
  }

  /**
   * Extract backend endpoints from existing files
   */
  private extractBackendEndpoints(files: BuilderFile[]): string[] {
    const endpoints: string[] = [];

    for (const file of files) {
      // Procurar por controllers NestJS ou routes Express
      if (file.path.includes('.controller.ts') || file.path.includes('route.ts')) {
        // Tentar extrair endpoints do conteúdo (simplificado)
        const content = file.content;
        const routeMatches = content.match(/@(Get|Post|Put|Delete|Patch)\(['"]([^'"]+)['"]\)/g);
        if (routeMatches) {
          routeMatches.forEach(match => {
            const method = match.match(/@(Get|Post|Put|Delete|Patch)/)?.[1]?.toUpperCase();
            const path = match.match(/['"]([^'"]+)['"]/)?.[1];
            if (method && path) {
              endpoints.push(`${method} /api${path}`);
            }
          });
        }
      }
    }

    return endpoints;
  }

  /**
   * Generate hook name from route
   */
  private generateHookNameFromRoute(route: string): string | null {
    if (!route) return null;

    // Converter /dashboard/users -> useDashboardUsers
    const parts = route
      .split('/')
      .filter(p => p.length > 0)
      .map(p => p.charAt(0).toUpperCase() + p.slice(1));

    if (parts.length === 0) return null;

    return `use${parts.join('')}`;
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

