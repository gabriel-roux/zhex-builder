/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderAgentRunRepository } from '../../../../application/repositories/builder-agent-run.repository.interface';
import { BuilderAgentRun } from '../../../../domain/entities/builder-agent-run';
import { BuilderAgentRunMapper } from '../../mappers/builder-agent-run.mapper';
import { AgentTypeEnum } from '../../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../../domain/value-objects/agent-status';

@Injectable()
export class PrismaBuilderAgentRunRepository implements IBuilderAgentRunRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(run: BuilderAgentRun): Promise<BuilderAgentRun> {
    const savedRun = await this.prisma.builderAgentRun.upsert({
      where: { id: run.id },
      update: BuilderAgentRunMapper.toPrismaUpdate(run) as any,
      create: BuilderAgentRunMapper.toPrismaCreate(run) as any,
    });

    return BuilderAgentRunMapper.toDomain(savedRun);
  }

  async findById(id: string): Promise<BuilderAgentRun | null> {
    const run = await this.prisma.builderAgentRun.findUnique({
      where: { id },
    });

    if (!run) {
      return null;
    }

    return BuilderAgentRunMapper.toDomain(run);
  }

  async update(run: BuilderAgentRun): Promise<BuilderAgentRun> {
    const updated = await this.prisma.builderAgentRun.update({
      where: { id: run.id },
      data: BuilderAgentRunMapper.toPrismaUpdate(run) as any,
    });

    return BuilderAgentRunMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderAgentRun.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderAgentRun.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: { projectId },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderAgentRun.count({
      where: { projectId },
    });
  }

  async findByRunId(runId: string): Promise<BuilderAgentRun | null> {
    const run = await this.prisma.builderAgentRun.findFirst({
      where: { runId },
    });

    if (!run) {
      return null;
    }

    return BuilderAgentRunMapper.toDomain(run);
  }

  async existsByRunId(runId: string): Promise<boolean> {
    const count = await this.prisma.builderAgentRun.count({
      where: { runId },
    });
    return count > 0;
  }

  async findByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        agentType: agentType as any,
      },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findByStatus(
    projectId: string,
    status: AgentStatusEnum | string,
  ): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        status: status as any,
      },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findByAgentTypeAndStatus(
    projectId: string,
    agentType: AgentTypeEnum | string,
    status: AgentStatusEnum | string,
  ): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        agentType: agentType as any,
        status: status as any,
      },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findRunningByProjectId(projectId: string): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        status: AgentStatusEnum.RUNNING,
      },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findRunningByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        agentType: agentType as any,
        status: AgentStatusEnum.RUNNING,
      },
      orderBy: { startedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findFinishedByProjectId(projectId: string): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        status: {
          in: [AgentStatusEnum.COMPLETED, AgentStatusEnum.FAILED, AgentStatusEnum.CANCELLED],
        },
      },
      orderBy: { finishedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findFinishedByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        agentType: agentType as any,
        status: {
          in: [AgentStatusEnum.COMPLETED, AgentStatusEnum.FAILED, AgentStatusEnum.CANCELLED],
        },
      },
      orderBy: { finishedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findFailedByProjectId(projectId: string): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: {
        projectId,
        status: AgentStatusEnum.FAILED,
      },
      orderBy: { finishedAt: 'desc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findByParentRunId(parentRunId: string): Promise<BuilderAgentRun[]> {
    const runs = await this.prisma.builderAgentRun.findMany({
      where: { parentRunId },
      orderBy: { startedAt: 'asc' },
    });

    return runs.map((r) => BuilderAgentRunMapper.toDomain(r));
  }

  async findChainByRunId(runId: string): Promise<BuilderAgentRun[]> {
    const run = await this.findByRunId(runId);
    if (!run) {
      return [];
    }

    const chain: BuilderAgentRun[] = [run];
    let currentRun = run;

    // Buscar pais
    while (currentRun.parentRunId) {
      const parent = await this.findById(currentRun.parentRunId);
      if (!parent) break;
      chain.unshift(parent);
      currentRun = parent;
    }

    // Buscar filhos
    const children = await this.findByParentRunId(run.id);
    chain.push(...children);

    return chain;
  }

  async getTotalTokensUsed(projectId: string): Promise<number> {
    const result = await this.prisma.builderAgentRun.aggregate({
      where: { projectId },
      _sum: { tokensUsed: true },
    });

    return result._sum.tokensUsed || 0;
  }

  async getTotalCost(projectId: string): Promise<number> {
    const result = await this.prisma.builderAgentRun.aggregate({
      where: { projectId },
      _sum: { cost: true },
    });

    return result._sum.cost || 0;
  }

  async getTotalTokensUsedByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<number> {
    const result = await this.prisma.builderAgentRun.aggregate({
      where: {
        projectId,
        agentType: agentType as any,
      },
      _sum: { tokensUsed: true },
    });

    return result._sum.tokensUsed || 0;
  }

  async findWithPagination(
    projectId: string,
    page: number,
    limit: number,
    agentType?: AgentTypeEnum | string,
    status?: AgentStatusEnum | string,
  ): Promise<{
    runs: BuilderAgentRun[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const where: any = { projectId };

    if (agentType) {
      where.agentType = agentType as any;
    }

    if (status) {
      where.status = status as any;
    }

    const [runs, total] = await Promise.all([
      this.prisma.builderAgentRun.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.builderAgentRun.count({ where }),
    ]);

    return {
      runs: runs.map((r) => BuilderAgentRunMapper.toDomain(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

