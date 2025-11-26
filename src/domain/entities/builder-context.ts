/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { AgentType, AgentTypeEnum } from "../value-objects/agent-type";

interface BuilderContextProps {
  projectId: string;
  requirements?: string;
  design?: string;
  tasks?: string;
  summary?: string;
  architecture?: string;
  engineeringPlan?: string; // JSON string do plano de engenharia
  dependencies?: Record<string, string[]>;
  embeddings?: Record<string, any>;
  tokensUsed?: number;
  lastUpdateBy?: AgentType;
}

export class BuilderContext {
  private _id: string;
  private props: BuilderContextProps;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(props: BuilderContextProps, id?: string, createdAt?: Date, updatedAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    this._updatedAt = updatedAt || new Date();
    
    this.props = {
      ...props,
      tokensUsed: props.tokensUsed ?? 0,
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

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public set requirements(requirements: string | undefined) {
    this.props.requirements = requirements;
    this.updateTimestamp();
  }

  public get requirements(): string | undefined {
    return this.props.requirements;
  }

  public set design(design: string | undefined) {
    this.props.design = design;
    this.updateTimestamp();
  }

  public get design(): string | undefined {
    return this.props.design;
  }

  public set tasks(tasks: string | undefined) {
    this.props.tasks = tasks;
    this.updateTimestamp();
  }

  public get tasks(): string | undefined {
    return this.props.tasks;
  }

  public set summary(summary: string | undefined) {
    this.props.summary = summary;
    this.updateTimestamp();
  }

  public get summary(): string | undefined {
    return this.props.summary;
  }

  public set architecture(architecture: string | undefined) {
    this.props.architecture = architecture;
    this.updateTimestamp();
  }

  public get architecture(): string | undefined {
    return this.props.architecture;
  }

  public set engineeringPlan(engineeringPlan: string | undefined) {
    this.props.engineeringPlan = engineeringPlan;
    this.updateTimestamp();
  }

  public get engineeringPlan(): string | undefined {
    return this.props.engineeringPlan;
  }

  public set dependencies(dependencies: Record<string, string[]> | undefined) {
    this.props.dependencies = dependencies;
    this.updateTimestamp();
  }

  public get dependencies(): Record<string, string[]> | undefined {
    return this.props.dependencies;
  }

  public set embeddings(embeddings: Record<string, any> | undefined) {
    this.props.embeddings = embeddings;
    this.updateTimestamp();
  }

  public get embeddings(): Record<string, any> | undefined {
    return this.props.embeddings;
  }

  public set tokensUsed(tokensUsed: number) {
    if (tokensUsed < 0) {
      throw new Error('Tokens usados não pode ser negativo');
    }
    this.props.tokensUsed = tokensUsed;
    this.updateTimestamp();
  }

  public get tokensUsed(): number {
    return this.props.tokensUsed ?? 0;
  }

  public addTokensUsed(amount: number): void {
    if (amount < 0) {
      throw new Error('Quantidade de tokens não pode ser negativa');
    }
    this.props.tokensUsed = (this.props.tokensUsed ?? 0) + amount;
    this.updateTimestamp();
  }

  public set lastUpdateBy(agentType: AgentTypeEnum | string | undefined) {
    this.props.lastUpdateBy = agentType 
      ? (typeof agentType === 'string' ? new AgentType(agentType) : new AgentType(agentType))
      : undefined;
    this.updateTimestamp();
  }

  public get lastUpdateBy(): AgentTypeEnum | undefined {
    return this.props.lastUpdateBy?.value;
  }

  public get lastUpdateByObject(): AgentType | undefined {
    return this.props.lastUpdateBy;
  }

  public hasPlanningDocuments(): boolean {
    return !!(this.props.requirements && this.props.design && this.props.tasks);
  }

  public isComplete(): boolean {
    return this.hasPlanningDocuments() && !!this.props.summary && !!this.props.architecture;
  }

  private updateTimestamp(): void {
    this._updatedAt = new Date();
  }

  public static create(projectId: string, id?: string): BuilderContext {
    return new BuilderContext({ projectId }, id);
  }
}

