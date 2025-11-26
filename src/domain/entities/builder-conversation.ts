/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { MessageRole, MessageRoleEnum } from "../value-objects/message-role";
import { AgentType, AgentTypeEnum } from "../value-objects/agent-type";

interface BuilderConversationProps {
  projectId: string;
  role: MessageRole;
  agentType?: AgentType;
  content: string;
  metadata?: Record<string, any>;
  snapshotId?: string;
  parentId?: string;
}

export class BuilderConversation {
  private _id: string;
  private props: BuilderConversationProps;
  private _createdAt: Date;

  constructor(props: BuilderConversationProps, id?: string, createdAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    
    this.props = {
      ...props,
    };

    this.validate();
  }

  private validate(): void {
    if (!this.props.content || this.props.content.trim().length === 0) {
      throw new Error('Conteúdo da mensagem não pode ser vazio');
    }

    if (this.props.content.length > 50000) {
      throw new Error('Conteúdo da mensagem muito longo (máximo 50000 caracteres)');
    }

    // Se role é AGENT, agentType deve ser definido
    if (this.props.role.isAgent() && !this.props.agentType) {
      throw new Error('AgentType é obrigatório quando role é AGENT');
    }

    // Se role não é AGENT, agentType não deve ser definido
    if (!this.props.role.isAgent() && this.props.agentType) {
      throw new Error('AgentType só pode ser definido quando role é AGENT');
    }
  }

  public get id(): string {
    return this._id;
  }

  public get projectId(): string {
    return this.props.projectId;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public set role(role: MessageRoleEnum | string) {
    const newRole = typeof role === 'string' 
      ? new MessageRole(role) 
      : new MessageRole(role);
    
    // Se mudar de AGENT para não-AGENT, limpar agentType
    if (this.props.role.isAgent() && !newRole.isAgent()) {
      this.props.agentType = undefined;
    }
    
    // Se mudar para AGENT sem agentType, lançar erro
    if (newRole.isAgent() && !this.props.agentType) {
      throw new Error('AgentType é obrigatório quando role é AGENT');
    }
    
    this.props.role = newRole;
  }

  public get role(): MessageRoleEnum {
    return this.props.role.value;
  }

  public get roleObject(): MessageRole {
    return this.props.role;
  }

  public set agentType(agentType: AgentTypeEnum | string | undefined) {
    if (agentType && !this.props.role.isAgent()) {
      throw new Error('AgentType só pode ser definido quando role é AGENT');
    }
    
    this.props.agentType = agentType 
      ? (typeof agentType === 'string' ? new AgentType(agentType) : new AgentType(agentType))
      : undefined;
  }

  public get agentType(): AgentTypeEnum | undefined {
    return this.props.agentType?.value;
  }

  public get agentTypeObject(): AgentType | undefined {
    return this.props.agentType;
  }

  public set content(content: string) {
    if (!content || content.trim().length === 0) {
      throw new Error('Conteúdo da mensagem não pode ser vazio');
    }
    if (content.length > 50000) {
      throw new Error('Conteúdo da mensagem muito longo (máximo 50000 caracteres)');
    }
    this.props.content = content;
  }

  public get content(): string {
    return this.props.content;
  }

  public get contentLength(): number {
    return this.props.content.length;
  }

  public set metadata(metadata: Record<string, any> | undefined) {
    this.props.metadata = metadata;
  }

  public get metadata(): Record<string, any> | undefined {
    return this.props.metadata;
  }

  public getTokensUsed(): number {
    return this.props.metadata?.tokens as number || 0;
  }

  public getModel(): string | undefined {
    return this.props.metadata?.model as string | undefined;
  }

  public set snapshotId(snapshotId: string | undefined) {
    this.props.snapshotId = snapshotId;
  }

  public get snapshotId(): string | undefined {
    return this.props.snapshotId;
  }

  public set parentId(parentId: string | undefined) {
    this.props.parentId = parentId;
  }

  public get parentId(): string | undefined {
    return this.props.parentId;
  }

  public isUserMessage(): boolean {
    return this.props.role.isUser();
  }

  public isAgentMessage(): boolean {
    return this.props.role.isAgent();
  }

  public isSystemMessage(): boolean {
    return this.props.role.isSystem();
  }

  public isReply(): boolean {
    return !!this.props.parentId;
  }

  public static create(
    projectId: string,
    role: MessageRoleEnum | string,
    content: string,
    agentType?: AgentTypeEnum | string,
    metadata?: Record<string, any>,
    snapshotId?: string,
    parentId?: string,
    id?: string
  ): BuilderConversation {
    const roleObj = typeof role === 'string' ? new MessageRole(role) : new MessageRole(role);
    
    return new BuilderConversation({
      projectId,
      role: roleObj,
      agentType: agentType 
        ? (typeof agentType === 'string' ? new AgentType(agentType) : new AgentType(agentType))
        : undefined,
      content,
      metadata,
      snapshotId,
      parentId,
    }, id);
  }

  public static createUserMessage(
    projectId: string,
    content: string,
    parentId?: string,
    id?: string
  ): BuilderConversation {
    return BuilderConversation.create(
      projectId,
      MessageRoleEnum.USER,
      content,
      undefined,
      undefined,
      undefined,
      parentId,
      id
    );
  }

  public static createAgentMessage(
    projectId: string,
    agentType: AgentTypeEnum | string,
    content: string,
    metadata?: Record<string, any>,
    snapshotId?: string,
    parentId?: string,
    id?: string
  ): BuilderConversation {
    return BuilderConversation.create(
      projectId,
      MessageRoleEnum.AGENT,
      content,
      agentType,
      metadata,
      snapshotId,
      parentId,
      id
    );
  }

  public static createSystemMessage(
    projectId: string,
    content: string,
    id?: string
  ): BuilderConversation {
    return BuilderConversation.create(
      projectId,
      MessageRoleEnum.SYSTEM,
      content,
      undefined,
      undefined,
      undefined,
      undefined,
      id
    );
  }
}

