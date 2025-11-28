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
import { PhysicalBuildUseCase } from '../../application/use-cases/physical-build/physical-build.use-case';
import { AnalyzeLogsUseCase } from '../../application/use-cases/log-agent/analyze-logs.use-case';
import { ApplyAutoFixUseCase } from '../../application/use-cases/autofix/apply-autofix.use-case';
import { StartPreviewUseCase } from '../../application/use-cases/preview/start-preview.use-case';
import { IBuilderErrorRepository } from '../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../application/repositories/builder-auto-fix.repository.interface';
import { IBuilderPreviewRepository } from '../../application/repositories/builder-preview.repository.interface';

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
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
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
      // 1. Criar StartPreviewUseCase primeiro (não depende de outros)
      const startPreviewUseCase = new StartPreviewUseCase(
        this.projectRepository,
        this.previewRepository,
        this.snapshotRepository,
      );

      // 2. Criar PhysicalBuildUseCase temporário (será recriado depois)
      const physicalBuildUseCaseTemp = new PhysicalBuildUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        null as any, // Será injetado depois
      );

      // 3. Criar ApplyAutoFixUseCase
      const applyAutoFixUseCase = new ApplyAutoFixUseCase(
        this.projectRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.autoFixRepository,
        this.errorRepository,
        this.contextRepository,
        this.aiAdapterFactory,
        this.xyronPrompts,
        this.sharedUniversalPrompts,
        physicalBuildUseCaseTemp,
        startPreviewUseCase,
      );

      // 4. Criar AnalyzeLogsUseCase com ApplyAutoFixUseCase
      const analyzeLogsUseCase = new AnalyzeLogsUseCase(
        this.projectRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.errorRepository,
        this.autoFixRepository,
        this.aiAdapterFactory,
        this.xyronPrompts,
        this.sharedUniversalPrompts,
        applyAutoFixUseCase,
      );

      // 5. Recriar PhysicalBuildUseCase com AnalyzeLogsUseCase
      const physicalBuildUseCase = new PhysicalBuildUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        analyzeLogsUseCase,
      );

      // 6. Criar GenerateIntegrationUseCase (depende de PhysicalBuildUseCase)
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
        physicalBuildUseCase,
      );

      // 7. GenerateUIUseCase (não depende mais de GenerateIntegrationUseCase)
      const generateUIUseCase = new GenerateUIUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.hektorPrompts,
        this.sharedUniversalPrompts,
      );

      // 8. GenerateFrontendUseCase (não depende mais de GenerateUIUseCase)
      const generateFrontendUseCase = new GenerateFrontendUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.fileRepository,
        this.aiAdapterFactory,
        this.hektorPrompts,
        this.sharedUniversalPrompts,
      );

      // 9. GenerateBackendUseCase (depende de GenerateFrontendUseCase, GenerateUIUseCase e GenerateIntegrationUseCase)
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
        generateUIUseCase,
        generateIntegrationUseCase,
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

