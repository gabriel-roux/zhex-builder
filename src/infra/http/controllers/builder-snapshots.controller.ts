/* eslint-disable prettier/prettier */

import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';

@Controller('builder/projects/:projectId/snapshots')
@UseGuards(JwtAuthGuard)
export class BuilderSnapshotsController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
  ) {}

  @Get()
  async list(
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

    const snapshots = await this.snapshotRepository.findByProjectId(projectId);

    return {
      success: true,
      snapshots: snapshots.map(s => ({
        id: s.id,
        version: s.version,
        name: s.name,
        isActive: s.isActive,
        createdAt: s.createdAt,
      })),
    };
  }

  @Get('active')
  async getActive(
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

    const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(projectId);

    if (!activeSnapshot) {
      return {
        success: false,
        error: 'Nenhum snapshot ativo encontrado',
      };
    }

    return {
      success: true,
      snapshot: {
        id: activeSnapshot.id,
        version: activeSnapshot.version,
        name: activeSnapshot.name,
        isActive: activeSnapshot.isActive,
        createdAt: activeSnapshot.createdAt,
      },
    };
  }
}

