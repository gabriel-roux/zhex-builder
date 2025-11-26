/* eslint-disable prettier/prettier */

import { Controller, Post, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { StopPreviewUseCase } from '../../../application/use-cases/preview/stop-preview.use-case';
import { GetPreviewFrameUseCase } from '../../../application/use-cases/preview/get-preview-frame.use-case';
import { GetPreviewLogsUseCase } from '../../../application/use-cases/preview/get-preview-logs.use-case';

@Controller('builder/projects/:projectId/preview')
@UseGuards(JwtAuthGuard)
export class BuilderPreviewController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
  ) {}

  @Post('start')
  async startPreview(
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

    const useCase = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    return useCase.execute({
      projectId,
    });
  }

  @Post('stop')
  async stopPreview(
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

    const useCase = new StopPreviewUseCase(this.previewRepository);

    return useCase.execute({
      projectId,
    });
  }

  @Get('frame')
  async getFrame(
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

    const useCase = new GetPreviewFrameUseCase(this.previewRepository);

    return useCase.execute({
      projectId,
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

    const useCase = new GetPreviewLogsUseCase(this.previewRepository);

    return useCase.execute({
      projectId,
    });
  }
}

