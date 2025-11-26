/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderFileRepository } from '../../../../application/repositories/builder-file.repository.interface';
import { BuilderFile } from '../../../../domain/entities/builder-file';
import { BuilderFileMapper } from '../../mappers/builder-file.mapper';
import { FileStatusEnum } from '../../../../domain/value-objects/file-status';
import { AgentTypeEnum } from '../../../../domain/value-objects/agent-type';

@Injectable()
export class PrismaBuilderFileRepository implements IBuilderFileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(file: BuilderFile): Promise<BuilderFile> {
    const savedFile = await this.prisma.builderFile.upsert({
      where: {
        projectId_path: {
          projectId: file.projectId,
          path: file.path,
        },
      },
      update: BuilderFileMapper.toPrismaUpdate(file) as any,
      create: BuilderFileMapper.toPrismaCreate(file) as any,
    });

    return BuilderFileMapper.toDomain(savedFile);
  }

  async findById(id: string): Promise<BuilderFile | null> {
    const file = await this.prisma.builderFile.findUnique({
      where: { id },
    });

    if (!file) {
      return null;
    }

    return BuilderFileMapper.toDomain(file);
  }

  async update(file: BuilderFile): Promise<BuilderFile> {
    const updated = await this.prisma.builderFile.update({
      where: { id: file.id },
      data: BuilderFileMapper.toPrismaUpdate(file) as any,
    });

    return BuilderFileMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderFile.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderFile.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: { projectId },
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderFile.count({
      where: { projectId },
    });
  }

  async findByPath(projectId: string, path: string): Promise<BuilderFile | null> {
    const file = await this.prisma.builderFile.findUnique({
      where: {
        projectId_path: {
          projectId,
          path,
        },
      },
    });

    if (!file) {
      return null;
    }

    return BuilderFileMapper.toDomain(file);
  }

  async existsByPath(projectId: string, path: string): Promise<boolean> {
    const count = await this.prisma.builderFile.count({
      where: {
        projectId,
        path,
      },
    });
    return count > 0;
  }

  async findByStatus(
    projectId: string,
    status: FileStatusEnum | string,
  ): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: {
        projectId,
        status: status as any,
      },
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }

  async findByGeneratedBy(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: {
        projectId,
        generatedBy: agentType as any,
      },
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }

  async findByDirectory(
    projectId: string,
    directory: string,
  ): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: {
        projectId,
        path: { startsWith: directory },
      },
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }

  async findByExtension(
    projectId: string,
    extension: string,
  ): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: {
        projectId,
        extension: extension.startsWith('.') ? extension : `.${extension}`,
      },
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }

  async getFileTree(projectId: string): Promise<{
    path: string;
    name: string;
    extension: string;
    size: number;
    status: string;
    isGenerated: boolean;
  }[]> {
    const files = await this.prisma.builderFile.findMany({
      where: { projectId },
      select: {
        path: true,
        name: true,
        extension: true,
        size: true,
        status: true,
        isGenerated: true,
      },
      orderBy: { path: 'asc' },
    });

    return files;
  }

  async updateContent(
    projectId: string,
    path: string,
    content: string,
  ): Promise<BuilderFile> {
    const file = await this.findByPath(projectId, path);
    if (!file) {
      throw new Error('File not found');
    }

    file.content = content;
    return this.update(file);
  }

  async updateStatus(
    projectId: string,
    path: string,
    status: FileStatusEnum | string,
  ): Promise<BuilderFile> {
    const file = await this.findByPath(projectId, path);
    if (!file) {
      throw new Error('File not found');
    }

    file.status = status;
    return this.update(file);
  }

  async searchFiles(
    projectId: string,
    query: string,
    limit: number = 50,
  ): Promise<BuilderFile[]> {
    const files = await this.prisma.builderFile.findMany({
      where: {
        projectId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { path: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: limit,
      orderBy: { path: 'asc' },
    });

    return files.map((f) => BuilderFileMapper.toDomain(f));
  }
}

