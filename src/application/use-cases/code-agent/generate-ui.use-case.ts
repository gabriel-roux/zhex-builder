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
import { GenerateIntegrationUseCase } from './generate-integration.use-case';
import { needsContext } from '../../providers/context-needs-helper';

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
    private readonly generateIntegrationUseCase: GenerateIntegrationUseCase,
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

      // 9. Gerar tokens de design
      this.logger.log('Generating design tokens...');
      const tokenTypes: Array<'colors' | 'spacing' | 'typography' | 'shadows' | 'radius'> = [
        'colors',
        'spacing',
        'typography',
        'shadows',
        'radius',
      ];

      let isFirstToken = true;

      for (const tokenType of tokenTypes) {
        try {
          const tokenPath = `src/ui/tokens/${tokenType}.ts`;
          if (existingFilePaths.includes(tokenPath)) {
            this.logger.warn(`Token ${tokenType} já existe. Pulando...`);
            continue;
          }

          // Apply needsContext() - mathematical tokens don't need context
          const shouldIncludeContext = needsContext(tokenPath, 'token');
          const contextToPass = shouldIncludeContext && isFirstToken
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

          // Pass system prompts only on first iteration
          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = isFirstToken
            ? [
                { role: 'system' as const, content: hektorPersonality },
                { role: 'system' as const, content: phaseSystemPrompt },
              ]
            : [];

          const aiResponse = await aiAdapter.generateText({
            prompt: tokenPrompt,
            systemPrompt: isFirstToken ? universalSystemPrompt : undefined,
            conversationHistory,
            maxTokens: 3000,
            temperature: 0.2,
            model,
          });

          isFirstToken = false;

          totalTokensUsed += aiResponse.tokensUsed;

          const tokenFile = BuilderFile.create(
            request.projectId,
            tokenPath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedTokenFile = await this.fileRepository.save(tokenFile);
          tokenFiles.push(savedTokenFile);
          existingFilePaths.push(tokenPath);

          this.logger.log(`Token ${tokenType} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (tokenError) {
          this.logger.error(`Error generating token ${tokenType}: ${tokenError.message}`, tokenError.stack);
        }
      }

      // 10. Gerar theme provider
      this.logger.log('Generating theme provider...');
      try {
        const themePath = 'src/ui/theme/theme-provider.tsx';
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
          tokenFiles.push(savedThemeFile);
          existingFilePaths.push(themePath);

          this.logger.log(`Theme provider generated (tokens: ${aiResponse.tokensUsed})`);
        }
      } catch (themeError) {
        this.logger.error(`Error generating theme provider: ${themeError.message}`, themeError.stack);
      }

      // 11. Gerar primitives (componentes base)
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
      ];

      let isFirstPrimitive = true;

      for (const primitive of primitives) {
        try {
          const primitivePath = `src/ui/primitives/${primitive.name.toLowerCase()}.tsx`;
          if (existingFilePaths.includes(primitivePath)) {
            continue;
          }

          // Apply needsContext() - primitives usually don't need full design context
          const shouldIncludeContext = needsContext(primitivePath, 'primitive');
          const contextToPass = shouldIncludeContext && isFirstPrimitive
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

          // Pass system prompts only on first iteration
          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = isFirstPrimitive
            ? [
                { role: 'system' as const, content: hektorPersonality },
                { role: 'system' as const, content: phaseSystemPrompt },
              ]
            : [];

          const aiResponse = await aiAdapter.generateText({
            prompt: primitivePrompt,
            systemPrompt: isFirstPrimitive ? universalSystemPrompt : undefined,
            conversationHistory,
            maxTokens: 4000,
            temperature: 0.2,
            model,
          });

          isFirstPrimitive = false;

          totalTokensUsed += aiResponse.tokensUsed;

          const primitiveFile = BuilderFile.create(
            request.projectId,
            primitivePath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedPrimitiveFile = await this.fileRepository.save(primitiveFile);
          existingFilePaths.push(primitivePath);

          generatedPrimitives.push({
            name: primitive.name,
            files: [savedPrimitiveFile],
          });

          this.logger.log(`Primitive ${primitive.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (primitiveError) {
          this.logger.error(`Error generating primitive ${primitive.name}: ${primitiveError.message}`, primitiveError.stack);
        }
      }

      // 12. Gerar componentes complexos (se especificados no engineeringPlan)
      if (engineeringPlan.uiComponents && Array.isArray(engineeringPlan.uiComponents)) {
        this.logger.log(`Generating ${engineeringPlan.uiComponents.length} complex UI components...`);

        let isFirstComponent = true;

        for (const component of engineeringPlan.uiComponents) {
          const componentName = component.name;
          const componentPath = component.path || `src/ui/components/${componentName.toLowerCase()}.tsx`;
          const description = component.description || '';
          const dependencies = component.dependencies || [];

          if (!componentName) {
            this.logger.warn(`Skipping component: name não encontrado`);
            continue;
          }

          try {
            if (existingFilePaths.includes(componentPath)) {
              continue;
            }

            // Apply needsContext() - complex components need design context
            const shouldIncludeContext = needsContext(componentPath, 'component');
            const contextToPass = shouldIncludeContext && isFirstComponent
              ? {
                  design: context.design,
                }
              : undefined;

            // Pass only relevant component data
            const componentData = {
              description: component.description,
              props: component.props,
              dependencies: component.dependencies,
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

            // Pass system prompts only on first iteration
            const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = isFirstComponent
              ? [
                  { role: 'system' as const, content: hektorPersonality },
                  { role: 'system' as const, content: phaseSystemPrompt },
                ]
              : [];

            const aiResponse = await aiAdapter.generateText({
              prompt: componentPrompt,
              systemPrompt: isFirstComponent ? universalSystemPrompt : undefined,
              conversationHistory,
              maxTokens: 5000,
              temperature: 0.2,
              model,
            });

            isFirstComponent = false;

            totalTokensUsed += aiResponse.tokensUsed;

            const componentFile = BuilderFile.create(
              request.projectId,
              componentPath,
              cleanMarkdownFences(aiResponse.content),
              AgentTypeEnum.CODE,
              true,
            );

            const savedComponentFile = await this.fileRepository.save(componentFile);
            existingFilePaths.push(componentPath);

            generatedComponents.push({
              name: componentName,
              files: [savedComponentFile],
            });

            this.logger.log(`Component ${componentName} generated (tokens: ${aiResponse.tokensUsed})`);
          } catch (componentError) {
            this.logger.error(`Error generating component ${componentName}: ${componentError.message}`, componentError.stack);
          }
        }
      }

      // 13. Gerar layout system
      this.logger.log('Generating layout system...');
      let isFirstLayout = true;
      const layouts = [
        { name: 'Container', description: 'Container com max-width e padding responsivo' },
        { name: 'Grid', description: 'Grid system usando CSS Grid' },
        { name: 'Flex', description: 'Flex utilities component' },
        { name: 'Section', description: 'Section wrapper com espaçamento' },
        { name: 'Surface', description: 'Surface component com elevação' },
      ];

      for (const layout of layouts) {
        try {
          const layoutPath = `src/ui/layout/${layout.name.toLowerCase()}.tsx`;
          if (existingFilePaths.includes(layoutPath)) {
            continue;
          }

          // Apply needsContext() - layouts are complex and need design context
          const shouldIncludeContext = needsContext(layoutPath, 'layout');
          const contextToPass = shouldIncludeContext && isFirstLayout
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

          // Pass system prompts only on first iteration
          const conversationHistory: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = isFirstLayout
            ? [
                { role: 'system' as const, content: hektorPersonality },
                { role: 'system' as const, content: phaseSystemPrompt },
              ]
            : [];

          const aiResponse = await aiAdapter.generateText({
            prompt: layoutPrompt,
            systemPrompt: isFirstLayout ? universalSystemPrompt : undefined,
            conversationHistory,
            maxTokens: 3000,
            temperature: 0.2,
            model,
          });

          isFirstLayout = false;

          totalTokensUsed += aiResponse.tokensUsed;

          const layoutFile = BuilderFile.create(
            request.projectId,
            layoutPath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedLayoutFile = await this.fileRepository.save(layoutFile);
          existingFilePaths.push(layoutPath);

          generatedLayouts.push({
            name: layout.name,
            files: [savedLayoutFile],
          });

          this.logger.log(`Layout ${layout.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (layoutError) {
          this.logger.error(`Error generating layout ${layout.name}: ${layoutError.message}`, layoutError.stack);
        }
      }

      // 14. Gerar animações (opcional)
      this.logger.log('Generating animation components...');
      const animations = [
        { name: 'Fade', description: 'Fade in/out animation' },
        { name: 'Slide', description: 'Slide animation' },
        { name: 'Scale', description: 'Scale animation' },
      ];

      for (const animation of animations) {
        try {
          const animationPath = `src/ui/animations/${animation.name.toLowerCase()}.tsx`;
          if (existingFilePaths.includes(animationPath)) {
            continue;
          }

          const animationPrompt = this.hektorPrompts.buildUIAnimationPrompt(
            animationPath,
            animation.name,
            animation.description,
            project.name,
          );

          const aiResponse = await aiAdapter.generateText({
            prompt: animationPrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory: [
              { role: 'system', content: hektorPersonality },
              { role: 'system', content: phaseSystemPrompt },
            ],
            maxTokens: 2000,
            temperature: 0.2,
            model,
          });

          totalTokensUsed += aiResponse.tokensUsed;

          const animationFile = BuilderFile.create(
            request.projectId,
            animationPath,
            cleanMarkdownFences(aiResponse.content),
            AgentTypeEnum.CODE,
            true,
          );

          const savedAnimationFile = await this.fileRepository.save(animationFile);
          existingFilePaths.push(animationPath);

          generatedAnimations.push({
            name: animation.name,
            files: [savedAnimationFile],
          });

          this.logger.log(`Animation ${animation.name} generated (tokens: ${aiResponse.tokensUsed})`);
        } catch (animationError) {
          this.logger.warn(`Error generating animation ${animation.name}: ${animationError.message}`);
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

      // 19. Chamar automaticamente o GenerateIntegrationUseCase para iniciar fase 5 (FINAL)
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

      // 20. Disparar evento build.completed
      // O evento será disparado pelo GenerateIntegrationUseCase
      this.logger.log(
        `✅ Phase 5 completed. build.completed will be dispatched by GenerateIntegrationUseCase for project: ${request.projectId}`,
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

