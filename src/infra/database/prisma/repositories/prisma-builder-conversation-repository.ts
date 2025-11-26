/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IBuilderConversationRepository } from '../../../../application/repositories/builder-conversation.repository.interface';
import { BuilderConversation } from '../../../../domain/entities/builder-conversation';
import { BuilderConversationMapper } from '../../mappers/builder-conversation.mapper';
import { MessageRoleEnum } from '../../../../domain/value-objects/message-role';
import { AgentTypeEnum } from '../../../../domain/value-objects/agent-type';

@Injectable()
export class PrismaBuilderConversationRepository implements IBuilderConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(conversation: BuilderConversation): Promise<BuilderConversation> {
    const savedConversation = await this.prisma.builderConversation.create({
      data: BuilderConversationMapper.toPrismaCreate(conversation) as any,
    });

    return BuilderConversationMapper.toDomain(savedConversation);
  }

  async findById(id: string): Promise<BuilderConversation | null> {
    const conversation = await this.prisma.builderConversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      return null;
    }

    return BuilderConversationMapper.toDomain(conversation);
  }

  async update(conversation: BuilderConversation): Promise<BuilderConversation> {
    const updated = await this.prisma.builderConversation.update({
      where: { id: conversation.id },
      data: BuilderConversationMapper.toPrismaUpdate(conversation) as any,
    });

    return BuilderConversationMapper.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.builderConversation.delete({
      where: { id },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.builderConversation.count({
      where: { id },
    });
    return count > 0;
  }

  async findByProjectId(projectId: string): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }

  async countByProjectId(projectId: string): Promise<number> {
    return this.prisma.builderConversation.count({
      where: { projectId },
    });
  }

  async findByRole(
    projectId: string,
    role: MessageRoleEnum | string,
  ): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: {
        projectId,
        role: role as any,
      },
      orderBy: { createdAt: 'asc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }

  async findByAgentType(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: {
        projectId,
        agentType: agentType as any,
      },
      orderBy: { createdAt: 'asc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }

  async findBySnapshotId(
    projectId: string,
    snapshotId: string,
  ): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: {
        projectId,
        snapshotId,
      },
      orderBy: { createdAt: 'asc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }

  async findByParentId(parentId: string): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: { parentId },
      orderBy: { createdAt: 'asc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }

  async findThreadByParentId(parentId: string): Promise<BuilderConversation[]> {
    const thread: BuilderConversation[] = [];
    let currentId: string | undefined = parentId;

    // Buscar mensagem pai
    const parent = await this.findById(parentId);
    if (parent) {
      thread.push(parent);
    }

    // Buscar todas as respostas recursivamente
    while (currentId) {
      const replies = await this.findByParentId(currentId);
      if (replies.length === 0) break;
      thread.push(...replies);
      currentId = replies[replies.length - 1]?.id;
    }

    return thread;
  }

  async findUserMessages(projectId: string): Promise<BuilderConversation[]> {
    return this.findByRole(projectId, MessageRoleEnum.USER);
  }

  async findAgentMessages(projectId: string): Promise<BuilderConversation[]> {
    return this.findByRole(projectId, MessageRoleEnum.AGENT);
  }

  async findSystemMessages(projectId: string): Promise<BuilderConversation[]> {
    return this.findByRole(projectId, MessageRoleEnum.SYSTEM);
  }

  async findWithPagination(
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
  }> {
    const where: any = { projectId };

    if (role) {
      where.role = role as any;
    }

    if (agentType) {
      where.agentType = agentType as any;
    }

    const [conversations, total] = await Promise.all([
      this.prisma.builderConversation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.builderConversation.count({ where }),
    ]);

    return {
      conversations: conversations.map((c) => BuilderConversationMapper.toDomain(c)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findRecentByProjectId(
    projectId: string,
    limit: number = 20,
  ): Promise<BuilderConversation[]> {
    const conversations = await this.prisma.builderConversation.findMany({
      where: { projectId },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return conversations.map((c) => BuilderConversationMapper.toDomain(c));
  }
}

