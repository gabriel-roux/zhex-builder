/* eslint-disable prettier/prettier */

import { BuilderConversation } from '../../../domain/entities/builder-conversation';
import { MessageRole } from '../../../domain/value-objects/message-role';
import { AgentType } from '../../../domain/value-objects/agent-type';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderConversation = {
  id: string;
  projectId: string;
  role: string;
  agentType: string | null;
  content: string;
  metadata: any | null;
  snapshotId: string | null;
  parentId: string | null;
  createdAt: Date;
};

export class BuilderConversationMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderConversation): BuilderConversation {
    return new BuilderConversation(
      {
        projectId: prismaData.projectId,
        role: new MessageRole(prismaData.role),
        agentType: prismaData.agentType 
          ? new AgentType(prismaData.agentType) 
          : undefined,
        content: prismaData.content,
        metadata: prismaData.metadata as Record<string, any> | undefined,
        snapshotId: prismaData.snapshotId || undefined,
        parentId: prismaData.parentId || undefined,
      },
      prismaData.id,
      prismaData.createdAt
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderConversation): {
    id: string;
    projectId: string;
    role: string;
    agentType: string | null;
    content: string;
    metadata: any | null;
    snapshotId: string | null;
    parentId: string | null;
    createdAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      role: domainEntity.role,
      agentType: domainEntity.agentType || null,
      content: domainEntity.content,
      metadata: domainEntity.metadata || null,
      snapshotId: domainEntity.snapshotId || null,
      parentId: domainEntity.parentId || null,
      createdAt: domainEntity.createdAt,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamp)
   */
  static toPrismaCreate(domainEntity: BuilderConversation): {
    projectId: string;
    role: string;
    agentType: string | null;
    content: string;
    metadata: any | null;
    snapshotId: string | null;
    parentId: string | null;
  } {
    return {
      projectId: domainEntity.projectId,
      role: domainEntity.role,
      agentType: domainEntity.agentType || null,
      content: domainEntity.content,
      metadata: domainEntity.metadata || null,
      snapshotId: domainEntity.snapshotId || null,
      parentId: domainEntity.parentId || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderConversation): {
    content?: string;
    metadata?: any | null;
    snapshotId?: string | null;
    parentId?: string | null;
  } {
    return {
      content: domainEntity.content,
      metadata: domainEntity.metadata || null,
      snapshotId: domainEntity.snapshotId || null,
      parentId: domainEntity.parentId || null,
    };
  }
}

