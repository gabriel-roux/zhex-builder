/* eslint-disable prettier/prettier */

import { Controller, Post, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { IBuilderLogRepository } from '../../../application/repositories/builder-log.repository.interface';
import { PhysicalBuildUseCase } from '../../../application/use-cases/physical-build/physical-build.use-case';
import { AnalyzeLogsUseCase } from '../../../application/use-cases/log-agent/analyze-logs.use-case';
import { AIAdapterFactory } from '../../../application/factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../../application/providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../../application/providers/shared-universal-prompts.provider';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import { ApplyAutoFixUseCase } from '../../../application/use-cases/autofix/apply-autofix.use-case';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';

@Controller('builder/projects/:projectId/build')
@UseGuards(JwtAuthGuard)
export class BuilderBuildsController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly logRepository: IBuilderLogRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly previewRepository: IBuilderPreviewRepository,
  ) {}

  @Post()
  async startBuild(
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

    // Criar PhysicalBuildUseCase temporário (será recriado depois)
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
    const useCase = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      analyzeLogsUseCase,
    );

    return useCase.execute({
      projectId,
      deployType: 'none',
      includeNodeModules: false,
    });
  }

  @Get('logs')
  async getLogs(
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

    const logs = await this.logRepository.findByProjectId(projectId);

    return {
      success: true,
      logs: logs.map(l => ({
        id: l.id,
        timestamp: l.createdAt.toISOString(),
        level: l.level,
        source: l.source,
        message: l.message,
        filePath: l.metadata?.filePath || undefined,
        createdAt: l.createdAt,
      })),
    };
  }
}

