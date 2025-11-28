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
import { GenerateUIRequestDto, GenerateUIResponseDto } from '../../../domain/dtos/generate-ui.dto';
import { needsContext } from '../../providers/context-needs-helper';
import { executeConcurrently } from '../../../shared/utils/concurrent-executor';
import { StructureValidator } from '../../../shared/utils/structure-validator';

export interface GenerateUIRequest extends GenerateUIRequestDto {}
export interface GenerateUIResponse extends GenerateUIResponseDto {}

@Injectable()
export class GenerateUIUseCase {
  private readonly logger = new Logger(GenerateUIUseCase.name);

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

  async execute(request: GenerateUIRequest): Promise<GenerateUIResponse> {
    try {
      this.logger.log(`Generating UI/Design System for project: ${request.projectId}, run: ${request.codeRunId}`);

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

      // 5. Carregar phase 4 (buildPhases[3])
      if (!engineeringPlan.buildPhases || !Array.isArray(engineeringPlan.buildPhases) || engineeringPlan.buildPhases.length < 4) {
        throw new Error('Engineering plan inválido: buildPhases[3] (Phase 4) não encontrado');
      }

      const phase4 = engineeringPlan.buildPhases[3];
      if (phase4.phase !== 4) {
        this.logger.warn(`Phase 4 esperada, mas encontrada phase ${phase4.phase}. Continuando...`);
      }

      // Helper functions para construir caminhos baseados no projectStructure
      const getUIPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.ui || 'frontend/src/ui/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      const getComponentsPath = (subpath: string): string => {
        const basePath = engineeringPlan?.projectStructure?.frontend?.components || 'frontend/src/components/';
        const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
        return `${normalizedBase}${subpath}`;
      };

      // 6. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado.');
      }

      // 7. Buscar arquivos existentes para contexto
      const existingFiles = await this.fileRepository.findByProjectId(request.projectId);
      const existingFilePaths = existingFiles.map(f => f.path);

      // 8. Preparar para gerar arquivos
      // Sonnet 4.5 para código
      // Universal prompt + personalidade HEKTOR + prompt específico da fase
      const aiAdapter = this.aiAdapterFactory.createCodingAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('CODING');
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const hektorPersonality = this.hektorPrompts.buildHektorPersonalityPrompt();
      const phaseSystemPrompt = this.hektorPrompts.buildUISystemPrompt(
        project.name,
        project.stackType,
        project.framework || 'nextjs',
        project.language || 'typescript',
        context.design,
      );

      const tokenFiles: BuilderFile[] = [];
      const generatedPrimitives: Array<{ name: string; files: BuilderFile[] }> = [];
      const generatedComponents: Array<{ name: string; files: BuilderFile[] }> = [];
      const generatedLayouts: Array<{ name: string; files: BuilderFile[] }> = [];
      const generatedAnimations: Array<{ name: string; files: BuilderFile[] }> = [];
      let totalTokensUsed = 0;

      // 9. Gerar tokens de design (primeiro sequencial, demais paralelos)
      this.logger.log('Generating design tokens...');
      const allTokenTypes: Array<'colors' | 'spacing' | 'typography' | 'shadows' | 'radius'> = [
        'colors',
        'spacing',
        'typography',
        'shadows',
        'radius',
      ];
      const tokenTypes = allTokenTypes.filter((tokenType): tokenType is 'colors' | 'spacing' | 'typography' | 'shadows' | 'radius' => 
        !existingFilePaths.includes(getUIPath(`tokens/${tokenType}.ts`))
      );

      // Gerar primeiro token sequencialmente
      if (tokenTypes.length > 0) {
        const firstTokenType = tokenTypes[0];
        const remainingTokenTypes = tokenTypes.slice(1);

        try {
          const firstTokenPath = getUIPath(`tokens/${firstTokenType}.ts`);
          const shouldIncludeContext = needsContext(firstTokenPath, 'token');
          const contextToPass = shouldIncludeContext
            ? {
                design: context.design,
              }
            : undefined;

          const tokenPrompt = this.hektorPrompts.buildUITokensPrompt(
            firstTokenPath,
            firstTokenType,
            project.name,
            contextToPass,
          );

          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system' as const, content: hektorPersonality },
            { role: 'system' as const, content: phaseSystemPrompt },
          ];

          const aiResponse = await aiAdapter.generateText({
            prompt: tokenPrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory,
            maxTokens: 3000,
            temperature: 0.2,
            model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const tokenFile = BuilderFile.create(
            request.projectId,
            firstTokenPath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedTokenFile = await this.fileRepository.save(tokenFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedTokenFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedTokenFile.path}:`, validation.errors);
          }
          tokenFiles.push(savedTokenFile);
          existingFilePaths.push(firstTokenPath);

          this.logger.log(`Token ${firstTokenType} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (tokenError) {
          this.logger.error(`Error generating first token ${firstTokenType}: ${tokenError.message}`, tokenError.stack);
        }

        // Gerar demais tokens em paralelo
        if (remainingTokenTypes.length > 0) {
          const tokenResults = await executeConcurrently(
            remainingTokenTypes,
            async (tokenType) => {
              const tokenPath = getUIPath(`tokens/${tokenType}.ts`);
              const shouldIncludeContext = needsContext(tokenPath, 'token');
              const contextToPass = shouldIncludeContext
                ? {
                    design: context.design,
                  }
                : undefined;

              const tokenPrompt = this.hektorPrompts.buildUITokensPrompt(
                tokenPath,
                tokenType,
                project.name,
                contextToPass,
              );

              const aiResponse = await aiAdapter.generateText({
                prompt: tokenPrompt,
                systemPrompt: undefined,
                conversationHistory: [],
                maxTokens: 3000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const tokenFile = BuilderFile.create(
                request.projectId,
                tokenPath,
                cleanMarkdownFences(aiResponse.content),
                AgentTypeEnum.CODE,
                true,
              );

              const savedTokenFile = await this.fileRepository.save(tokenFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedTokenFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedTokenFile.path}:`, validation.errors);
          }
              existingFilePaths.push(tokenPath);

              this.logger.log(`Token ${tokenType} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                file: savedTokenFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 6, // Reduzido de 8 para tokens
              continueOnError: true,
            },
          );

          for (const tokenResult of tokenResults) {
            if (tokenResult.error) {
              this.logger.error(`Error generating token: ${tokenResult.error.message}`);
              continue;
            }

            if (tokenResult.result) {
              tokenFiles.push(tokenResult.result.file);
              totalTokensUsed += tokenResult.result.tokensUsed;
            }
          }
        }
      }

      // 10. Gerar theme provider
      this.logger.log('Generating theme provider...');
      try {
        const themePath = getUIPath('theme/theme-provider.tsx');
        if (!existingFilePaths.includes(themePath)) {
          // Theme provider always needs design context
          const shouldIncludeContext = needsContext(themePath, 'theme-provider');
          const contextToPass = shouldIncludeContext
            ? {
                design: context.design,
              }
            : undefined;

          const themePrompt = this.hektorPrompts.buildUIThemePrompt(
            themePath,
            project.name,
            contextToPass,
          );

          // Theme provider is generated early, so pass system prompts here
          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system' as const, content: hektorPersonality },
            { role: 'system' as const, content: phaseSystemPrompt },
          ];

          const aiResponse = await aiAdapter.generateText({
            prompt: themePrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory,
            maxTokens: 4000,
            temperature: 0.2,
            model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const themeFile = BuilderFile.create(
            request.projectId,
            themePath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedThemeFile = await this.fileRepository.save(themeFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedThemeFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedThemeFile.path}:`, validation.errors);
          }
          tokenFiles.push(savedThemeFile);
          existingFilePaths.push(themePath);

          this.logger.log(`Theme provider generated (tokens: ${aiResponse.tokensUsed})`);
        }
      } catch (themeError) {
        this.logger.error(`Error generating theme provider: ${themeError.message}`, themeError.stack);
      }

      // 11. Gerar primitives em paralelo (primeiro sequencial, demais paralelos)
      this.logger.log('Generating UI primitives...');
      const primitives = [
        { name: 'Button', description: 'Botão reutilizável com variants e sizes' },
        { name: 'Input', description: 'Input de texto com estados e validação' },
        { name: 'Card', description: 'Card container com elevação e padding' },
        { name: 'Modal', description: 'Modal dialog com overlay e animação' },
        { name: 'Spinner', description: 'Loading spinner animado' },
        { name: 'Badge', description: 'Badge para labels e status' },
        { name: 'Divider', description: 'Divisor horizontal/vertical' },
        { name: 'Tooltip', description: 'Tooltip com posicionamento' },
      ].filter(primitive => !existingFilePaths.includes(getUIPath(`primitives/${primitive.name.toLowerCase()}.tsx`)));

      // Gerar primeiro primitive sequencialmente
      if (primitives.length > 0) {
        const firstPrimitive = primitives[0];
        const remainingPrimitives = primitives.slice(1);

        try {
          const firstPrimitivePath = getUIPath(`primitives/${firstPrimitive.name.toLowerCase()}.tsx`);
          const shouldIncludeContext = needsContext(firstPrimitivePath, 'primitive');
          const contextToPass = shouldIncludeContext
            ? {
                design: context.design,
              }
            : undefined;

          const primitivePrompt = this.hektorPrompts.buildUIPrimitivePrompt(
            firstPrimitivePath,
            firstPrimitive.name,
            firstPrimitive.description,
            project.name,
            contextToPass,
          );

          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
            { role: 'system' as const, content: hektorPersonality },
            { role: 'system' as const, content: phaseSystemPrompt },
          ];

          const aiResponse = await aiAdapter.generateText({
            prompt: primitivePrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory,
            maxTokens: 4000,
            temperature: 0.2,
            model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const primitiveFile = BuilderFile.create(
            request.projectId,
            firstPrimitivePath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedPrimitiveFile = await this.fileRepository.save(primitiveFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedPrimitiveFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedPrimitiveFile.path}:`, validation.errors);
          }
          existingFilePaths.push(firstPrimitivePath);

          generatedPrimitives.push({
            name: firstPrimitive.name,
            files: [savedPrimitiveFile],
          });

          this.logger.log(`Primitive ${firstPrimitive.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (primitiveError) {
          this.logger.error(`Error generating first primitive ${firstPrimitive.name}: ${primitiveError.message}`, primitiveError.stack);
        }

        // Gerar demais primitives em paralelo
        if (remainingPrimitives.length > 0) {
          const primitiveResults = await executeConcurrently(
            remainingPrimitives,
            async (primitive) => {
              const primitivePath = getUIPath(`primitives/${primitive.name.toLowerCase()}.tsx`);
              const shouldIncludeContext = needsContext(primitivePath, 'primitive');
              const contextToPass = shouldIncludeContext
                ? {
                    design: context.design,
                  }
                : undefined;

              const primitivePrompt = this.hektorPrompts.buildUIPrimitivePrompt(
                primitivePath,
                primitive.name,
                primitive.description,
                project.name,
                contextToPass,
              );

              const aiResponse = await aiAdapter.generateText({
                prompt: primitivePrompt,
                systemPrompt: undefined,
                conversationHistory: [],
                maxTokens: 4000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const primitiveFile = BuilderFile.create(
                request.projectId,
                primitivePath,
                cleanMarkdownFences(aiResponse.content),
                AgentTypeEnum.CODE,
                true,
              );

              const savedPrimitiveFile = await this.fileRepository.save(primitiveFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedPrimitiveFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedPrimitiveFile.path}:`, validation.errors);
          }
              existingFilePaths.push(primitivePath);

              this.logger.log(`Primitive ${primitive.name} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                name: primitive.name,
                file: savedPrimitiveFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 6, // Reduzido de 10 para primitives
              continueOnError: true,
            },
          );

          for (const primitiveResult of primitiveResults) {
            if (primitiveResult.error) {
              this.logger.error(`Error generating primitive: ${primitiveResult.error.message}`);
              continue;
            }

            if (primitiveResult.result) {
              generatedPrimitives.push({
                name: primitiveResult.result.name,
                files: [primitiveResult.result.file],
              });
              totalTokensUsed += primitiveResult.result.tokensUsed;
            }
          }
        }
      }

      // 12. Gerar componentes complexos em paralelo (se especificados no engineeringPlan)
      if (engineeringPlan.uiComponents && Array.isArray(engineeringPlan.uiComponents)) {
          const componentsToGenerate = engineeringPlan.uiComponents
          .filter(component => {
            if (!component.name) return false;
            const componentPath = component.path || getComponentsPath(`${component.name.toLowerCase()}.tsx`);
            return !existingFilePaths.includes(componentPath);
          });

        if (componentsToGenerate.length > 0) {
          this.logger.log(`Generating ${componentsToGenerate.length} complex UI components in parallel...`);

          // Separar primeiro componente dos demais
          const firstComponent = componentsToGenerate[0];
          const remainingComponents = componentsToGenerate.slice(1);

          // Gerar primeiro componente sequencialmente
          if (firstComponent) {
            const componentName = firstComponent.name;
            const componentPath = firstComponent.path || getComponentsPath(`${componentName.toLowerCase()}.tsx`);
            const description = firstComponent.description || '';
            const dependencies = firstComponent.dependencies || [];

            try {
              const shouldIncludeContext = needsContext(componentPath, 'component');
              const contextToPass = shouldIncludeContext
                ? {
                    design: context.design,
                  }
                : undefined;

              const componentData = {
                description: firstComponent.description,
                props: firstComponent.props,
                dependencies: firstComponent.dependencies,
              };

              const componentPrompt = this.hektorPrompts.buildUIComponentPrompt(
                componentPath,
                componentName,
                description,
                dependencies,
                project.name,
                componentData,
                contextToPass,
              );

              const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
                { role: 'system' as const, content: hektorPersonality },
                { role: 'system' as const, content: phaseSystemPrompt },
              ];

              const aiResponse = await aiAdapter.generateText({
                prompt: componentPrompt,
                systemPrompt: universalSystemPrompt,
                conversationHistory,
                maxTokens: 5000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              totalTokensUsed += aiResponse.tokensUsed;

              const componentFile = BuilderFile.create(
                request.projectId,
                componentPath,
                cleanMarkdownFences(aiResponse.content),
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

              generatedComponents.push({
                name: componentName,
                files: [savedComponentFile],
              });

              this.logger.log(`Component ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);
            } catch (componentError) {
              this.logger.error(`Error generating first component ${firstComponent.name}: ${componentError.message}`, componentError.stack);
            }
          }

          // Gerar demais componentes em paralelo
          if (remainingComponents.length > 0) {
            const componentResults = await executeConcurrently(
              remainingComponents,
              async (component: any) => {
                const componentName = component.name;
                const componentPath = component.path || getComponentsPath(`${componentName.toLowerCase()}.tsx`);
                const description = component.description || '';
                const dependencies = component.dependencies || [];

                const shouldIncludeContext = needsContext(componentPath, 'component');
                const contextToPass = shouldIncludeContext
                  ? {
                      design: context.design,
                    }
                  : undefined;

                const componentData = {
                  description: (component as any).description,
                  props: (component as any).props,
                  dependencies: (component as any).dependencies,
                };

                const componentPrompt = this.hektorPrompts.buildUIComponentPrompt(
                  componentPath,
                  componentName,
                  description,
                  dependencies,
                  project.name,
                  componentData,
                  contextToPass,
                );

                const aiResponse = await aiAdapter.generateText({
                  prompt: componentPrompt,
                  systemPrompt: undefined,
                  conversationHistory: [],
                  maxTokens: 5000,
                  temperature: 0.2,
                  model,
                  timeout: 120000, // 120s para código
                });

                const componentFile = BuilderFile.create(
                  request.projectId,
                  componentPath,
                  cleanMarkdownFences(aiResponse.content),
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

                this.logger.log(`Component ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);

                return {
                  name: componentName,
                  file: savedComponentFile,
                  tokensUsed: aiResponse.tokensUsed,
                };
              },
              {
                concurrency: 5,
                continueOnError: true,
              },
            );

            for (const componentResult of componentResults) {
              if (componentResult.error) {
                this.logger.error(`Error generating component: ${componentResult.error.message}`);
                continue;
              }

              if (componentResult.result) {
                generatedComponents.push({
                  name: componentResult.result.name,
                  files: [componentResult.result.file],
                });
                totalTokensUsed += componentResult.result.tokensUsed;
              }
            }
          }
        }
      }

      // 13. Gerar layout system em paralelo (primeiro sequencial, demais paralelos)
      this.logger.log('Generating layout system...');
      const layouts = [
        { name: 'Container', description: 'Container com max-width e padding responsivo' },
        { name: 'Grid', description: 'Grid system usando CSS Grid' },
        { name: 'Flex', description: 'Flex utilities component' },
        { name: 'Section', description: 'Section wrapper com espaçamento' },
        { name: 'Surface', description: 'Surface component com elevação' },
      ].filter(layout => !existingFilePaths.includes(getUIPath(`layout/${layout.name.toLowerCase()}.tsx`)));

      // Gerar primeiro layout sequencialmente
      if (layouts.length > 0) {
        const firstLayout = layouts[0];
        const remainingLayouts = layouts.slice(1);

        try {
          const firstLayoutPath = getUIPath(`layout/${firstLayout.name.toLowerCase()}.tsx`);
          const shouldIncludeContext = needsContext(firstLayoutPath, 'layout');
          const contextToPass = shouldIncludeContext
            ? {
                design: context.design,
              }
            : undefined;

          const layoutPrompt = this.hektorPrompts.buildUILayoutPrompt(
            firstLayoutPath,
            firstLayout.name,
            firstLayout.description,
            project.name,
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
            maxTokens: 3000,
            temperature: 0.2,
            model,
            timeout: 120000, // 120s para código
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const layoutFile = BuilderFile.create(
            request.projectId,
            firstLayoutPath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedLayoutFile = await this.fileRepository.save(layoutFile);
          
          // Validar estrutura
          const validation = StructureValidator.validateFile(savedLayoutFile.path, engineeringPlan?.projectStructure);
          if (!validation.isValid) {
            this.logger.error(`Invalid structure for ${savedLayoutFile.path}:`, validation.errors);
          }
          existingFilePaths.push(firstLayoutPath);

          generatedLayouts.push({
            name: firstLayout.name,
            files: [savedLayoutFile],
          });

          this.logger.log(`Layout ${firstLayout.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (layoutError) {
          this.logger.error(`Error generating first layout ${firstLayout.name}: ${layoutError.message}`, layoutError.stack);
        }

        // Gerar demais layouts em paralelo
        if (remainingLayouts.length > 0) {
          const layoutResults = await executeConcurrently(
            remainingLayouts,
            async (layout) => {
              const layoutPath = getUIPath(`layout/${layout.name.toLowerCase()}.tsx`);
              const shouldIncludeContext = needsContext(layoutPath, 'layout');
              const contextToPass = shouldIncludeContext
                ? {
                    design: context.design,
                  }
                : undefined;

              const layoutPrompt = this.hektorPrompts.buildUILayoutPrompt(
                layoutPath,
                layout.name,
                layout.description,
                project.name,
                contextToPass,
              );

              const aiResponse = await aiAdapter.generateText({
                prompt: layoutPrompt,
                systemPrompt: undefined,
                conversationHistory: [],
                maxTokens: 3000,
                temperature: 0.2,
                model,
                timeout: 120000, // 120s para código
              });

              const layoutFile = BuilderFile.create(
                request.projectId,
                layoutPath,
                cleanMarkdownFences(aiResponse.content),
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

              this.logger.log(`Layout ${layout.name} generated (tokens: ${aiResponse.tokensUsed})`);

              return {
                name: layout.name,
                file: savedLayoutFile,
                tokensUsed: aiResponse.tokensUsed,
              };
            },
            {
              concurrency: 5,
              continueOnError: true,
            },
          );

          for (const layoutResult of layoutResults) {
            if (layoutResult.error) {
              this.logger.error(`Error generating layout: ${layoutResult.error.message}`);
              continue;
            }

            if (layoutResult.result) {
              generatedLayouts.push({
                name: layoutResult.result.name,
                files: [layoutResult.result.file],
              });
              totalTokensUsed += layoutResult.result.tokensUsed;
            }
          }
        }
      }

      // 14. Gerar animações em paralelo
      this.logger.log('Generating animation components in parallel...');
      const animations = [
        { name: 'Fade', description: 'Fade in/out animation' },
        { name: 'Slide', description: 'Slide animation' },
        { name: 'Scale', description: 'Scale animation' },
      ].filter(animation => !existingFilePaths.includes(getUIPath(`animations/${animation.name.toLowerCase()}.tsx`)));

      if (animations.length > 0) {
        const animationResults = await executeConcurrently(
          animations,
          async (animation) => {
            const animationPath = getUIPath(`animations/${animation.name.toLowerCase()}.tsx`);

            const animationPrompt = this.hektorPrompts.buildUIAnimationPrompt(
              animationPath,
              animation.name,
              animation.description,
              project.name,
            );

            const aiResponse = await aiAdapter.generateText({
              prompt: animationPrompt,
              systemPrompt: undefined,
              conversationHistory: [],
              maxTokens: 2000,
              temperature: 0.2,
              model,
              timeout: 120000, // 120s para código
            });

            const animationFile = BuilderFile.create(
              request.projectId,
              animationPath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedAnimationFile = await this.fileRepository.save(animationFile);
            
            // Validar estrutura
            const validation = StructureValidator.validateFile(savedAnimationFile.path, engineeringPlan?.projectStructure);
            if (!validation.isValid) {
              this.logger.error(`Invalid structure for ${savedAnimationFile.path}:`, validation.errors);
            }
            existingFilePaths.push(animationPath);

            this.logger.log(`Animation ${animation.name} generated (tokens: ${aiResponse.tokensUsed})`);

            return {
              name: animation.name,
              file: savedAnimationFile,
              tokensUsed: aiResponse.tokensUsed,
            };
          },
          {
            concurrency: 6,
            continueOnError: true,
          },
        );

        for (const animationResult of animationResults) {
          if (animationResult.error) {
            this.logger.warn(`Error generating animation: ${animationResult.error.message}`);
            continue;
          }

          if (animationResult.result) {
            generatedAnimations.push({
              name: animationResult.result.name,
              files: [animationResult.result.file],
            });
            totalTokensUsed += animationResult.result.tokensUsed;
          }
        }
      }

      // 15. Construir fileTree atualizado
      const allFiles = await this.fileRepository.findByProjectId(request.projectId);
      const fileTree = this.buildFileTree(allFiles);

      // Calcular total de linhas de código
      const totalLinesOfCodeAllFiles = allFiles.reduce((sum, file) => sum + file.linesOfCode, 0);

      // 16. Atualizar contexto com tokens usados
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);
      this.logger.log(`UI generation tokens used: ${totalTokensUsed}`);

      // 17. Atualizar snapshot (v2.3.4)
      const phase4FilesCount =
        tokenFiles.length +
        generatedPrimitives.reduce((sum, p) => sum + p.files.length, 0) +
        generatedComponents.reduce((sum, c) => sum + c.files.length, 0) +
        generatedLayouts.reduce((sum, l) => sum + l.files.length, 0) +
        generatedAnimations.reduce((sum, a) => sum + a.files.length, 0);

      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'UI/Design System Completed',
        '2.3.4',
        fileTree,
        AgentTypeEnum.CODE.toString(),
        `Design System completo gerado. ${tokenFiles.length} tokens, ${generatedPrimitives.length} primitives, ${generatedComponents.length} components, ${allFiles.length} arquivos totais.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase4Completed: true,
          phase4TokensCount: tokenFiles.length,
          phase4PrimitivesCount: generatedPrimitives.length,
          phase4ComponentsCount: generatedComponents.length,
          phase4LayoutsCount: generatedLayouts.length,
          phase4AnimationsCount: generatedAnimations.length,
          phase4FilesCount,
          phase4CompletedAt: new Date().toISOString(),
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

      // 18. Atualizar project.progress = 90%
      project.progress = 90;
      await this.projectRepository.update(project);
      this.logger.log(`Project progress updated to 90%: ${project.id}`);

      // Nota: GenerateIntegrationUseCase agora é chamado pelo GenerateBackendUseCase após Frontend e UI terminarem
      this.logger.log(
        `✅ Phase 4 (UI) completed. GenerateIntegrationUseCase will be called by GenerateBackendUseCase after both Frontend and UI complete.`,
      );

      // 20. Retornar resposta
      return {
        success: true,
        tokens: {
          files: tokenFiles.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        },
        primitives: generatedPrimitives.map(p => ({
          name: p.name,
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
        layouts: generatedLayouts.map(l => ({
          name: l.name,
          files: l.files.map(f => ({
            id: f.id,
            path: f.path,
            size: f.size,
            linesOfCode: f.linesOfCode,
          })),
        })),
        animations: generatedAnimations.map(a => ({
          name: a.name,
          files: a.files.map(f => ({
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
        message: `Design System completo gerado! ${tokenFiles.length} tokens, ${generatedPrimitives.length} primitives, ${generatedComponents.length} components, ${allFiles.length} arquivos totais.`,
      };
    } catch (error) {
      this.logger.error(`Error generating UI/Design System: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar Design System',
        message: `Erro ao gerar Design System: ${error.message}`,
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

