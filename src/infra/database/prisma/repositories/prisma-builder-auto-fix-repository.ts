/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderAutoFixRepository } from 'src/application/repositories/builder-auto-fix.repository.interface';
import { BuilderAutoFix } from 'src/domain/entities';
import { BuilderAutoFixMapper } from '../../mappers/builder-auto-fix.mapper';
import { AutoFixTypeEnum } from 'src/domain/value-objects';

@Injectable()
export class PrismaBuilderAutoFixRepository implements IBuilderAutoFixRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(autoFix: BuilderAutoFix): Promise<BuilderAutoFix> {
    const savedAutoFix = await this.prisma.builderAutoFix.upsert({
      where: { id: autoFix.id },
      update: BuilderAutoFixMapper.toPrismaUpdate(autoFix) as any,
      create: BuilderAutoFixMapper.toPrismaCreate(autoFix) as any,
    });

    return BuilderAutoFixMapper.toDomain(savedAutoFix as any);
  }

  async findById(id: string): Promise<BuilderAutoFix | null> {
    const autoFix = await this.prisma.builderAutoFix.findUnique({
      where: { id },
    });

    if (!autoFix) {
      return null;
    }

    return BuilderAutoFixMapper.toDomain(autoFix as any);
  }

  async update(autoFix: BuilderAutoFix): Promise<BuilderAutoFix> {
    const updated = await this.prisma.builderAutoFix.update({
      where: { id: autoFix.id },
      data: BuilderAutoFixMapper.toPrismaUpdate(autoFix) as any,
    });

    return BuilderAutoFixMapper.toDomain(updated as any);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderAutoFix.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderAutoFix.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderAutoFix[]> {
    const autoFixes = await this.prisma.builderAutoFix.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    return autoFixes.map((af) => BuilderAutoFixMapper.toDomain(af as any));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderAutoFix.count({
      where: { projectId },
    });
  }

  async findUnappliedByProjectId(projectId: string): Promise<BuilderAutoFix[]> {
    const autoFixes = await this.prisma.builderAutoFix.findMany({
      where: {
        projectId,
        applied: false, // TODO: Change to applyStatus: 'PENDING' after Prisma regeneration
      },
      orderBy: { createdAt: 'desc' },
    });

    return autoFixes.map((af) => BuilderAutoFixMapper.toDomain(af as any));
  }

  async findByErrorId(errorId: string): Promise<BuilderAutoFix[]> {
    const autoFixes = await this.prisma.builderAutoFix.findMany({
      where: { errorId },
      orderBy: { createdAt: 'desc' },
    });

    return autoFixes.map((af) => BuilderAutoFixMapper.toDomain(af as any));
  }

  async findByFilePath(projectId: string, filePath: string): Promise<BuilderAutoFix[]> {
    const autoFixes = await this.prisma.builderAutoFix.findMany({
      where: {
        projectId,
        filePath,
      },
      orderBy: { createdAt: 'desc' },
    });

    return autoFixes.map((af) => BuilderAutoFixMapper.toDomain(af as any));
  }

  async findByType(projectId: string, type: AutoFixTypeEnum | string): Promise<BuilderAutoFix[]> {
    const typeStr = typeof type === 'string' ? type : type;
    const autoFixes = await this.prisma.builderAutoFix.findMany({
      where: {
        projectId,
        fixType: typeStr as any,
      },
      orderBy: { createdAt: 'desc' },
    });

    return autoFixes.map((af) => BuilderAutoFixMapper.toDomain(af as any));
  }
}

