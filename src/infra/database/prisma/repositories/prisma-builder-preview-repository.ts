/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { BuilderPreviewMapper } from '../../mappers/builder-preview.mapper';
import { IBuilderPreviewRepository } from 'src/application/repositories/builder-preview.repository.interface';
import { BuilderPreview } from 'src/domain/entities';

@Injectable()
export class PrismaBuilderPreviewRepository implements IBuilderPreviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(preview: BuilderPreview): Promise<BuilderPreview> {
    const savedPreview = await this.prisma.builderPreview.upsert({
      where: { projectId: preview.projectId },
      update: BuilderPreviewMapper.toPrismaUpdate(preview) as any,
      create: BuilderPreviewMapper.toPrismaCreate(preview) as any,
    });

    return BuilderPreviewMapper.toDomain(savedPreview as any);
  }

  async findById(id: string): Promise<BuilderPreview | null> {
    const preview = await this.prisma.builderPreview.findUnique({
      where: { id },
    });

    if (!preview) {
      return null;
    }

    return BuilderPreviewMapper.toDomain(preview as any);
  }

  async update(preview: BuilderPreview): Promise<BuilderPreview> {
    const updated = await this.prisma.builderPreview.update({
      where: { id: preview.id },
      data: BuilderPreviewMapper.toPrismaUpdate(preview) as any,
    });

    return BuilderPreviewMapper.toDomain(updated as any);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderPreview.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderPreview.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderPreview | null> {
    const preview = await this.prisma.builderPreview.findUnique({
      where: { projectId },
    });

    if (!preview) {
      return null;
    }

    return BuilderPreviewMapper.toDomain(preview as any);
  }

  async existsByProjectId(projectId: string): Promise<boolean> {
    const count = await this.prisma.builderPreview.count({
      where: { projectId },
    });
    return count > 0;
  }
}

