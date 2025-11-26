/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderContextRepository } from '../../../../application/repositories/builder-context.repository.interface';
import { BuilderContext } from '../../../../domain/entities/builder-context';
import { BuilderContextMapper } from '../../mappers/builder-context.mapper';

@Injectable()
export class PrismaBuilderContextRepository implements IBuilderContextRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(context: BuilderContext): Promise<BuilderContext> {
    const savedContext = await this.prisma.builderContext.upsert({
      where: { id: context.id },
      update: BuilderContextMapper.toPrismaUpdate(context),
      create: BuilderContextMapper.toPrismaCreate(context),
    });

    return BuilderContextMapper.toDomain(savedContext);
  }

  async findById(id: string): Promise<BuilderContext | null> {
    const context = await this.prisma.builderContext.findUnique({
      where: { id },
    });

    if (!context) {
      return null;
    }

    return BuilderContextMapper.toDomain(context);
  }

  async update(context: BuilderContext): Promise<BuilderContext> {
    const updated = await this.prisma.builderContext.update({
      where: { id: context.id },
      data: BuilderContextMapper.toPrismaUpdate(context) as any,
    });

    return BuilderContextMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderContext.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderContext.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderContext | null> {
    const context = await this.prisma.builderContext.findUnique({
      where: { projectId },
    });

    if (!context) {
      return null;
    }

    return BuilderContextMapper.toDomain(context);
  }

  async existsByProjectId(projectId: string): Promise<boolean> {
    const count = await this.prisma.builderContext.count({
      where: { projectId },
    });
    return count > 0;
  }

  async updateRequirements(
    projectId: string,
    requirements: string,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.requirements = requirements;
    return this.update(context);
  }

  async updateDesign(
    projectId: string,
    design: string,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.design = design;
    return this.update(context);
  }

  async updateTasks(
    projectId: string,
    tasks: string,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.tasks = tasks;
    return this.update(context);
  }

  async updateSummary(
    projectId: string,
    summary: string,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.summary = summary;
    return this.update(context);
  }

  async updateArchitecture(
    projectId: string,
    architecture: string,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.architecture = architecture;
    return this.update(context);
  }

  async addTokensUsed(
    projectId: string,
    tokens: number,
  ): Promise<BuilderContext> {
    const context = await this.findByProjectId(projectId);
    if (!context) {
      throw new Error('Context not found');
    }

    context.addTokensUsed(tokens);
    return this.update(context);
  }
}

