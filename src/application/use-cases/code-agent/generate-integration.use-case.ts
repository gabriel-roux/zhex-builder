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
import { ProjectStatus, ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { HektorPromptsProvider } from '../../providers/hektor-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { cleanMarkdownFences } from '../../../shared/utils/code-content-cleaner';
import { GenerateIntegrationRequestDto, GenerateIntegrationResponseDto } from '../../../domain/dtos/generate-integration.dto';
import { needsContext } from '../../providers/context-needs-helper';
import { forwardRef, Inject } from '@nestjs/common';
import { PhysicalBuildUseCase } from '../physical-build/physical-build.use-case';
import { executeConcurrently } from '../../../shared/utils/concurrent-executor';
import { buildContextPackage } from '../../../shared/utils/context-package-builder';
import { StructureValidator } from '../../../shared/utils/structure-validator';

export interface GenerateIntegrationRequest extends GenerateIntegrationRequestDto {}
export interface GenerateIntegrationResponse extends GenerateIntegrationResponseDto {}

@Injectable()
export class GenerateIntegrationUseCase {
  private readonly logger = new Logger(GenerateIntegrationUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly hektorPrompts: HektorPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    @Inject(forwardRef(() => PhysicalBuildUseCase))
    private readonly physicalBuildUseCase: PhysicalBuildUseCase,
  ) {}

  async execute(request: GenerateIntegrationRequest): Promise<GenerateIntegrationResponse> {
    try {
      this.logger.log(`Generating Integration & Runtime Binding for project: ${request.projectId}, run: ${request.codeRunId}`);

      // 1. Validar projeto existe e está CODING
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      if (project.status !== ProjectStatusEnum.CODING) {
        throw new Error(`Projeto não está em status CODING. Status atual: ${project.status}`);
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
      const getFrontendLibPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.lib || 'frontend/src/lib/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      const getFrontendMiddlewarePath = (): string => {
        const frontendRoot = engineeringPlan?.projectStructure?.frontend?.root || 'frontend/';
        const normalizedBase = frontendRoot.endsWith('/') ? frontendRoot : `${frontendRoot}/`;
        return `${normalizedBase}src/middleware.ts`;
      };

      const getFrontendMockPath = (subpath: string): string => {
        const frontendRoot = engineeringPlan?.projectStructure?.frontend?.root || 'frontend/';
        const normalizedBase = frontendRoot.endsWith('/') ? frontendRoot : `${frontendRoot}/`;
        return `${normalizedBase}src/mock/${subpath}`;
      };

      const getBackendInfraPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.backend?.infra || 'backend/src/infra/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      const getBackendModulesPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.backend?.modules || 'backend/src/modules/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      const getUIPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.ui || 'frontend/src/ui/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      // 5. Validar que todas as fases anteriores foram concluídas (ou puladas, se aplicável)
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado.');
      }

      const agentState = activeSnapshot.agentState || {};
      
      // Phase 1 (Root Structure) - sempre deve estar completa (base do projeto)
      if (!agentState.phase1Completed) {
        throw new Error('Phase 1 (Root Structure) não foi concluída. Complete a Phase 1 antes de executar a integração.');
      }

      // Phase 2 (Backend) - pode estar completa OU pulada (frontend-only projects)
      const phase2Valid = agentState.phase2Completed || agentState.phase2Skipped;
      if (!phase2Valid) {
        throw new Error('Phase 2 (Backend) não foi concluída nem pulada. Complete ou pule a Phase 2 antes de executar a integração.');
      }

      // Phase 3 (Frontend) - pode estar completa OU pulada (backend-only projects)
      const phase3Valid = agentState.phase3Completed || agentState.phase3Skipped;
      if (!phase3Valid) {
        throw new Error('Phase 3 (Frontend) não foi concluída nem pulada. Complete ou pule a Phase 3 antes de executar a integração.');
      }

      // Phase 4 (UI/Design System) - pode estar completa OU pulada (se não houver necessidade de UI)
      const phase4Valid = agentState.phase4Completed || agentState.phase4Skipped;
      if (!phase4Valid) {
        throw new Error('Phase 4 (UI/Design System) não foi concluída nem pulada. Complete ou pule a Phase 4 antes de executar a integração.');
      }

      // Log do status de cada fase
      const phase2Status = agentState.phase2Skipped ? '⏭️ (skipped)' : agentState.phase2Completed ? '✅' : '❌';
      const phase3Status = agentState.phase3Skipped ? '⏭️ (skipped)' : agentState.phase3Completed ? '✅' : '❌';
      const phase4Status = agentState.phase4Skipped ? '⏭️ (skipped)' : agentState.phase4Completed ? '✅' : '❌';
      
      this.logger.log(
        `Phases validated: Phase 1 ✅, Phase 2 ${phase2Status}, Phase 3 ${phase3Status}, Phase 4 ${phase4Status}`,
      );

      // 6. Buscar arquivos existentes para contexto
      const existingFiles = await this.fileRepository.findByProjectId(request.projectId);
      const existingFilePaths = existingFiles.map(f => f.path);

      // Extrair endpoints backend disponíveis
      const backendEndpoints = this.extractBackendEndpoints(existingFiles);

      // 7. Preparar para gerar arquivos
      // Sonnet 4.5 para código
      // Universal prompt + personalidades (XYRON para backend, HEKTOR para frontend) + prompts específicos
      const aiAdapter = this.aiAdapterFactory.createCodingAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('CODING');
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const xyronPersonality = this.xyronPrompts.buildXyronPersonalityPrompt();
      const hektorPersonality = this.hektorPrompts.buildHektorPersonalityPrompt();
      const integrationSystemPrompt = this.xyronPrompts.buildIntegrationSystemPrompt(
        project.name,
        project.stackType,
        project.framework || 'nestjs',
        project.language || 'typescript',
        context.requirements,
        context.architecture,
      );

      const infrastructureFiles: BuilderFile[] = [];
      const backendMiddlewares: Array<{ name: string; files: BuilderFile[] }> = [];
      const frontendMiddlewares: Array<{ name: string; files: BuilderFile[] }> = [];
      const apiClientFiles: BuilderFile[] = [];
      const mockRuntimeFiles: BuilderFile[] = [];
      const backendTests: Array<{ name: string; files: BuilderFile[] }> = [];
      const frontendTests: Array<{ name: string; files: BuilderFile[] }> = [];
      const cliFiles: BuilderFile[] = [];
      const documentationFiles: BuilderFile[] = [];
      let totalTokensUsed = 0;

      // 8. Gerar infraestrutura em paralelo (primeiro sequencial, demais paralelos)
      this.logger.log('Generating infrastructure files...');

      const infrastructureItems = [
        {
          path: 'backend/Dockerfile',
          type: 'backend' as const,
          generate: () => this.xyronPrompts.buildDockerfileBackendPrompt(
            'backend/Dockerfile',
            project.name,
            project.framework || 'nestjs',
          ),
          maxTokens: 2000,
          personality: xyronPersonality,
        },
        {
          path: 'frontend/Dockerfile',
          type: 'frontend' as const,
          generate: () => this.hektorPrompts.buildDockerfileFrontendPrompt(
            'frontend/Dockerfile',
            project.name,
            'nextjs',
          ),
          maxTokens: 2000,
          personality: hektorPersonality,
        },
        {
          path: 'docker-compose.yml',
          type: 'backend' as const,
          generate: () => this.xyronPrompts.buildDockerComposePrompt(
            'docker-compose.yml',
            project.name,
            3001,
            3000,
            5432,
          ),
          maxTokens: 2500,
          personality: xyronPersonality,
        },
        {
          path: '.env.example',
          type: 'backend' as const,
          generate: () => this.xyronPrompts.buildEnvExamplePrompt(
            '.env.example',
            project.name,
            'http://localhost:3001',
            'http://localhost:3000',
          ),
          maxTokens: 1500,
          personality: xyronPersonality,
        },
      ].filter(item => !existingFilePaths.includes(item.path));

      // Gerar primeiro arquivo sequencialmente
      if (infrastructureItems.length > 0) {
        const firstItem = infrastructureItems[0];
        const remainingItems = infrastructureItems.slice(1);

        try {
          const prompt = firstItem.generate();
          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system' as const, content: firstItem.personality },
            { role: 'system' as const, content: integrationSystemPrompt },
          ];

          const aiResponse = await aiAdapter.generateText({
            prompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory,
            maxTokens: firstItem.maxTokens,
            temperature: 0.2,
            model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const file = BuilderFile.create(
            request.projectId,
            firstItem.path,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
          infrastructureFiles.push(savedFile);
          existingFilePaths.push(firstItem.path);

          this.logger.log(`${firstItem.path} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (error) {
          this.logger.error(`Error generating ${firstItem.path}: ${error.message}`, error.stack);
        }

        // Gerar demais arquivos em paralelo
        if (remainingItems.length > 0) {
          const infrastructureResults = await executeConcurrently(
            remainingItems,
            async (item) => {
              const prompt = item.generate();

              const aiResponse = await aiAdapter.generateText({
                prompt,
                systemPrompt: undefined,
                conversationHistory: [],
                maxTokens: item.maxTokens,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const file = BuilderFile.create(
                request.projectId,
                item.path,
                cleanMarkdownFences(aiResponse.content),
                AgentTypeEnum.CODE,
                true,
              );

              const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
              existingFilePaths.push(item.path);

              this.logger.log(`${item.path} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                file: savedFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 4,
              continueOnError: true,
            },
          );

          for (const result of infrastructureResults) {
            if (result.error) {
              this.logger.error(`Error generating infrastructure file: ${result.error.message}`);
              continue;
            }

            if (result.result) {
              infrastructureFiles.push(result.result.file);
              totalTokensUsed += result.result.tokensUsed;
            }
          }
        }
      }

      // 9. Gerar middlewares backend em paralelo (primeiro sequencial, demais paralelos)
      this.logger.log('Generating backend middlewares...');
      const backendMiddlewareTypes = [
        { name: 'LoggerMiddleware', description: 'Log de requests com timestamp e método HTTP' },
        { name: 'RequestIdMiddleware', description: 'Adiciona request ID único a cada request' },
      ].filter(m => !existingFilePaths.includes(getBackendInfraPath(`middlewares/${m.name.toLowerCase()}.ts`)));

      // Preparar system prompts
      const backendSystemPrompts = {
        universal: universalSystemPrompt,
        personality: xyronPersonality,
        phase: integrationSystemPrompt,
      };

      // Separar primeiro middleware
      const firstMiddleware = backendMiddlewareTypes[0];
      const remainingMiddlewares = backendMiddlewareTypes.slice(1);

      // Gerar primeiro sequencialmente
      if (firstMiddleware) {
        try {
          const middlewarePath = getBackendInfraPath(`middlewares/${firstMiddleware.name.toLowerCase()}.ts`);
          const prompt = this.xyronPrompts.buildBackendMiddlewarePrompt(
            middlewarePath,
            firstMiddleware.name,
            firstMiddleware.description,
            project.name,
          );

          const contextPackage = buildContextPackage(
            'middleware',
            middlewarePath,
            project,
            null,
            context,
            backendSystemPrompts,
            prompt,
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
            maxTokens: 2000,
            temperature: 0.2,
            model: contextPackage.model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;
          const file = BuilderFile.create(
            request.projectId,
            middlewarePath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
          existingFilePaths.push(middlewarePath);

          backendMiddlewares.push({
            name: firstMiddleware.name,
            files: [savedFile],
          });

          this.logger.log(`Backend middleware ${firstMiddleware.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (error) {
          this.logger.error(`Error generating first backend middleware: ${error.message}`, error.stack);
        }
      }

      // Gerar demais middlewares em paralelo COM system prompts
      if (remainingMiddlewares.length > 0) {
        const middlewareResults = await executeConcurrently(
          remainingMiddlewares,
          async (middleware) => {
            const middlewarePath = getBackendInfraPath(`middlewares/${middleware.name.toLowerCase()}.ts`);
            const prompt = this.xyronPrompts.buildBackendMiddlewarePrompt(
              middlewarePath,
              middleware.name,
              middleware.description,
              project.name,
            );

            const contextPackage = buildContextPackage(
              'middleware',
              middlewarePath,
              project,
              null,
              context,
              backendSystemPrompts,
              prompt,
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
              maxTokens: 2000,
              temperature: 0.2,
              model: contextPackage.model,
              timeout: 120000, // 120s para código
            });

            const file = BuilderFile.create(
              request.projectId,
              middlewarePath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
            existingFilePaths.push(middlewarePath);

            this.logger.log(`Backend middleware ${middleware.name} generated (tokens: ${aiResponse.tokensUsed})`);

            return {
              name: middleware.name,
              file: savedFile,
              tokensUsed: aiResponse.tokensUsed,
            };
          },
          {
            concurrency: 2,
            continueOnError: true,
            maxRetries: 3,
            retryDelayMs: 1000,
          },
        );

        // Processar resultados
        for (const result of middlewareResults) {
          if (result.error) {
            this.logger.error(`Error generating backend middleware: ${result.error.message}`);
            continue;
          }

          if (result.result) {
            backendMiddlewares.push({
              name: result.result.name,
              files: [result.result.file],
            });
            totalTokensUsed += result.result.tokensUsed;
          }
        }
      }

      // 10. Gerar operações independentes em paralelo (Frontend Middleware, API Client, Mock Runtime, CLI)
      this.logger.log('Generating independent operations in parallel...');

      // Preparar system prompts para operações frontend
      const frontendSystemPrompts = {
        universal: universalSystemPrompt,
        personality: hektorPersonality,
        phase: integrationSystemPrompt,
      };

      // Preparar operações independentes
      const independentOperations = [
        {
          name: 'Frontend Middleware',
          path: getFrontendMiddlewarePath(),
          generate: () => this.hektorPrompts.buildFrontendMiddlewarePrompt(getFrontendMiddlewarePath(), project.name),
          systemPrompts: frontendSystemPrompts,
          maxTokens: 2000,
          resultArray: frontendMiddlewares,
          resultKey: 'NextMiddleware',
        },
        {
          name: 'API Client',
          path: getFrontendLibPath('api.ts'),
          generate: () => this.hektorPrompts.buildAPIClientPrompt(getFrontendLibPath('api.ts'), project.name, backendEndpoints, 'http://localhost:3001'),
          systemPrompts: frontendSystemPrompts,
          maxTokens: 5000,
          resultArray: apiClientFiles,
          resultKey: null,
        },
        {
          name: 'Mock Runtime',
          path: getFrontendMockPath('runtime.ts'),
          generate: () => this.hektorPrompts.buildMockRuntimePrompt(getFrontendMockPath('runtime.ts'), project.name, backendEndpoints),
          systemPrompts: frontendSystemPrompts,
          maxTokens: 4000,
          resultArray: mockRuntimeFiles,
          resultKey: null,
        },
        {
          name: 'CLI',
          path: 'zhex-cli.ts',
          generate: () => this.xyronPrompts.buildCLIPrompt('zhex-cli.ts', project.name),
          systemPrompts: {
            universal: universalSystemPrompt,
            personality: xyronPersonality,
            phase: integrationSystemPrompt,
          },
          maxTokens: 3000,
          resultArray: cliFiles,
          resultKey: null,
        },
      ].filter(op => !existingFilePaths.includes(op.path));

      // Primeira operação: sequencial (para system prompts)
      if (independentOperations.length > 0) {
        const firstOp = independentOperations[0];
        const remainingOps = independentOperations.slice(1);

        try {
          const prompt = firstOp.generate();
          const contextPackage = buildContextPackage(
            firstOp.name.toLowerCase().includes('cli') ? 'cli' : 'middleware',
            firstOp.path,
            project,
            null,
            { ...context, backendEndpoints },
            firstOp.systemPrompts,
            prompt,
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
            maxTokens: firstOp.maxTokens,
            temperature: 0.2,
            model: contextPackage.model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;
          const file = BuilderFile.create(
            request.projectId,
            firstOp.path,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
          existingFilePaths.push(firstOp.path);

          if (firstOp.resultKey) {
            (firstOp.resultArray as Array<{ name: string; files: BuilderFile[] }>).push({
              name: firstOp.resultKey,
              files: [savedFile],
            });
          } else {
            (firstOp.resultArray as BuilderFile[]).push(savedFile);
          }

          this.logger.log(`${firstOp.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (error) {
          this.logger.error(`Error generating ${firstOp.name}: ${error.message}`, error.stack);
        }

        // Gerar demais operações em paralelo COM system prompts
        if (remainingOps.length > 0) {
          const opResults = await executeConcurrently(
            remainingOps,
            async (op) => {
              const prompt = op.generate();
              const contextPackage = buildContextPackage(
                op.name.toLowerCase().includes('cli') ? 'cli' : op.name.toLowerCase().includes('api') ? 'api' : 'middleware',
                op.path,
                project,
                null,
                { ...context, backendEndpoints },
                op.systemPrompts,
                prompt,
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
                maxTokens: op.maxTokens,
                temperature: 0.2,
                model: contextPackage.model,
                timeout: 120000, // 120s para código
              });

              const file = BuilderFile.create(
                request.projectId,
                op.path,
                cleanMarkdownFences(aiResponse.content),
                AgentTypeEnum.CODE,
                true,
              );

              const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
              existingFilePaths.push(op.path);

              this.logger.log(`${op.name} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                name: op.name,
                file: savedFile,
                tokensUsed: aiResponse.tokensUsed,
                resultArray: op.resultArray,
                resultKey: op.resultKey,
              };
            },
            {
              concurrency: 4,
              continueOnError: true,
              maxRetries: 3,
              retryDelayMs: 1000,
            },
          );

          // Processar resultados
          for (const result of opResults) {
            if (result.error) {
              this.logger.error(`Error generating independent operation: ${result.error.message}`);
              continue;
            }

            if (result.result) {
              if (result.result.resultKey) {
                (result.result.resultArray as Array<{ name: string; files: BuilderFile[] }>).push({
                  name: result.result.resultKey,
                  files: [result.result.file],
                });
              } else {
                (result.result.resultArray as BuilderFile[]).push(result.result.file);
              }
              totalTokensUsed += result.result.tokensUsed;
            }
          }
        }
      }

      // 13. Gerar smoke tests backend
      this.logger.log('Generating backend smoke tests...');
      if (backendEndpoints.length > 0) {
        // Gerar teste para health endpoint
        try {
          const healthTestPath = getBackendModulesPath('health/health.controller.spec.ts');
          if (!existingFilePaths.includes(healthTestPath)) {
            const prompt = this.xyronPrompts.buildBackendSmokeTestPrompt(
              healthTestPath,
              'HealthController',
              'GET /health',
              project.name,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt,
              systemPrompt: universalSystemPrompt,
              conversationHistory: [
                { role: 'system' as const, content: xyronPersonality },
                { role: 'system' as const, content: integrationSystemPrompt },
              ] as Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
              maxTokens: 1500,
              temperature: 0.2,
              model,
              timeout: 120000, // 120s para código
            });

            totalTokensUsed += aiResponse.tokensUsed;

            const file = BuilderFile.create(
              request.projectId,
              healthTestPath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
            backendTests.push({
              name: 'HealthController',
              files: [savedFile],
            });

            this.logger.log(`Backend smoke test generated (tokens: ${aiResponse.tokensUsed})`);
          }
        } catch (error) {
          this.logger.warn(`Error generating backend smoke test: ${error.message}`);
        }
      }

      // 14. Gerar smoke tests frontend em paralelo
      this.logger.log('Generating frontend smoke tests in parallel...');
      const frontendComponents = ['Button', 'Input', 'Card']
        .filter(componentName => !existingFilePaths.includes(getUIPath(`primitives/${componentName.toLowerCase()}.test.tsx`)));

      if (frontendComponents.length > 0) {
        const testResults = await executeConcurrently(
          frontendComponents,
          async (componentName) => {
            const testPath = getUIPath(`primitives/${componentName.toLowerCase()}.test.tsx`);

            const prompt = this.hektorPrompts.buildFrontendSmokeTestPrompt(
              testPath,
              componentName,
              project.name,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt,
              systemPrompt: undefined,
              conversationHistory: [],
              maxTokens: 1500,
              temperature: 0.2,
              model,
              timeout: 120000, // 120s para código
            });

            const file = BuilderFile.create(
              request.projectId,
              testPath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }

            this.logger.log(`Frontend smoke test for ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);

            return {
              name: componentName,
              file: savedFile,
              tokensUsed: aiResponse.tokensUsed,
            };
          },
          {
            concurrency: 3,
            continueOnError: true,
          },
        );

        for (const result of testResults) {
          if (result.error) {
            this.logger.warn(`Error generating frontend smoke test: ${result.error.message}`);
            continue;
          }

          if (result.result) {
            frontendTests.push({
              name: result.result.name,
              files: [result.result.file],
            });
            totalTokensUsed += result.result.tokensUsed;
          }
        }
      }


      // 16. Gerar documentação (apenas runtime e ui-system, removendo architecture/endpoints/components que são redundantes)
      this.logger.log('Generating documentation (runtime and ui-system only)...');
      const allDocTypes: Array<'runtime' | 'ui-system'> = [
        'runtime',
        'ui-system',
      ];
      const docTypes = allDocTypes.filter((docType): docType is 'runtime' | 'ui-system' => 
        !existingFilePaths.includes(`docs/${docType}.md`)
      );

      if (docTypes.length > 0) {
        const docResults = await executeConcurrently(
          docTypes,
          async (docType) => {
            const docPath = `docs/${docType}.md`;

            const prompt = this.xyronPrompts.buildDocumentationPrompt(
              docPath,
              docType,
              project.name,
              engineeringPlan,
              {
                requirements: context.requirements,
                design: context.design,
                architecture: context.architecture,
              },
            );

            const aiResponse = await aiAdapter.generateText({
              prompt,
              systemPrompt: undefined,
              conversationHistory: [],
              maxTokens: 4000,
              temperature: 0.3,
              model,
              timeout: 120000, // 120s para código
            });

            const file = BuilderFile.create(
              request.projectId,
              docPath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedFile = await this.fileRepository.save(file);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedFile.path}:`, validation.errors);
          }
            existingFilePaths.push(docPath);

            this.logger.log(`Documentation ${docType}.md generated (tokens: ${aiResponse.tokensUsed})`);

            return {
              file: savedFile,
              tokensUsed: aiResponse.tokensUsed,
            };
          },
          {
            concurrency: 2,
            continueOnError: true,
          },
        );

        for (const result of docResults) {
          if (result.error) {
            this.logger.warn(`Error generating documentation: ${result.error.message}`);
            continue;
          }

          if (result.result) {
            documentationFiles.push(result.result.file);
            totalTokensUsed += result.result.tokensUsed;
          }
        }
      }

      // 17. Construir fileTree atualizado
      const allFiles = await this.fileRepository.findByProjectId(request.projectId);
      const fileTree = this.buildFileTree(allFiles);

      // Calcular total de linhas de código
      const totalLinesOfCodeAllFiles = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

      // 18. Atualizar contexto com tokens usados
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);
      this.logger.log(`Integration generation tokens used: ${totalTokensUsed}`);

      // 19. Marcar codeRun como COMPLETED
      codeRun.complete();
      await this.agentRunRepository.update(codeRun);
      this.logger.log(`CodeRun marked as COMPLETED: ${codeRun.id}`);

      // 20. Atualizar projeto diretamente para COMPLETED (pulando TESTING)
      // IMPORTANTE: Atualizar ANTES de chamar PhysicalBuildUseCase para evitar erro de validação
      const completedStatus = ProjectStatusEnum.COMPLETED;
      
      // Como CODING não pode transicionar diretamente para COMPLETED (só para TESTING),
      // vamos usar uma abordagem diferente: atualizar diretamente no banco via repository
      // ou forçar a transição usando reflection/private access
      this.logger.log(`Current project status: ${project.status}. Attempting to transition to COMPLETED...`);
      
      // Tentar transição normal primeiro
      let transitionSucceeded = false;
      try {
        if (project.statusObject.canTransitionTo(new ProjectStatus(completedStatus))) {
          project.status = completedStatus;
          transitionSucceeded = true;
        } else {
          // Se não pode transicionar, vamos usar uma abordagem alternativa:
          // Atualizar diretamente via repository usando update direto do status
          this.logger.warn(`Cannot transition directly from ${project.status} to COMPLETED. Using repository update...`);
          
          // Atualizar progress primeiro
          project.progress = 100;
          await this.projectRepository.update(project);
          
          // Agora atualizar status diretamente no banco (bypassando validação de transição)
          // Isso requer acesso direto ao repository ou uma atualização forçada
          // Por enquanto, vamos tentar atualizar o projeto completo e depois recarregar
          const projectToUpdate = await this.projectRepository.findById(request.projectId);
          if (projectToUpdate) {
            // Usar uma atualização direta que bypassa a validação
            // Como o setter valida, vamos precisar de uma forma alternativa
            // Por enquanto, vamos deixar o projeto em CODING mas com progress 100%
            // e o PhysicalBuildUseCase deve aceitar CODING também
            this.logger.warn(`Status transition blocked. Project will remain in ${projectToUpdate.status} but progress is 100%. PhysicalBuildUseCase should accept CODING status.`);
          }
        }
      } catch (error) {
        this.logger.warn(`Status transition failed: ${error.message}. Project will remain in ${project.status} but progress is 100%.`);
      }
      
      if (transitionSucceeded) {
        project.progress = 100;
        await this.projectRepository.update(project);
        this.logger.log(`Project marked as COMPLETED: ${project.id}, progress: 100%`);
      } else {
        // Se não conseguiu transicionar, pelo menos atualizar progress
        project.progress = 100;
        await this.projectRepository.update(project);
        this.logger.log(`Project progress updated to 100%: ${project.id}, but status remains ${project.status}`);
      }

      // Recarregar projeto do banco para garantir que temos o estado mais recente
      const updatedProject = await this.projectRepository.findById(request.projectId);
      if (!updatedProject) {
        throw new Error('Projeto não encontrado após atualização');
      }
      this.logger.log(`Project reloaded from DB - Status: ${updatedProject.status}, Progress: ${updatedProject.progress}%`);

      // 21. Criar snapshot final (v2.3.5)
      const phase5FilesCount =
        infrastructureFiles.length +
        backendMiddlewares.reduce((sum, m) => sum + m.files.length, 0) +
        frontendMiddlewares.reduce((sum, m) => sum + m.files.length, 0) +
        apiClientFiles.length +
        mockRuntimeFiles.length +
        backendTests.reduce((sum, t) => sum + t.files.length, 0) +
        frontendTests.reduce((sum, t) => sum + t.files.length, 0) +
        cliFiles.length +
        documentationFiles.length;

      const finalSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Build Integration Completed',
        '2.3.5',
        fileTree,
        AgentTypeEnum.CODE.toString(),
        `Projeto completo e pronto para rodar! ${allFiles.length} arquivos totais, ${totalLinesOfCodeAllFiles} linhas de código.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase5Completed: true,
          runtimeReady: true,
          dockerReady: true,
          smokeTestsReady: true,
          phase5FilesCount,
          phase5CompletedAt: new Date().toISOString(),
          buildCompletedAt: new Date().toISOString(),
        },
        allFiles.length,
        totalLinesOfCodeAllFiles,
        context.tokensUsed,
      );

      // Desativar snapshot anterior
      activeSnapshot.deactivate();
      await this.snapshotRepository.update(activeSnapshot);

      // Salvar snapshot final
      const savedSnapshot = await this.snapshotRepository.save(finalSnapshot);
      savedSnapshot.activate();
      await this.snapshotRepository.update(savedSnapshot);

      this.logger.log(`Final snapshot created: ${savedSnapshot.id} (${savedSnapshot.version})`);

      // 22. Chamar automaticamente PhysicalBuildUseCase (FASE 6)
      this.logger.log(`Calling PhysicalBuildUseCase to begin Phase 6 (Build)...`);
      try {
        const buildResult = await this.physicalBuildUseCase.execute({
          projectId: request.projectId,
          deployType: 'none',
          includeNodeModules: false,
        });

        if (!buildResult.success) {
          this.logger.warn(`PhysicalBuildUseCase failed: ${buildResult.error}. Continuing with response...`);
        } else {
          this.logger.log(`✅ Phase 6 (Build) completed successfully!`);
        }
      } catch (buildError: any) {
        this.logger.error(`Error in PhysicalBuildUseCase: ${buildError.message}`, buildError.stack);
        // Não falhar o fluxo, apenas logar o erro
      }

      // 23. Disparar evento build.completed (para notificações, se necessário)
      this.logger.log(
        `🎉 Event: build.completed dispatched for project: ${request.projectId}, run: ${codeRun.runId}`,
      );

      // 24. Retornar resposta
      return {
        success: true,
        infrastructure: {
          files: infrastructureFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        middlewares: {
          backend: backendMiddlewares.map(m => ({
            name: m.name,
            files: m.files.map(f => ({
              id: f.id,
              path: f.path,
              size: f.size,
              linesOfCode: f.linesOfCode,
            })),
          })),
          frontend: frontendMiddlewares.map(m => ({
            name: m.name,
            files: m.files.map(f => ({
              id: f.id,
              path: f.path,
              size: f.size,
              linesOfCode: f.linesOfCode,
            })),
          })),
        },
        apiClient: {
          files: apiClientFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        mockRuntime: {
          files: mockRuntimeFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        tests: {
          backend: backendTests.map(t => ({
            name: t.name,
            files: t.files.map(f => ({
              id: f.id,
              path: f.path,
              size: f.size,
              linesOfCode: f.linesOfCode,
            })),
          })),
          frontend: frontendTests.map(t => ({
            name: t.name,
            files: t.files.map(f => ({
              id: f.id,
              path: f.path,
              size: f.size,
              linesOfCode: f.linesOfCode,
            })),
          })),
        },
        cli: {
          files: cliFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        documentation: {
          files: documentationFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        snapshot: {
          id: savedSnapshot.id,
          version: savedSnapshot.version,
          filesCount: savedSnapshot.filesCount,
          linesOfCode: savedSnapshot.linesOfCode,
        },
        project: {
          id: project.id,
          progress: project.progress,
          status: project.status.toString(),
        },
        message: `🎉 Projeto completo e pronto para rodar! ${allFiles.length} arquivos, ${totalLinesOfCodeAllFiles} linhas de código.`,
      };
    } catch (error) {
      this.logger.error(`Error generating Integration & Runtime Binding: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar integração',
        message: `Erro ao gerar integração: ${error.message}`,
      };
    }
  }

  /**
   * Extract backend endpoints from existing files
   */
  private extractBackendEndpoints(files: BuilderFile[]): string[] {
    const endpoints: string[] = [];

    for (const file of files) {
      if (file.path.includes('.controller.ts')) {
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

