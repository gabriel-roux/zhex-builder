/* eslint-disable prettier/prettier */

import { BuilderLog } from '../../domain/entities/builder-log';
import { LogLevelEnum } from '../../domain/value-objects/log-level';

export abstract class IBuilderLogRepository {
  // CRUD básico
  abstract save(log: BuilderLog): Promise<BuilderLog>;
  abstract findById(id: string): Promise<BuilderLog | null>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderLog[]>;
  abstract countByProjectId(projectId: string): Promise<number>;

  // Busca por Level
  abstract findByLevel(
    projectId: string,
    level: LogLevelEnum | string,
  ): Promise<BuilderLog[]>;

  // Busca por Source
  abstract findBySource(
    projectId: string,
    source: string,
  ): Promise<BuilderLog[]>;

  // Busca por Agent Run
  abstract findByAgentRunId(agentRunId: string): Promise<BuilderLog[]>;

  // Busca logs de erro
  abstract findErrorsByProjectId(projectId: string): Promise<BuilderLog[]>;
  abstract findErrorsByAgentRunId(agentRunId: string): Promise<BuilderLog[]>;

  // Busca logs recentes
  abstract findRecentByProjectId(
    projectId: string,
    limit?: number,
  ): Promise<BuilderLog[]>;

  abstract findRecentByLevel(
    projectId: string,
    level: LogLevelEnum | string,
    limit?: number,
  ): Promise<BuilderLog[]>;

  // Paginação
  abstract findWithPagination(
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
  }>;

  // Busca por período
  abstract findByDateRange(
    projectId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<BuilderLog[]>;

  // Métricas
  abstract countByLevel(
    projectId: string,
    level: LogLevelEnum | string,
  ): Promise<number>;

  abstract countBySource(projectId: string, source: string): Promise<number>;

  // Limpeza
  abstract deleteOldLogs(
    projectId: string,
    olderThanDays: number,
  ): Promise<number>;
}

