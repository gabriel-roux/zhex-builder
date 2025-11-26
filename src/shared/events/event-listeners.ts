/* eslint-disable prettier/prettier */

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventDispatcher, BuilderEvent, BuilderEventPayload } from './event-dispatcher';
import { EngineerPlanUseCase } from '../../application/use-cases/engineering/engineer-plan.use-case';
import { IBuilderProjectRepository } from '../../application/repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../application/repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../application/repositories/builder-snapshot.repository.interface';
import { AIAdapterFactory } from '../../application/factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../application/providers/xyron-prompts.provider';
import { HektorPromptsProvider } from '../../application/providers/hektor-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../application/providers/shared-universal-prompts.provider';
import { CodeAgentStartUseCase } from '../../application/use-cases/code-agent/code-agent-start.use-case';
import { GenerateRootStructureUseCase } from '../../application/use-cases/code-agent/generate-root-structure.use-case';
import { IBuilderFileRepository } from '../../application/repositories/builder-file.repository.interface';
import { GenerateBackendUseCase } from '../../application/use-cases/code-agent/generate-backend.use-case';
import { GenerateFrontendUseCase } from '../../application/use-cases/code-agent/generate-frontend.use-case';
import { GenerateUIUseCase } from '../../application/use-cases/code-agent/generate-ui.use-case';
import { GenerateIntegrationUseCase } from '../../application/use-cases/code-agent/generate-integration.use-case';

/**
 * Event Listeners para o Builder
 * Registra listeners para eventos do sistema e executa use cases automaticamente
 */
@Injectable()
export class BuilderEventListeners implements OnModuleInit {
  private readonly logger = new Logger(BuilderEventListeners.name);

  constructor(
    private readonly eventDispatcher: EventDispatcher,
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly hektorPrompts: HektorPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
  ) {}

  onModuleInit() {
    this.registerListeners();
  }

  private registerListeners(): void {
    // Listener para build.start → EngineerPlanUseCase
    this.eventDispatcher.on('build.start', async (payload: BuilderEventPayload) => {
      await this.handleBuildStart(payload);
    });

    // Listener para build.prepare → CodeAgentStartUseCase
    this.eventDispatcher.on('build.prepare', async (payload: BuilderEventPayload) => {
      await this.handleBuildPrepare(payload);
    });

    this.logger.log('Event listeners registered');
  }

  /**
   * Handler para build.start → chama EngineerPlanUseCase
   * Nota: StartBuildUseCase já chama EngineerPlanUseCase diretamente,
   * então este listener é apenas para casos onde o evento é disparado externamente
   */
  private async handleBuildStart(payload: BuilderEventPayload): Promise<void> {
    try {
      this.logger.log(`Handling build.start event for project: ${payload.projectId}`);
      // Nota: StartBuildUseCase já chama EngineerPlanUseCase diretamente
      // Este listener pode ser usado para notificações ou outros casos
      this.logger.log(`build.start event received for project: ${payload.projectId}`);
    } catch (error: any) {
      this.logger.error(`Error handling build.start event: ${error.message}`, error.stack);
    }
  }

  /**
   * Handler para build.prepare → chama CodeAgentStartUseCase
   */
  private async handleBuildPrepare(payload: BuilderEventPayload): Promise<void> {
    try {
      this.logger.log(`Handling build.prepare event for project: ${payload.projectId}`);

      // Buscar engineer run
      const engineerRunId = payload.engineerRunId;
      if (!engineerRunId) {
        this.logger.warn('No engineerRunId in payload, cannot start CodeAgent');
        return;
      }

      // Instanciar use cases necessários na ordem correta
      // 1. GenerateIntegrationUseCase (não depende de outros)
      const generateIntegrationUseCase = new GenerateIntegrationUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.xyronPrompts,
        this.hektorPrompts,
        this.sharedUniversalPrompts,
      );

      // 2. GenerateUIUseCase (depende de GenerateIntegrationUseCase)
      const generateUIUseCase = new GenerateUIUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.hektorPrompts,
        this.sharedUniversalPrompts,
        generateIntegrationUseCase,
      );

      // 3. GenerateFrontendUseCase (depende de GenerateUIUseCase)
      const generateFrontendUseCase = new GenerateFrontendUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.hektorPrompts,
        this.sharedUniversalPrompts,
        generateUIUseCase,
      );

      // 4. GenerateBackendUseCase (depende de GenerateFrontendUseCase)
      const generateBackendUseCase = new GenerateBackendUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.xyronPrompts,
        this.sharedUniversalPrompts,
        generateFrontendUseCase,
      );

      const generateRootStructureUseCase = new GenerateRootStructureUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.xyronPrompts,
        this.sharedUniversalPrompts,
        generateBackendUseCase,
      );

      const codeAgentStartUseCase = new CodeAgentStartUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        generateRootStructureUseCase,
      );

      // Executar CodeAgentStartUseCase
      const result = await codeAgentStartUseCase.execute({
        projectId: payload.projectId,
        engineerRunId,
      });

      if (!result.success) {
        this.logger.error(`CodeAgentStartUseCase failed: ${result.error}`);
      } else {
        this.logger.log(`CodeAgentStartUseCase completed successfully for project: ${payload.projectId}`);
      }
    } catch (error: any) {
      this.logger.error(`Error handling build.prepare event: ${error.message}`, error.stack);
    }
  }
}

