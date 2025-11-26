/* eslint-disable prettier/prettier */

import { BuilderAgentRun } from '../../domain/entities/builder-agent-run';
import { AgentTypeEnum } from '../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../domain/value-objects/agent-status';

export abstract class IBuilderAgentRunRepository {
  // CRUD básico
  abstract save(run: BuilderAgentRun): Promise<BuilderAgentRun>;
  abstract findById(id: string): Promise<BuilderAgentRun | null>;
  abstract update(run: BuilderAgentRun): Promise<BuilderAgentRun>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderAgentRun[]>;
  abstract countByProjectId(projectId: string): Promise<number>;

  // Busca por RunId
  abstract findByRunId(runId: string): Promise<BuilderAgentRun | null>;
  abstract existsByRunId(runId: string): Promise<boolean>;

  // Busca por Agent Type
  abstract findByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]>;

  // Busca por Status
  abstract findByStatus(
    projectId: string,
    status: AgentStatusEnum | string,
  ): Promise<BuilderAgentRun[]>;

  // Busca por Status e Agent Type
  abstract findByAgentTypeAndStatus(
    projectId: string,
    agentType: AgentTypeEnum | string,
    status: AgentStatusEnum | string,
  ): Promise<BuilderAgentRun[]>;

  // Busca runs ativos
  abstract findRunningByProjectId(projectId: string): Promise<BuilderAgentRun[]>;
  abstract findRunningByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]>;

  // Busca runs finalizados
  abstract findFinishedByProjectId(projectId: string): Promise<BuilderAgentRun[]>;
  abstract findFinishedByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderAgentRun[]>;

  // Busca runs com erro
  abstract findFailedByProjectId(projectId: string): Promise<BuilderAgentRun[]>;

  // Busca runs por parent
  abstract findByParentRunId(parentRunId: string): Promise<BuilderAgentRun[]>;
  abstract findChainByRunId(runId: string): Promise<BuilderAgentRun[]>;

  // Métricas e analytics
  abstract getTotalTokensUsed(projectId: string): Promise<number>;
  abstract getTotalCost(projectId: string): Promise<number>;
  abstract getTotalTokensUsedByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<number>;

  // Paginação
  abstract findWithPagination(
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
  }>;
}

