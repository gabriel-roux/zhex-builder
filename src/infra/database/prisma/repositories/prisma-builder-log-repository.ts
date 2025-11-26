/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderLogRepository } from '../../../../application/repositories/builder-log.repository.interface';
import { BuilderLog } from '../../../../domain/entities/builder-log';
import { BuilderLogMapper } from '../../mappers/builder-log.mapper';
import { LogLevelEnum } from '../../../../domain/value-objects/log-level';

@Injectable()
export class PrismaBuilderLogRepository implements IBuilderLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(log: BuilderLog): Promise<BuilderLog> {
    const savedLog = await this.prisma.builderLog.create({
      data: BuilderLogMapper.toPrismaCreate(log) as any,
    });

    return BuilderLogMapper.toDomain(savedLog);
  }

  async findById(id: string): Promise<BuilderLog | null> {
    const log = await this.prisma.builderLog.findUnique({
      where: { id },
    });

    if (!log) {
      return null;
    }

    return BuilderLogMapper.toDomain(log);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderLog.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderLog.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderLog.count({
      where: { projectId },
    });
  }

  async findByLevel(
    projectId: string,
    level: LogLevelEnum | string,
  ): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        projectId,
        level: level as any,
      },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findBySource(
    projectId: string,
    source: string,
  ): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        projectId,
        source,
      },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findByAgentRunId(agentRunId: string): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: { agentRunId },
      orderBy: { createdAt: 'asc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findErrorsByProjectId(projectId: string): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        projectId,
        level: {
          in: [LogLevelEnum.ERROR, LogLevelEnum.CRITICAL],
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findErrorsByAgentRunId(agentRunId: string): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        agentRunId,
        level: {
          in: [LogLevelEnum.ERROR, LogLevelEnum.CRITICAL],
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findRecentByProjectId(
    projectId: string,
    limit: number = 50,
  ): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: { projectId },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findRecentByLevel(
    projectId: string,
    level: LogLevelEnum | string,
    limit: number = 50,
  ): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        projectId,
        level: level as any,
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async findWithPagination(
    projectId: string,
    page: number,
    limit: number,
    level?: LogLevelEnum | string,
    source?: string,
    agentRunId?: string,
  ): Promise<{
    logs: BuilderLog[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const where: any = { projectId };

    if (level) {
      where.level = level as any;
    }

    if (source) {
      where.source = source;
    }

    if (agentRunId) {
      where.agentRunId = agentRunId;
    }

    const [logs, total] = await Promise.all([
      this.prisma.builderLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.builderLog.count({ where }),
    ]);

    return {
      logs: logs.map((l) => BuilderLogMapper.toDomain(l)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findByDateRange(
    projectId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<BuilderLog[]> {
    const logs = await this.prisma.builderLog.findMany({
      where: {
        projectId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return logs.map((l) => BuilderLogMapper.toDomain(l));
  }

  async countByLevel(
    projectId: string,
    level: LogLevelEnum | string,
  ): Promise<number> {
    return this.prisma.builderLog.count({
      where: {
        projectId,
        level: level as any,
      },
    });
  }

  async countBySource(projectId: string, source: string): Promise<number> {
    return this.prisma.builderLog.count({
      where: {
        projectId,
        source,
      },
    });
  }

  async deleteOldLogs(
    projectId: string,
    olderThanDays: number,
  ): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.prisma.builderLog.deleteMany({
      where: {
        projectId,
        createdAt: {
          lt: cutoffDate,
        },
      },
    });

    return result.count;
  }
}

