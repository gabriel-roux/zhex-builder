/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { AgentType, AgentTypeEnum } from "../value-objects/agent-type";
import { AgentStatus, AgentStatusEnum } from "../value-objects/agent-status";

interface BuilderAgentRunProps {
  projectId: string;
  agentType: AgentType;
  runId: string;
  input: Record<string, any>;
  output?: Record<string, any>;
  prompt?: string;
  status?: AgentStatus;
  tokensUsed?: number;
  cost?: number;
  duration?: number;
  error?: string;
  triggeredBy?: string;
  parentRunId?: string;
}

export class BuilderAgentRun {
  private _id: string;
  private props: BuilderAgentRunProps;
  private _startedAt: Date;
  private _finishedAt?: Date;

  constructor(props: BuilderAgentRunProps, id?: string, startedAt?: Date, finishedAt?: Date) {
    this._id = id || randomUUID();
    this._startedAt = startedAt || new Date();
    this._finishedAt = finishedAt;
    
    this.props = {
      ...props,
      status: props.status || new AgentStatus(AgentStatusEnum.PENDING),
      tokensUsed: props.tokensUsed ?? 0,
      cost: props.cost ?? 0,
    };
  }

  public get id(): string {
    return this._id;
  }

  public get projectId(): string {
    return this.props.projectId;
  }

  public get startedAt(): Date {
    return this._startedAt;
  }

  public get finishedAt(): Date | undefined {
    return this._finishedAt;
  }

  public set agentType(agentType: AgentTypeEnum | string) {
    this.props.agentType = typeof agentType === 'string' 
      ? new AgentType(agentType) 
      : new AgentType(agentType);
  }

  public get agentType(): AgentTypeEnum {
    return this.props.agentType.value;
  }

  public get agentTypeObject(): AgentType {
    return this.props.agentType;
  }

  public get runId(): string {
    return this.props.runId;
  }

  public set input(input: Record<string, any>) {
    this.props.input = input;
  }

  public get input(): Record<string, any> {
    return this.props.input;
  }

  public set output(output: Record<string, any> | undefined) {
    this.props.output = output;
  }

  public get output(): Record<string, any> | undefined {
    return this.props.output;
  }

  public set prompt(prompt: string | undefined) {
    this.props.prompt = prompt;
  }

  public get prompt(): string | undefined {
    return this.props.prompt;
  }

  public set status(status: AgentStatusEnum | string) {
    const newStatus = typeof status === 'string' 
      ? new AgentStatus(status) 
      : new AgentStatus(status);
    
    if (this.props.status && !this.props.status.canTransitionTo(newStatus)) {
      throw new Error(`Transição de status inválida: ${this.props.status.toString()} → ${newStatus.toString()}`);
    }
    
    this.props.status = newStatus;

    if (newStatus.isFinished() && !this._finishedAt) {
      this._finishedAt = new Date();
      if (this._startedAt) {
        this.props.duration = this._finishedAt.getTime() - this._startedAt.getTime();
      }
    }
  }

  public get status(): AgentStatusEnum {
    return this.props.status?.value || AgentStatusEnum.PENDING;
  }

  public get statusObject(): AgentStatus {
    return this.props.status || new AgentStatus(AgentStatusEnum.PENDING);
  }

  public set tokensUsed(tokensUsed: number) {
    if (tokensUsed < 0) {
      throw new Error('Tokens usados não pode ser negativo');
    }
    this.props.tokensUsed = tokensUsed;
  }

  public get tokensUsed(): number {
    return this.props.tokensUsed ?? 0;
  }

  public addTokensUsed(amount: number): void {
    if (amount < 0) {
      throw new Error('Quantidade de tokens não pode ser negativa');
    }
    this.props.tokensUsed = (this.props.tokensUsed ?? 0) + amount;
  }

  public set cost(cost: number) {
    if (cost < 0) {
      throw new Error('Custo não pode ser negativo');
    }
    this.props.cost = cost;
  }

  public get cost(): number {
    return this.props.cost ?? 0;
  }

  public get duration(): number | undefined {
    if (this._finishedAt && this._startedAt) {
      return this._finishedAt.getTime() - this._startedAt.getTime();
    }
    return this.props.duration;
  }

  public set error(error: string | undefined) {
    this.props.error = error;
    if (error) {
      this.status = AgentStatusEnum.FAILED;
    }
  }

  public get error(): string | undefined {
    return this.props.error;
  }

  public get triggeredBy(): string | undefined {
    return this.props.triggeredBy;
  }

  public get parentRunId(): string | undefined {
    return this.props.parentRunId;
  }

  public start(): void {
    this.status = AgentStatusEnum.RUNNING;
    this._startedAt = new Date();
  }

  public complete(output?: Record<string, any>): void {
    if (output) {
      this.props.output = output;
    }
    this.status = AgentStatusEnum.COMPLETED;
    this._finishedAt = new Date();
    if (this._startedAt) {
      this.props.duration = this._finishedAt.getTime() - this._startedAt.getTime();
    }
  }

  public fail(error: string): void {
    this.error = error;
    this.status = AgentStatusEnum.FAILED;
    this._finishedAt = new Date();
    if (this._startedAt) {
      this.props.duration = this._finishedAt.getTime() - this._startedAt.getTime();
    }
  }

  public cancel(): void {
    this.status = AgentStatusEnum.CANCELLED;
    this._finishedAt = new Date();
    if (this._startedAt) {
      this.props.duration = this._finishedAt.getTime() - this._startedAt.getTime();
    }
  }

  public isFinished(): boolean {
    return this.statusObject.isFinished();
  }

  public isRunning(): boolean {
    return this.statusObject.isRunning();
  }

  public static create(
    projectId: string,
    agentType: AgentTypeEnum | string,
    input: Record<string, any>,
    runId?: string,
    triggeredBy?: string,
    parentRunId?: string,
    id?: string
  ): BuilderAgentRun {
    const generatedRunId = runId || `${agentType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    return new BuilderAgentRun({
      projectId,
      agentType: typeof agentType === 'string' ? new AgentType(agentType) : new AgentType(agentType),
      runId: generatedRunId,
      input,
      triggeredBy,
      parentRunId,
    }, id);
  }
}

