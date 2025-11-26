/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { BuilderError } from 'src/domain/entities';
import { IBuilderErrorRepository } from 'src/application/repositories/builder-error.repository.interface';
import { BuilderErrorMapper } from '../../mappers/builder-error.mapper';
import { ErrorTypeEnum } from 'src/domain/value-objects';

@Injectable()
export class PrismaBuilderErrorRepository implements IBuilderErrorRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(error: BuilderError): Promise<BuilderError> {
    const savedError = await this.prisma.builderError.upsert({
      where: { id: error.id },
      update: BuilderErrorMapper.toPrismaUpdate(error) as any,
      create: BuilderErrorMapper.toPrismaCreate(error) as any,
    });

    return BuilderErrorMapper.toDomain(savedError);
  }

  async findById(id: string): Promise<BuilderError | null> {
    const error = await this.prisma.builderError.findUnique({
      where: { id },
    });

    if (!error) {
      return null;
    }

    return BuilderErrorMapper.toDomain(error);
  }

  async update(error: BuilderError): Promise<BuilderError> {
    const updated = await this.prisma.builderError.update({
      where: { id: error.id },
      data: BuilderErrorMapper.toPrismaUpdate(error) as any,
    });

    return BuilderErrorMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderError.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderError.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderError[]> {
    const errors = await this.prisma.builderError.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    return errors.map((e) => BuilderErrorMapper.toDomain(e));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderError.count({
      where: { projectId },
    });
  }

  async findUnsolvedByProjectId(projectId: string): Promise<BuilderError[]> {
    const errors = await this.prisma.builderError.findMany({
      where: {
        projectId,
        solved: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    return errors.map((e) => BuilderErrorMapper.toDomain(e));
  }

  async findByType(projectId: string, type: ErrorTypeEnum | string): Promise<BuilderError[]> {
    const typeStr = typeof type === 'string' ? type : type;
    const errors = await this.prisma.builderError.findMany({
      where: {
        projectId,
        type: typeStr as any,
      },
      orderBy: { createdAt: 'desc' },
    });

    return errors.map((e) => BuilderErrorMapper.toDomain(e));
  }

  async findByFilePath(projectId: string, filePath: string): Promise<BuilderError[]> {
    const errors = await this.prisma.builderError.findMany({
      where: {
        projectId,
        filePath,
      },
      orderBy: { createdAt: 'desc' },
    });

    return errors.map((e) => BuilderErrorMapper.toDomain(e));
  }

  async findByAgentRunId(agentRunId: string): Promise<BuilderError[]> {
    const errors = await this.prisma.builderError.findMany({
      where: { agentRunId },
      orderBy: { createdAt: 'desc' },
    });

    return errors.map((e) => BuilderErrorMapper.toDomain(e));
  }
}

