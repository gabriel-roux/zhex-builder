/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { LogLevel, LogLevelEnum } from "../value-objects/log-level";

interface BuilderLogProps {
  projectId: string;
  level: LogLevel;
  message: string;
  source: string;
  metadata?: Record<string, any>;
  agentRunId?: string;
}

export class BuilderLog {
  private _id: string;
  private props: BuilderLogProps;
  private _createdAt: Date;

  constructor(props: BuilderLogProps, id?: string, createdAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    
    this.props = {
      ...props,
    };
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

  public set level(level: LogLevelEnum | string) {
    this.props.level = typeof level === 'string' 
      ? new LogLevel(level) 
      : new LogLevel(level);
  }

  public get level(): LogLevelEnum {
    return this.props.level.value;
  }

  public get levelObject(): LogLevel {
    return this.props.level;
  }

  public set message(message: string) {
    if (!message || message.trim().length === 0) {
      throw new Error('Mensagem de log não pode ser vazia');
    }
    this.props.message = message;
  }

  public get message(): string {
    return this.props.message;
  }

  public set source(source: string) {
    this.props.source = source;
  }

  public get source(): string {
    return this.props.source;
  }

  public set metadata(metadata: Record<string, any> | undefined) {
    this.props.metadata = metadata;
  }

  public get metadata(): Record<string, any> | undefined {
    return this.props.metadata;
  }

  public set agentRunId(agentRunId: string | undefined) {
    this.props.agentRunId = agentRunId;
  }

  public get agentRunId(): string | undefined {
    return this.props.agentRunId;
  }

  public isError(): boolean {
    return this.props.level.isError();
  }

  public isWarning(): boolean {
    return this.props.level.isWarning();
  }

  public isInfo(): boolean {
    return this.props.level.isInfo();
  }

  public isDebug(): boolean {
    return this.props.level.isDebug();
  }

  public static create(
    projectId: string,
    level: LogLevelEnum | string,
    message: string,
    source: string,
    metadata?: Record<string, any>,
    agentRunId?: string,
    id?: string
  ): BuilderLog {
    return new BuilderLog({
      projectId,
      level: typeof level === 'string' ? new LogLevel(level) : new LogLevel(level),
      message,
      source,
      metadata,
      agentRunId,
    }, id);
  }

  public static createInfo(
    projectId: string,
    message: string,
    source: string,
    metadata?: Record<string, any>,
    agentRunId?: string
  ): BuilderLog {
    return BuilderLog.create(projectId, LogLevelEnum.INFO, message, source, metadata, agentRunId);
  }

  public static createError(
    projectId: string,
    message: string,
    source: string,
    metadata?: Record<string, any>,
    agentRunId?: string
  ): BuilderLog {
    return BuilderLog.create(projectId, LogLevelEnum.ERROR, message, source, metadata, agentRunId);
  }

  public static createWarning(
    projectId: string,
    message: string,
    source: string,
    metadata?: Record<string, any>,
    agentRunId?: string
  ): BuilderLog {
    return BuilderLog.create(projectId, LogLevelEnum.WARN, message, source, metadata, agentRunId);
  }
}

