/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderProjectRepository } from '../../../../application/repositories/builder-project.repository.interface';
import { BuilderProject } from '../../../../domain/entities/builder-project';
import { BuilderProjectMapper } from '../../mappers/builder-project.mapper';
import { ProjectStatusEnum } from '../../../../domain/value-objects/project-status';
import { StackTypeEnum } from '../../../../domain/value-objects/stack-type';

@Injectable()
export class PrismaBuilderProjectRepository implements IBuilderProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(project: BuilderProject): Promise<BuilderProject> {
    const updateData = BuilderProjectMapper.toPrismaUpdate(project);
    const createData = BuilderProjectMapper.toPrismaCreate(project);

    const savedProject = await this.prisma.builderProject.upsert({
      where: { id: project.id },
      update: updateData as any,
      create: createData as any,
    });

    return BuilderProjectMapper.toDomain(savedProject);
  }

  async findById(id: string): Promise<BuilderProject | null> {
    const project = await this.prisma.builderProject.findUnique({
      where: { id },
    });

    if (!project) {
      return null;
    }

    return BuilderProjectMapper.toDomain(project);
  }

  async update(project: BuilderProject): Promise<BuilderProject> {
    const updateData = BuilderProjectMapper.toPrismaUpdate(project);
    const updated = await this.prisma.builderProject.update({
      where: { id: project.id },
      data: updateData as any,
    });

    return BuilderProjectMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderProject.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderProject.count({
      where: { id },
    });
    return count > 0;
  }

  async findByCompanyId(companyId: string): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findActiveByCompanyId(companyId: string): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: {
        companyId,
        archivedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findArchivedByCompanyId(companyId: string): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: {
        companyId,
        archivedAt: { not: null },
      },
      orderBy: { archivedAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async countByCompanyId(companyId: string): Promise<number> {
    return this.prisma.builderProject.count({
      where: { companyId },
    });
  }

  async findByStatus(status: ProjectStatusEnum | string): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: { status: status as any },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findByStatusAndCompanyId(
    companyId: string,
    status: ProjectStatusEnum | string,
  ): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: {
        companyId,
        status: status as any,
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findByStackType(stackType: StackTypeEnum | string): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: { stackType: stackType as any },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findByStackTypeAndCompanyId(
    companyId: string,
    stackType: StackTypeEnum | string,
  ): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: {
        companyId,
        stackType: stackType as any,
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async findWithPagination(
    companyId: string,
    page: number,
    limit: number,
    status?: ProjectStatusEnum | string,
    stackType?: StackTypeEnum | string,
    search?: string,
  ): Promise<{
    projects: BuilderProject[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const where: any = { companyId };

    if (status) {
      where.status = status as any;
    }

    if (stackType) {
      where.stackType = stackType as any;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [projects, total] = await Promise.all([
      this.prisma.builderProject.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.builderProject.count({ where }),
    ]);

    return {
      projects: projects.map((p) => BuilderProjectMapper.toDomain(p)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async searchProjects(
    companyId: string,
    query: string,
    limit: number = 10,
  ): Promise<BuilderProject[]> {
    const projects = await this.prisma.builderProject.findMany({
      where: {
        companyId,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => BuilderProjectMapper.toDomain(p));
  }

  async archive(id: string): Promise<void> {
    await this.prisma.builderProject.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  async unarchive(id: string): Promise<void> {
    await this.prisma.builderProject.update({
      where: { id },
      data: { archivedAt: null },
    });
  }
}

