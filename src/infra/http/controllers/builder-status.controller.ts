/* eslint-disable prettier/prettier */

import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import { GetProjectStatusUseCase } from '../../../application/use-cases/projects/get-project-status.use-case';

@Controller('builder/projects/:projectId/status')
@UseGuards(JwtAuthGuard)
export class BuilderStatusController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
  ) {}

  @Get()
  async getStatus(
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

    const useCase = new GetProjectStatusUseCase(
      this.projectRepository,
      this.contextRepository,
      this.snapshotRepository,
      this.agentRunRepository,
      this.previewRepository,
      this.errorRepository,
      this.autoFixRepository,
    );

    return useCase.execute({
      projectId,
      companyId: user.companyId,
    });
  }
}

