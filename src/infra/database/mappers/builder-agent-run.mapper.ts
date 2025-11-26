/* eslint-disable prettier/prettier */

import { BuilderAgentRun } from '../../../domain/entities/builder-agent-run';
import { AgentType } from '../../../domain/value-objects/agent-type';
import { AgentStatus } from '../../../domain/value-objects/agent-status';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderAgentRun = {
  id: string;
  projectId: string;
  agentType: string;
  runId: string;
  input: any;
  output: any | null;
  prompt: string | null;
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  duration: number | null;
  tokensUsed: number;
  cost: number;
  error: string | null;
  triggeredBy: string | null;
  parentRunId: string | null;
};

export class BuilderAgentRunMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderAgentRun): BuilderAgentRun {
    return new BuilderAgentRun(
      {
        projectId: prismaData.projectId,
        agentType: new AgentType(prismaData.agentType),
        runId: prismaData.runId,
        input: prismaData.input as Record<string, any>,
        output: prismaData.output as Record<string, any> | undefined,
        prompt: prismaData.prompt || undefined,
        status: new AgentStatus(prismaData.status),
        tokensUsed: prismaData.tokensUsed,
        cost: prismaData.cost,
        duration: prismaData.duration || undefined,
        error: prismaData.error || undefined,
        triggeredBy: prismaData.triggeredBy || undefined,
        parentRunId: prismaData.parentRunId || undefined,
      },
      prismaData.id,
      prismaData.startedAt,
      prismaData.finishedAt || undefined
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderAgentRun): {
    id: string;
    projectId: string;
    agentType: string;
    runId: string;
    input: any;
    output: any | null;
    prompt: string | null;
    status: string;
    startedAt: Date;
    finishedAt: Date | null;
    duration: number | null;
    tokensUsed: number;
    cost: number;
    error: string | null;
    triggeredBy: string | null;
    parentRunId: string | null;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      agentType: domainEntity.agentType,
      runId: domainEntity.runId,
      input: domainEntity.input,
      output: domainEntity.output || null,
      prompt: domainEntity.prompt || null,
      status: domainEntity.status,
      startedAt: domainEntity.startedAt,
      finishedAt: domainEntity.finishedAt || null,
      duration: domainEntity.duration || null,
      tokensUsed: domainEntity.tokensUsed,
      cost: domainEntity.cost,
      error: domainEntity.error || null,
      triggeredBy: domainEntity.triggeredBy || null,
      parentRunId: domainEntity.parentRunId || null,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamps)
   */
  static toPrismaCreate(domainEntity: BuilderAgentRun): {
    projectId: string;
    agentType: string;
    runId: string;
    input: any;
    output: any | null;
    prompt: string | null;
    status: string;
    startedAt: Date;
    finishedAt: Date | null;
    duration: number | null;
    tokensUsed: number;
    cost: number;
    error: string | null;
    triggeredBy: string | null;
    parentRunId: string | null;
  } {
    return {
      projectId: domainEntity.projectId,
      agentType: domainEntity.agentType,
      runId: domainEntity.runId,
      input: domainEntity.input,
      output: domainEntity.output || null,
      prompt: domainEntity.prompt || null,
      status: domainEntity.status,
      startedAt: domainEntity.startedAt,
      finishedAt: domainEntity.finishedAt || null,
      duration: domainEntity.duration || null,
      tokensUsed: domainEntity.tokensUsed,
      cost: domainEntity.cost,
      error: domainEntity.error || null,
      triggeredBy: domainEntity.triggeredBy || null,
      parentRunId: domainEntity.parentRunId || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderAgentRun): {
    output?: any | null;
    prompt?: string | null;
    status?: string;
    finishedAt?: Date | null;
    duration?: number | null;
    tokensUsed?: number;
    cost?: number;
    error?: string | null;
  } {
    return {
      output: domainEntity.output || null,
      prompt: domainEntity.prompt || null,
      status: domainEntity.status,
      finishedAt: domainEntity.finishedAt || null,
      duration: domainEntity.duration || null,
      tokensUsed: domainEntity.tokensUsed,
      cost: domainEntity.cost,
      error: domainEntity.error || null,
    };
  }
}

