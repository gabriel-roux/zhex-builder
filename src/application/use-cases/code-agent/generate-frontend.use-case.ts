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
import { needsContext } from '../../providers/context-needs-helper';
import { executeConcurrently } from '../../../shared/utils/concurrent-executor';
import { buildContextPackage } from '../../../shared/utils/context-package-builder';
import { StructureValidator } from '../../../shared/utils/structure-validator';
import { extractComponentProps, extractComponentPropsNames } from '../../../shared/utils/component-props-extractor';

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

      // Helper functions para construir caminhos baseados no projectStructure
      const getHooksPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.hooks || 'frontend/src/hooks/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      const getProvidersPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.providers || 'frontend/src/providers/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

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

        // Atualizar project.progress = 80% (Frontend completo)
        project.progress = 80;
        await this.projectRepository.update(project);
        this.logger.log(`Project progress updated to 80%: ${project.id}`);

        // Nota: GenerateUIUseCase agora é chamado em paralelo pelo GenerateBackendUseCase
        this.logger.log(
          `✅ Phase 3 (Frontend) completed. GenerateUIUseCase is running in parallel from GenerateBackendUseCase.`,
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

      // 10. Gerar páginas frontend em paralelo
      if (hasFrontendPages) {
        // Separar layout.tsx e globals.css das páginas normais
        const layoutPage = engineeringPlan.frontendPages.find(
          (p: any) => p.path?.includes('layout.tsx') || p.route === 'root',
        );
        const globalsCssPage = engineeringPlan.frontendPages.find(
          (p: any) => p.path?.includes('globals.css'),
        );
        const normalPages = engineeringPlan.frontendPages.filter(
          (p: any) =>
            !p.path?.includes('layout.tsx') &&
            !p.path?.includes('globals.css') &&
            p.route !== 'root' &&
            p.route !== 'styles',
        );

        this.logger.log(
          `Generating ${normalPages.length} frontend pages + ${layoutPage ? 'layout' : ''} ${globalsCssPage ? '+ globals.css' : ''}...`,
        );

        // Gerar layout.tsx primeiro (se existir)
        if (layoutPage) {
          try {
            const layoutPath = layoutPage.path;
            const layoutRoute = layoutPage.route || 'root';
            const layoutDescription = layoutPage.description || 'Root layout for Next.js 15';

            this.logger.log(`Generating layout: ${layoutPath} (route: ${layoutRoute})`);

            const shouldIncludeContext = needsContext(layoutPath, 'page');
            const contextToPass = shouldIncludeContext
              ? {
                  requirements: context.requirements,
                }
              : undefined;

            const pageData = {
              description: layoutDescription,
              route: layoutRoute,
              components: [],
            };

            const layoutPrompt = this.hektorPrompts.buildFrontendPagePrompt(
              layoutPath,
              layoutRoute,
              layoutDescription,
              [],
              project.name,
              backendEndpoints,
              pageData,
              contextToPass,
            );

            const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
              { role: 'system' as const, content: hektorPersonality },
              { role: 'system' as const, content: phaseSystemPrompt },
            ];

            const aiResponse = await aiAdapter.generateText({
              prompt: layoutPrompt,
              systemPrompt: universalSystemPrompt,
              conversationHistory,
              maxTokens: 4000,
              temperature: 0.2,
              model,
              timeout: 120000,
            });

            const cleanedContent = cleanMarkdownFences(aiResponse.content);
            const layoutFile = BuilderFile.create(
              request.projectId,
              layoutPath,
              cleanedContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedLayoutFile = await this.fileRepository.save(layoutFile);

            // Validar estrutura
            const validation = StructureValidator.validateFile(savedLayoutFile.path, engineeringPlan?.projectStructure);
            if (!validation.isValid) {
              this.logger.error(`Invalid structure for ${savedLayoutFile.path}:`, validation.errors);
            }

            existingFilePaths.push(layoutPath);
            totalTokensUsed += aiResponse.tokensUsed;
            this.logger.log(`Layout ${layoutPath} generated (tokens: ${aiResponse.tokensUsed})`);

            // Gerar globals.css FIXO (apenas Tailwind, sem IA)
            const globalsCssPath = layoutPath.replace('/layout.tsx', '/globals.css');

            if (!existingFilePaths.includes(globalsCssPath)) {
              // Conteúdo fixo apenas com Tailwind
              const globalsCssContent = `@tailwind base;
@tailwind components;
@tailwind utilities;
`;

              const globalsCssFile = BuilderFile.create(
                request.projectId,
                globalsCssPath,
                globalsCssContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedGlobalsCssFile = await this.fileRepository.save(globalsCssFile);
              existingFilePaths.push(globalsCssPath);
              this.logger.log(`globals.css generated (fixed content, no AI): ${globalsCssPath}`);
            }
          } catch (layoutError) {
            this.logger.error(`Error generating layout: ${layoutError.message}`, layoutError.stack);
          }
        }

        // Separar primeira página normal dos demais
        const firstPage = normalPages[0];
        const remainingPages = normalPages.slice(1);

        // Helper function para gerar componentes de uma página na pasta sections/
        const generatePageComponents = async (
          pagePath: string,
          pageComponents: Array<string | { name: string; path?: string; description?: string }>,
        ): Promise<{ componentFiles: BuilderFile[]; componentPaths: Record<string, string>; componentProps: Record<string, string> }> => {
          const componentFiles: BuilderFile[] = [];
          const componentPaths: Record<string, string> = {};
          const componentProps: Record<string, string> = {};

          if (!pageComponents || pageComponents.length === 0) {
            return { componentFiles, componentPaths, componentProps };
          }

          // Extrair diretório da página (remover /page.tsx ou /layout.tsx)
          const pageDir = pagePath.replace('/page.tsx', '').replace('/layout.tsx', '');

          // Preparar system prompts
          const systemPrompts = {
            universal: universalSystemPrompt,
            personality: hektorPersonality,
            phase: phaseSystemPrompt,
          };

          // Gerar componentes em paralelo
          const componentResults = await executeConcurrently(
            pageComponents,
            async (comp: string | { name: string; path?: string; description?: string }) => {
              const componentName = typeof comp === 'string' ? comp : comp.name;
              const componentDescription = typeof comp === 'object' && comp.description ? comp.description : `Componente de seção ${componentName} para a página`;
              
              // Path: mesma pasta da página + sections/ + ComponentName.tsx
              const componentPath = `${pageDir}/sections/${componentName}.tsx`;

              // Verificar se já existe
              if (existingFilePaths.includes(componentPath)) {
                return null;
              }

              const shouldIncludeContext = needsContext(componentPath, 'component');
              const contextToPass = shouldIncludeContext
                ? { design: context.design }
                : undefined;

              const componentPrompt = this.hektorPrompts.buildFrontendComponentPrompt(
                componentPath,
                componentName,
                componentDescription,
                [],
                project.name,
                undefined,
                contextToPass,
              );

              const contextPackage = buildContextPackage(
                'component',
                componentPath,
                project,
                engineeringPlan,
                context,
                systemPrompts,
                componentPrompt,
                model,
              );

              const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
                { role: 'system' as const, content: contextPackage.system.personality },
                { role: 'system' as const, content: contextPackage.system.phase },
              ];

              const aiResponse = await aiAdapter.generateText({
                prompt: contextPackage.prompt,
                systemPrompt: contextPackage.system.universal,
                conversationHistory,
                maxTokens: 4000,
                temperature: 0.2,
                model: contextPackage.model,
                timeout: 120000,
              });

              const cleanedContent = cleanMarkdownFences(aiResponse.content);
              const componentFile = BuilderFile.create(
                request.projectId,
                componentPath,
                cleanedContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedComponentFile = await this.fileRepository.save(componentFile);
              
              // Validar estrutura
              const validation = StructureValidator.validateFile(savedComponentFile.path, engineeringPlan?.projectStructure);
              if (!validation.isValid) {
                this.logger.error(`Invalid structure for ${savedComponentFile.path}:`, validation.errors);
              }

              existingFilePaths.push(componentPath);
              totalTokensUsed += aiResponse.tokensUsed;

              // Extrair props do componente
              const props = extractComponentProps(cleanedContent, componentName);
              if (props) {
                componentProps[componentName] = props;
              }

              this.logger.log(`Page component ${componentName} generated at ${componentPath} (tokens: ${aiResponse.tokensUsed})`);

              return {
                name: componentName,
                file: savedComponentFile,
                path: componentPath,
                props,
              };
            },
            {
              concurrency: 6,
              continueOnError: true,
            },
          );

          // Processar resultados
          for (const result of componentResults) {
            if (result.error) {
              this.logger.error(`Error generating page component: ${result.error.message}`);
              continue;
            }

            if (result.result) {
              componentFiles.push(result.result.file);
              componentPaths[result.result.name] = result.result.path;
              if (result.result.props) {
                componentProps[result.result.name] = result.result.props;
              }
              generatedComponents.push({
                name: result.result.name,
                files: [result.result.file],
              });
            }
          }

          return { componentFiles, componentPaths, componentProps };
        };

        // Gerar primeira página sequencialmente (para passar system prompts)
        if (firstPage) {
          const firstPagePath = firstPage.path;
          const firstRoute = firstPage.route || firstPagePath;
          const firstDescription = firstPage.description || '';
          const firstComponents = firstPage.components || [];

          if (firstPagePath) {
            try {
              this.logger.log(`Generating first page: ${firstPagePath} (route: ${firstRoute})`);

              // Gerar componentes da página na pasta sections/ ANTES de gerar a página
              const { componentFiles: firstPageComponentFiles, componentPaths: firstPageComponentPaths, componentProps: firstPageComponentProps } = await generatePageComponents(firstPagePath, firstComponents);

              // Usar buildFrontendPagePrompt para todos os casos (incluindo layout)
              const isLayout = firstPagePath.includes('layout.tsx') || firstRoute === 'root';
              const shouldIncludeContext = needsContext(firstPagePath, 'page');
              
              // Layout não precisa de design, apenas requirements se necessário
              const contextToPass = shouldIncludeContext
                ? {
                    requirements: context.requirements,
                    // Não passar design para layout
                    ...(isLayout ? {} : { design: context.design }),
                  }
                : undefined;

              const pageData = {
                description: firstPage.description,
                route: firstRoute,
                components: firstComponents.map(c => typeof c === 'string' ? c : c.name),
                componentPaths: firstPageComponentPaths,
                componentProps: firstPageComponentProps,
              };

              const pagePrompt = this.hektorPrompts.buildFrontendPagePrompt(
                firstPagePath,
                firstRoute,
                firstDescription,
                firstComponents.map(c => typeof c === 'string' ? c : c.name),
                project.name,
                backendEndpoints,
                pageData,
                contextToPass,
              );

              const conversationHistoryForPage = isLayout
                ? [
                    { role: 'system' as const, content: hektorPersonality },
                    { role: 'system' as const, content: phaseSystemPrompt },
                  ]
                : [
                    { role: 'system' as const, content: hektorPersonality },
                    { role: 'system' as const, content: phaseSystemPrompt },
                  ];

              const aiResponse = await aiAdapter.generateText({
                prompt: pagePrompt,
                systemPrompt: universalSystemPrompt,
                conversationHistory: conversationHistoryForPage,
                maxTokens: 5000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              totalTokensUsed += aiResponse.tokensUsed;
              this.logger.log(`Page ${firstPagePath} generated (tokens: ${aiResponse.tokensUsed})`);

              const cleanedContent = cleanMarkdownFences(aiResponse.content);
              const pageFile = BuilderFile.create(
                request.projectId,
                firstPagePath,
                cleanedContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedPageFile = await this.fileRepository.save(pageFile);
              
              // Validar estrutura
              const validation = StructureValidator.validateFile(savedPageFile.path, engineeringPlan?.projectStructure);
              if (!validation.isValid) {
                this.logger.error(`Invalid structure for ${savedPageFile.path}:`, validation.errors);
              }
              
              existingFilePaths.push(firstPagePath);
              const pageFiles = [savedPageFile];

              // Gerar loading.tsx e error.tsx em paralelo
              const loadingPath = firstPagePath.replace('/page.tsx', '/loading.tsx');
              const errorPath = firstPagePath.replace('/page.tsx', '/error.tsx');

              // Gerar loading.tsx e error.tsx usando métodos do provider
              const [loadingResult, errorResult] = await Promise.allSettled([
                (async () => {
                  const loadingPrompt = this.hektorPrompts.buildLoadingPagePrompt(loadingPath, firstRoute);

                  const loadingResponse = await aiAdapter.generateText({
                    prompt: loadingPrompt,
                    systemPrompt: universalSystemPrompt,
                    conversationHistory: [
                      { role: 'system' as const, content: hektorPersonality },
                      { role: 'system' as const, content: phaseSystemPrompt },
                    ],
                    maxTokens: 1000,
                    temperature: 0.2,
                    model,
                    timeout: 120000, // 120s para código
                  });

                  const cleanedLoadingContent = cleanMarkdownFences(loadingResponse.content);
                  const loadingFile = BuilderFile.create(
                    request.projectId,
                    loadingPath,
                    cleanedLoadingContent,
                    AgentTypeEnum.CODE,
                    true,
                  );

                  return await this.fileRepository.save(loadingFile);
                })(),
                (async () => {
                  const errorPrompt = this.hektorPrompts.buildErrorPagePrompt(errorPath, firstRoute);

                  const errorResponse = await aiAdapter.generateText({
                    prompt: errorPrompt,
                    systemPrompt: universalSystemPrompt,
                    conversationHistory: [
                      { role: 'system' as const, content: hektorPersonality },
                      { role: 'system' as const, content: phaseSystemPrompt },
                    ],
                    maxTokens: 1000,
                    temperature: 0.2,
                    model,
                    timeout: 120000, // 120s para código
                  });

                  const cleanedErrorContent = cleanMarkdownFences(errorResponse.content);
                  const errorFile = BuilderFile.create(
                    request.projectId,
                    errorPath,
                    cleanedErrorContent,
                    AgentTypeEnum.CODE,
                    true,
                  );

                  return await this.fileRepository.save(errorFile);
                })(),
              ]);

              if (loadingResult.status === 'fulfilled') {
                pageFiles.push(loadingResult.value);
                existingFilePaths.push(loadingPath);
              } else {
                this.logger.warn(`Error generating loading.tsx for ${firstPagePath}: ${loadingResult.reason}`);
              }

              if (errorResult.status === 'fulfilled') {
                pageFiles.push(errorResult.value);
                existingFilePaths.push(errorPath);
              } else {
                this.logger.warn(`Error generating error.tsx for ${firstPagePath}: ${errorResult.reason}`);
              }

              generatedPages.push({
                path: firstPagePath,
                files: pageFiles,
              });

              this.logger.log(`Page ${firstPagePath} completed: ${pageFiles.length} files generated`);
            } catch (pageError) {
              this.logger.error(`Error generating first page ${firstPagePath}: ${pageError.message}`, pageError.stack);
            }
          }
        }

        // Gerar demais páginas em paralelo
        if (remainingPages.length > 0) {
          const pageResults = await executeConcurrently(
            remainingPages,
            async (page: any, index) => {
              const pagePath = (page as any).path;
              const route = (page as any).route || pagePath;
              const description = (page as any).description || '';
              const components = (page as any).components || [];

              if (!pagePath) {
                throw new Error('path não encontrado');
              }

              this.logger.log(`Generating page ${index + 2}/${normalPages.length}: ${pagePath} (route: ${route})`);

              // Gerar componentes da página na pasta sections/ ANTES de gerar a página
              const { componentFiles: pageComponentFiles, componentPaths: pageComponentPaths, componentProps: pageComponentProps } = await generatePageComponents(pagePath, components);

              // Usar buildFrontendPagePrompt para todos os casos (incluindo layout)
              const isLayout = pagePath.includes('layout.tsx') || route === 'root';
              const shouldIncludeContext = needsContext(pagePath, 'page');
              
              // Layout não precisa de design, apenas requirements se necessário
              const contextToPass = shouldIncludeContext
                ? {
                    requirements: context.requirements,
                    // Não passar design para layout
                    ...(isLayout ? {} : { design: context.design }),
                  }
                : undefined;

              const pageData = {
                description: (page as any).description,
                route: route,
                components: components.map((c: any) => typeof c === 'string' ? c : c.name),
                componentPaths: pageComponentPaths,
                componentProps: pageComponentProps,
              };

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

              const conversationHistoryForPage = isLayout
                ? [
                    { role: 'system' as const, content: hektorPersonality },
                    { role: 'system' as const, content: phaseSystemPrompt },
                  ]
                : [];

              const systemPromptForPage = isLayout ? universalSystemPrompt : undefined;

              const aiResponse = await aiAdapter.generateText({
                prompt: pagePrompt,
                systemPrompt: systemPromptForPage,
                conversationHistory: conversationHistoryForPage,
                maxTokens: 5000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const cleanedContent = cleanMarkdownFences(aiResponse.content);
              const pageFile = BuilderFile.create(
                request.projectId,
                pagePath,
                cleanedContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedPageFile = await this.fileRepository.save(pageFile);
              const pageFiles = [savedPageFile];

              // Gerar loading.tsx e error.tsx em paralelo
              const loadingPath = pagePath.replace('/page.tsx', '/loading.tsx');
              const errorPath = pagePath.replace('/page.tsx', '/error.tsx');

              // Gerar loading.tsx e error.tsx usando métodos do provider
              const [loadingResult, errorResult] = await Promise.allSettled([
                (async () => {
                  const loadingPrompt = this.hektorPrompts.buildLoadingPagePrompt(loadingPath, route);

                  const loadingResponse = await aiAdapter.generateText({
                    prompt: loadingPrompt,
                    systemPrompt: universalSystemPrompt,
                    conversationHistory: [
                      { role: 'system' as const, content: hektorPersonality },
                      { role: 'system' as const, content: phaseSystemPrompt },
                    ],
                    maxTokens: 1000,
                    temperature: 0.2,
                    model,
                    timeout: 120000, // 120s para código
                  });

                  const cleanedLoadingContent = cleanMarkdownFences(loadingResponse.content);
                  const loadingFile = BuilderFile.create(
                    request.projectId,
                    loadingPath,
                    cleanedLoadingContent,
                    AgentTypeEnum.CODE,
                    true,
                  );

                  return await this.fileRepository.save(loadingFile);
                })(),
                (async () => {
                  const errorPrompt = this.hektorPrompts.buildErrorPagePrompt(errorPath, route);

                  const errorResponse = await aiAdapter.generateText({
                    prompt: errorPrompt,
                    systemPrompt: universalSystemPrompt,
                    conversationHistory: [
                      { role: 'system' as const, content: hektorPersonality },
                      { role: 'system' as const, content: phaseSystemPrompt },
                    ],
                    maxTokens: 1000,
                    temperature: 0.2,
                    model,
                    timeout: 120000, // 120s para código
                  });

                  const cleanedErrorContent = cleanMarkdownFences(errorResponse.content);
                  const errorFile = BuilderFile.create(
                    request.projectId,
                    errorPath,
                    cleanedErrorContent,
                    AgentTypeEnum.CODE,
                    true,
                  );

                  return await this.fileRepository.save(errorFile);
                })(),
              ]);

              if (loadingResult.status === 'fulfilled') {
                pageFiles.push(loadingResult.value);
                existingFilePaths.push(loadingPath);
              }

              if (errorResult.status === 'fulfilled') {
                pageFiles.push(errorResult.value);
                existingFilePaths.push(errorPath);
              }

              this.logger.log(`Page ${pagePath} completed: ${pageFiles.length} files generated`);

              return {
                pagePath,
                files: pageFiles,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 6, // 6 páginas simultâneas
              continueOnError: true,
              onProgress: (completed, total) => {
                if (completed % 3 === 0 || completed === total) {
                  this.logger.log(`Page progress: ${completed}/${total} pages generated`);
                }
              },
            },
          );

          // Processar resultados das páginas
          for (const pageResult of pageResults) {
            if (pageResult.error) {
              this.logger.error(`Error generating page: ${pageResult.error.message}`);
              continue;
            }

            if (pageResult.result) {
              generatedPages.push({
                path: pageResult.result.pagePath,
                files: pageResult.result.files,
              });
              totalTokensUsed += pageResult.result.tokensUsed;
            }
          }
        }
      }

      // 11. Gerar componentes UI em paralelo (primeiro sequencial, demais paralelos)
      if (hasUIComponents) {
        this.logger.log(`Generating ${engineeringPlan.uiComponents.length} UI components...`);

        // Preparar system prompts uma vez (reutilizar)
        const systemPrompts = {
          universal: universalSystemPrompt,
          personality: hektorPersonality,
          phase: phaseSystemPrompt,
        };

        // Separar primeiro componente
        const firstComponent = engineeringPlan.uiComponents[0];
        const remainingComponents = engineeringPlan.uiComponents.slice(1);

        // Gerar primeiro sequencialmente
        if (firstComponent && firstComponent.path && firstComponent.name) {
          try {
            const shouldIncludeContext = needsContext(firstComponent.path, 'component');
            // CONTEXTO COMPLETO (sem condição isFirstComponent)
            const contextToPass = shouldIncludeContext
              ? { design: context.design }
              : undefined;

            const componentPrompt = this.hektorPrompts.buildFrontendComponentPrompt(
              firstComponent.path,
              firstComponent.name,
              firstComponent.description || '',
              firstComponent.dependencies || [],
              project.name,
              undefined,
              contextToPass,
            );

            const contextPackage = buildContextPackage(
              'component',
              firstComponent.path,
              project,
              engineeringPlan,
              context,
              systemPrompts,
              componentPrompt,
              model,
            );

            // SYSTEM PROMPTS completos
            const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
              { role: 'system' as const, content: contextPackage.system.personality },
              { role: 'system' as const, content: contextPackage.system.phase },
            ];

            const aiResponse = await aiAdapter.generateText({
              prompt: contextPackage.prompt,
              systemPrompt: contextPackage.system.universal,
              conversationHistory,
              maxTokens: 4000,
              temperature: 0.2,
              model: contextPackage.model,
              timeout: 120000, // 120s para código
            });

            totalTokensUsed += aiResponse.tokensUsed;
            const cleanedContent = cleanMarkdownFences(aiResponse.content);
            const componentFile = BuilderFile.create(
              request.projectId,
              firstComponent.path,
              cleanedContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedComponentFile = await this.fileRepository.save(componentFile);
            existingFilePaths.push(firstComponent.path);

            generatedComponents.push({
              name: firstComponent.name,
              files: [savedComponentFile],
            });

            this.logger.log(`Component ${firstComponent.name} generated (tokens: ${aiResponse.tokensUsed})`);
          } catch (componentError) {
            this.logger.error(`Error generating first component: ${componentError.message}`, componentError.stack);
          }
        }

        // Gerar demais componentes em paralelo COM contexto e system prompts
        if (remainingComponents.length > 0) {
          const componentResults = await executeConcurrently(
            remainingComponents.filter((c: any) => c.path && c.name),
            async (component: any) => {
              const componentName = component.name;
              const componentPath = component.path;
              const description = component.description || '';
              const dependencies = component.dependencies || [];

              const shouldIncludeContext = needsContext(componentPath, 'component');
              // CONTEXTO COMPLETO para todos que precisam
              const contextToPass = shouldIncludeContext
                ? { design: context.design }
                : undefined;

              const componentPrompt = this.hektorPrompts.buildFrontendComponentPrompt(
                componentPath,
                componentName,
                description,
                dependencies,
                project.name,
                undefined,
                contextToPass,
              );

              const contextPackage = buildContextPackage(
                'component',
                componentPath,
                project,
                engineeringPlan,
                context,
                systemPrompts,
                componentPrompt,
                model,
              );

              // SYSTEM PROMPTS para todos
              const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
                { role: 'system' as const, content: contextPackage.system.personality },
                { role: 'system' as const, content: contextPackage.system.phase },
              ];

              const aiResponse = await aiAdapter.generateText({
                prompt: contextPackage.prompt,
                systemPrompt: contextPackage.system.universal,  // SEMPRE passar
                conversationHistory,  // SEMPRE passar
                maxTokens: 4000,
                temperature: 0.2,
                model: contextPackage.model,
                timeout: 120000, // 120s para código
              });

              const cleanedContent = cleanMarkdownFences(aiResponse.content);
              const componentFile = BuilderFile.create(
                request.projectId,
                componentPath,
                cleanedContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedComponentFile = await this.fileRepository.save(componentFile);
              existingFilePaths.push(componentPath);

              this.logger.log(`Component ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                name: componentName,
                file: savedComponentFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 6,
              continueOnError: true,
              maxRetries: 3,
              retryDelayMs: 1000,
              onProgress: (completed, total) => {
                if (completed % 3 === 0 || completed === total) {
                  this.logger.log(`Component progress: ${completed}/${total} components generated`);
                }
              },
            },
          );

          // Processar resultados
          for (const result of componentResults) {
            if (result.error) {
              this.logger.error(`Error generating component: ${result.error.message}`);
              continue;
            }

            if (result.result) {
              generatedComponents.push({
                name: result.result.name,
                files: [result.result.file],
              });
              totalTokensUsed += result.result.tokensUsed;
            }
          }
        }
      }

      // 12. Gerar hooks customizados em paralelo (se necessário)
      if (hasFrontendPages) {
        this.logger.log('Generating custom hooks for data fetching in parallel...');

        const hooksToGenerate = engineeringPlan.frontendPages
          .map(page => {
            const route = page.route || page.path;
            const hookName = this.generateHookNameFromRoute(route);
            if (!hookName) return null;
            const hookPath = getHooksPath(`${hookName}.ts`);
            if (existingFilePaths.includes(hookPath)) return null;
            return { route, hookName, hookPath };
          })
          .filter((hook): hook is { route: string; hookName: string; hookPath: string } => hook !== null);

        if (hooksToGenerate.length > 0) {
          const hookResults = await executeConcurrently(
            hooksToGenerate,
            async (hook: { route: string; hookName: string; hookPath: string }) => {
              const hookPrompt = this.hektorPrompts.buildFrontendHookPrompt(
                hook.hookPath,
                hook.hookName,
                `Hook para buscar dados da rota ${hook.route}`,
                ['id?', 'filters?'],
                project.name,
                backendEndpoints,
              );

              const aiResponse = await aiAdapter.generateText({
                prompt: hookPrompt,
                systemPrompt: undefined,
                conversationHistory: [],
                maxTokens: 2000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const cleanedHookContent = cleanMarkdownFences(aiResponse.content);
              const hookFile = BuilderFile.create(
                request.projectId,
                hook.hookPath,
                cleanedHookContent,
                AgentTypeEnum.CODE,
                true,
              );

              const savedHookFile = await this.fileRepository.save(hookFile);
              
              // Validar estrutura
              const validation = StructureValidator.validateFile(savedHookFile.path, engineeringPlan?.projectStructure);
              if (!validation.isValid) {
                this.logger.error(`Invalid structure for ${savedHookFile.path}:`, validation.errors);
              }
              existingFilePaths.push(hook.hookPath);

              this.logger.log(`Hook ${hook.hookName} generated`);

              return {
                name: hook.hookName,
                file: savedHookFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 5,
              continueOnError: true,
            },
          );

          for (const hookResult of hookResults) {
            if (hookResult.error) {
              this.logger.warn(`Error generating hook: ${hookResult.error.message}`);
              continue;
            }

            if (hookResult.result) {
              generatedHooks.push({
                name: hookResult.result.name,
                files: [hookResult.result.file],
              });
              totalTokensUsed += hookResult.result.tokensUsed;
            }
          }
        }
      }

      // 13. Gerar providers globais em paralelo
      const providersToGenerate = [
        { name: 'ThemeProvider', type: 'theme' as const, description: 'Provider para gerenciar tema (light/dark mode)' },
        { name: 'QueryProvider', type: 'query' as const, description: 'Provider para React Query' },
      ].filter(provider => !existingFilePaths.includes(getProvidersPath(`${provider.name}.tsx`)));

      if (providersToGenerate.length > 0) {
        this.logger.log(`Generating ${providersToGenerate.length} global providers in parallel...`);

        const providerResults = await executeConcurrently(
          providersToGenerate,
          async (provider) => {
            const providerPath = getProvidersPath(`${provider.name}.tsx`);

            const providerPrompt = this.hektorPrompts.buildFrontendProviderPrompt(
              providerPath,
              provider.name,
              provider.description,
              project.name,
              provider.type,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt: providerPrompt,
              systemPrompt: undefined,
              conversationHistory: [],
              maxTokens: 3000,
              temperature: 0.2,
              model,
              timeout: 120000, // 120s para código
            });

            const cleanedContent = cleanMarkdownFences(aiResponse.content);
            const providerFile = BuilderFile.create(
              request.projectId,
              providerPath,
              cleanedContent,
              AgentTypeEnum.CODE,
              true,
            );

            const savedProviderFile = await this.fileRepository.save(providerFile);
            
            // Validar estrutura
            const validation = StructureValidator.validateFile(savedProviderFile.path, engineeringPlan?.projectStructure);
            if (!validation.isValid) {
              this.logger.error(`Invalid structure for ${savedProviderFile.path}:`, validation.errors);
            }
            existingFilePaths.push(providerPath);

            this.logger.log(`Provider ${provider.name} generated`);

            return {
              name: provider.name,
              file: savedProviderFile,
              tokensUsed: aiResponse.tokensUsed,
            };
          },
          {
            concurrency: 2, // 2 providers simultâneos
            continueOnError: true,
          },
        );

        for (const providerResult of providerResults) {
          if (providerResult.error) {
            this.logger.warn(`Error generating provider: ${providerResult.error.message}`);
            continue;
          }

          if (providerResult.result) {
            generatedProviders.push({
              name: providerResult.result.name,
              files: [providerResult.result.file],
            });
            totalTokensUsed += providerResult.result.tokensUsed;
          }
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

      // 17. Atualizar project.progress = 80% (Frontend completo)
      project.progress = 80;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 80%: ${project.id}`);

      // Nota: GenerateUIUseCase agora é chamado em paralelo pelo GenerateBackendUseCase
      this.logger.log(
        `✅ Phase 3 (Frontend) completed. GenerateUIUseCase is running in parallel from GenerateBackendUseCase.`,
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

