/* eslint-disable prettier/prettier */

import { Controller, Get, Put, Param, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { FileStatusEnum } from '../../../domain/value-objects/file-status';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';

@Controller('builder/projects/:projectId/files')
@UseGuards(JwtAuthGuard)
export class BuilderFilesController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly fileRepository: IBuilderFileRepository,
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

    const files = await this.fileRepository.findByProjectId(projectId);

    return {
      success: true,
      files: files.map(f => ({
        id: f.id,
        path: f.path,
        name: f.name,
        extension: f.extension,
        status: f.status,
        isGenerated: f.isGenerated,
        createdAt: f.createdAt,
      })),
    };
  }

  @Get('*')
  async getFile(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
    @Param('0') filePath: string,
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

    const file = await this.fileRepository.findByPath(projectId, filePath);

    if (!file) {
      return {
        success: false,
        error: 'Arquivo não encontrado',
      };
    }

    return {
      success: true,
      file: {
        id: file.id,
        path: file.path,
        name: file.name,
        extension: file.extension,
        content: file.content,
        status: file.status,
        isGenerated: file.isGenerated,
        createdAt: file.createdAt,
      },
    };
  }

  @Put('*')
  async updateFile(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
    @Param('0') filePath: string,
    @Body() body: { content: string },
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

    const file = await this.fileRepository.findByPath(projectId, filePath);

    if (!file) {
      return {
        success: false,
        error: 'Arquivo não encontrado',
      };
    }

    // Atualizar arquivo
    file.content = body.content;
    file.isGenerated = false; // Marcar como editado manualmente
    file.status = FileStatusEnum.NEEDS_UPDATE;

    const updatedFile = await this.fileRepository.update(file);

    // Criar snapshot incremental
    const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(projectId);
    if (activeSnapshot) {
      const fileTree = { ...activeSnapshot.fileTree };
      fileTree[filePath] = {
        path: file.path,
        name: file.name,
        extension: file.extension,
      };

      // Criar novo snapshot (versão incremental)
      const newSnapshot = BuilderSnapshot.create(
        projectId,
        `Manual Edit: ${filePath}`,
        this.incrementVersion(activeSnapshot.version),
        fileTree,
        user.id,
        `Edição manual do arquivo ${filePath}`,
        activeSnapshot.context,
        activeSnapshot.agentState,
        activeSnapshot.filesCount,
        activeSnapshot.linesOfCode,
        activeSnapshot.tokensUsed,
      );

      const savedSnapshot = await this.snapshotRepository.save(newSnapshot);

      // Desativar snapshot anterior e ativar o novo
      await this.snapshotRepository.deactivate(activeSnapshot.id);
      await this.snapshotRepository.activate(savedSnapshot.id);
    }

    return {
      success: true,
      file: {
        id: updatedFile.id,
        path: updatedFile.path,
        name: updatedFile.name,
        content: updatedFile.content,
        isGenerated: updatedFile.isGenerated,
        status: updatedFile.status,
      },
      message: 'Arquivo atualizado com sucesso',
    };
  }

  private incrementVersion(version: string): string {
    const parts = version.split('.');
    const lastPart = parseInt(parts[parts.length - 1]) + 1;
    parts[parts.length - 1] = lastPart.toString();
    return parts.join('.');
  }
}

