/* eslint-disable prettier/prettier */

import { BuilderLog } from '../../../domain/entities/builder-log';
import { LogLevel } from '../../../domain/value-objects/log-level';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderLog = {
  id: string;
  projectId: string;
  level: string;
  message: string;
  metadata: any | null;
  source: string;
  agentRunId: string | null;
  createdAt: Date;
};

export class BuilderLogMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderLog): BuilderLog {
    return new BuilderLog(
      {
        projectId: prismaData.projectId,
        level: new LogLevel(prismaData.level),
        message: prismaData.message,
        source: prismaData.source,
        metadata: prismaData.metadata as Record<string, any> | undefined,
        agentRunId: prismaData.agentRunId || undefined,
      },
      prismaData.id,
      prismaData.createdAt
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderLog): {
    id: string;
    projectId: string;
    level: string;
    message: string;
    metadata: any | null;
    source: string;
    agentRunId: string | null;
    createdAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      level: domainEntity.level,
      message: domainEntity.message,
      metadata: domainEntity.metadata || null,
      source: domainEntity.source,
      agentRunId: domainEntity.agentRunId || null,
      createdAt: domainEntity.createdAt,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamp)
   */
  static toPrismaCreate(domainEntity: BuilderLog): {
    projectId: string;
    level: string;
    message: string;
    metadata: any | null;
    source: string;
    agentRunId: string | null;
  } {
    return {
      projectId: domainEntity.projectId,
      level: domainEntity.level,
      message: domainEntity.message,
      metadata: domainEntity.metadata || null,
      source: domainEntity.source,
      agentRunId: domainEntity.agentRunId || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   * Nota: Logs geralmente são imutáveis, mas pode haver casos de atualização
   */
  static toPrismaUpdate(domainEntity: BuilderLog): {
    message?: string;
    metadata?: any | null;
    agentRunId?: string | null;
  } {
    return {
      message: domainEntity.message,
      metadata: domainEntity.metadata || null,
      agentRunId: domainEntity.agentRunId || null,
    };
  }
}

