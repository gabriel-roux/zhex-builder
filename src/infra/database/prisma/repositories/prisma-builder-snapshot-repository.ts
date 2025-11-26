/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderSnapshotRepository } from '../../../../application/repositories/builder-snapshot.repository.interface';
import { BuilderSnapshot } from '../../../../domain/entities/builder-snapshot';
import { BuilderSnapshotMapper } from '../../mappers/builder-snapshot.mapper';

@Injectable()
export class PrismaBuilderSnapshotRepository implements IBuilderSnapshotRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(snapshot: BuilderSnapshot): Promise<BuilderSnapshot> {
    const savedSnapshot = await this.prisma.builderSnapshot.upsert({
      where: { id: snapshot.id },
      update: BuilderSnapshotMapper.toPrismaUpdate(snapshot) as any,
      create: BuilderSnapshotMapper.toPrismaCreate(snapshot) as any,
    });

    return BuilderSnapshotMapper.toDomain(savedSnapshot);
  }

  async findById(id: string): Promise<BuilderSnapshot | null> {
    const snapshot = await this.prisma.builderSnapshot.findUnique({
      where: { id },
    });

    if (!snapshot) {
      return null;
    }

    return BuilderSnapshotMapper.toDomain(snapshot);
  }

  async update(snapshot: BuilderSnapshot): Promise<BuilderSnapshot> {
    const updated = await this.prisma.builderSnapshot.update({
      where: { id: snapshot.id },
      data: BuilderSnapshotMapper.toPrismaUpdate(snapshot) as any,
    });

    return BuilderSnapshotMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderSnapshot.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderSnapshot.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderSnapshot[]> {
    const snapshots = await this.prisma.builderSnapshot.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => BuilderSnapshotMapper.toDomain(s));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderSnapshot.count({
      where: { projectId },
    });
  }

  async findByVersion(
    projectId: string,
    version: string,
  ): Promise<BuilderSnapshot | null> {
    const snapshot = await this.prisma.builderSnapshot.findFirst({
      where: {
        projectId,
        version,
      },
    });

    if (!snapshot) {
      return null;
    }

    return BuilderSnapshotMapper.toDomain(snapshot);
  }

  async findActiveByProjectId(projectId: string): Promise<BuilderSnapshot[]> {
    const snapshots = await this.prisma.builderSnapshot.findMany({
      where: {
        projectId,
        isActive: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => BuilderSnapshotMapper.toDomain(s));
  }

  async findActiveSnapshot(projectId: string): Promise<BuilderSnapshot | null> {
    const snapshot = await this.prisma.builderSnapshot.findFirst({
      where: {
        projectId,
        isActive: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!snapshot) {
      return null;
    }

    return BuilderSnapshotMapper.toDomain(snapshot);
  }

  async findInactiveByProjectId(projectId: string): Promise<BuilderSnapshot[]> {
    const snapshots = await this.prisma.builderSnapshot.findMany({
      where: {
        projectId,
        isActive: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => BuilderSnapshotMapper.toDomain(s));
  }

  async findByCreatedBy(
    projectId: string,
    createdBy: string,
  ): Promise<BuilderSnapshot[]> {
    const snapshots = await this.prisma.builderSnapshot.findMany({
      where: {
        projectId,
        createdBy,
      },
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => BuilderSnapshotMapper.toDomain(s));
  }

  async findLatestByProjectId(projectId: string): Promise<BuilderSnapshot | null> {
    const snapshot = await this.prisma.builderSnapshot.findFirst({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    if (!snapshot) {
      return null;
    }

    return BuilderSnapshotMapper.toDomain(snapshot);
  }

  async findLatestByVersion(projectId: string): Promise<BuilderSnapshot | null> {
    const snapshot = await this.prisma.builderSnapshot.findFirst({
      where: { projectId },
      orderBy: [
        { version: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    if (!snapshot) {
      return null;
    }

    return BuilderSnapshotMapper.toDomain(snapshot);
  }

  async activate(id: string): Promise<void> {
    await this.prisma.builderSnapshot.update({
      where: { id },
      data: { isActive: true },
    });
  }

  async deactivate(id: string): Promise<void> {
    await this.prisma.builderSnapshot.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async deactivateAllByProjectId(projectId: string): Promise<void> {
    await this.prisma.builderSnapshot.updateMany({
      where: { projectId },
      data: { isActive: false },
    });
  }

  async findWithPagination(
    projectId: string,
    page: number,
    limit: number,
    isActive?: boolean,
  ): Promise<{
    snapshots: BuilderSnapshot[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const where: any = { projectId };

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const [snapshots, total] = await Promise.all([
      this.prisma.builderSnapshot.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.builderSnapshot.count({ where }),
    ]);

    return {
      snapshots: snapshots.map((s) => BuilderSnapshotMapper.toDomain(s)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async searchSnapshots(
    projectId: string,
    query: string,
    limit: number = 10,
  ): Promise<BuilderSnapshot[]> {
    const snapshots = await this.prisma.builderSnapshot.findMany({
      where: {
        projectId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
          { version: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => BuilderSnapshotMapper.toDomain(s));
  }
}

