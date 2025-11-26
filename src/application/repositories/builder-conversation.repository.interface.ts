/* eslint-disable prettier/prettier */

import { BuilderConversation } from '../../domain/entities/builder-conversation';
import { MessageRoleEnum } from '../../domain/value-objects/message-role';
import { AgentTypeEnum } from '../../domain/value-objects/agent-type';

export abstract class IBuilderConversationRepository {
  // CRUD básico
  abstract save(conversation: BuilderConversation): Promise<BuilderConversation>;
  abstract findById(id: string): Promise<BuilderConversation | null>;
  abstract update(conversation: BuilderConversation): Promise<BuilderConversation>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderConversation[]>;
  abstract countByProjectId(projectId: string): Promise<number>;

  // Busca por Role
  abstract findByRole(
    projectId: string,
    role: MessageRoleEnum | string,
  ): Promise<BuilderConversation[]>;

  // Busca por Agent Type
  abstract findByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderConversation[]>;

  // Busca por Snapshot
  abstract findBySnapshotId(
    projectId: string,
    snapshotId: string,
  ): Promise<BuilderConversation[]>;

  // Busca por Parent (threads)
  abstract findByParentId(parentId: string): Promise<BuilderConversation[]>;
  abstract findThreadByParentId(parentId: string): Promise<BuilderConversation[]>;

  // Busca conversas do usuário
  abstract findUserMessages(projectId: string): Promise<BuilderConversation[]>;

  // Busca mensagens de agentes
  abstract findAgentMessages(projectId: string): Promise<BuilderConversation[]>;

  // Busca mensagens do sistema
  abstract findSystemMessages(projectId: string): Promise<BuilderConversation[]>;

  // Paginação
  abstract findWithPagination(
    projectId: string,
    page: number,
    limit: number,
    role?: MessageRoleEnum | string,
    agentType?: AgentTypeEnum | string,
  ): Promise<{
    conversations: BuilderConversation[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>;

  // Busca recentes
  abstract findRecentByProjectId(
    projectId: string,
    limit?: number,
  ): Promise<BuilderConversation[]>;
}

