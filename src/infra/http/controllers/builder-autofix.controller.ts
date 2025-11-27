/* eslint-disable prettier/prettier */

import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { ApplyAutoFixUseCase } from '../../../application/use-cases/autofix/apply-autofix.use-case';
import { PhysicalBuildUseCase } from '../../../application/use-cases/physical-build/physical-build.use-case';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { AnalyzeLogsUseCase } from '../../../application/use-cases/log-agent/analyze-logs.use-case';
import { AIAdapterFactory } from '../../../application/factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../../application/providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../../application/providers/shared-universal-prompts.provider';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderLogRepository } from '../../../application/repositories/builder-log.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';

@Controller('builder/projects/:projectId/autofix')
@UseGuards(JwtAuthGuard)
export class BuilderAutofixController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly logRepository: IBuilderLogRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
  ) {}

  @Post('apply')
  async applyAutofix(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ) {
    // Validar projeto pertence ao companyId
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      return {
        success: false,
        error: 'Projeto não encontrado',
      };
    }

    if (project.companyId !== user.companyId) {
      return {
        success: false,
        error: 'Projeto não pertence a esta empresa',
      };
    }

    // Criar StartPreviewUseCase primeiro
    const startPreviewUseCase = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    // Criar PhysicalBuildUseCase temporário
    const physicalBuildUseCaseTemp = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      null as any, // Será injetado depois
    );

    // Criar ApplyAutoFixUseCase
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

    // Criar AnalyzeLogsUseCase com ApplyAutoFixUseCase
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

    // Recriar PhysicalBuildUseCase com AnalyzeLogsUseCase
    const physicalBuildUseCase = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      analyzeLogsUseCase,
    );

    // Recriar StartPreviewUseCase (já criado acima)
    const startPreviewUseCaseFinal = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    // Recriar ApplyAutoFixUseCase com PhysicalBuildUseCase atualizado
    const useCase = new ApplyAutoFixUseCase(
      this.projectRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.autoFixRepository,
      this.errorRepository,
      this.contextRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
      physicalBuildUseCase,
      startPreviewUseCaseFinal,
    );

    return useCase.execute({
      projectId,
      autoRebuild: true,
    });
  }
}

