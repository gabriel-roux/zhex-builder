/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { ProjectName } from "../value-objects/project-name";
import { StackType, StackTypeEnum } from "../value-objects/stack-type";
import { ProjectStatus, ProjectStatusEnum } from "../value-objects/project-status";

interface BuilderProjectProps {
  name: ProjectName;
  description?: string;
  prompt: string;
  companyId: string;
  stackType: StackType;
  framework?: string;
  language?: string;
  status?: ProjectStatus;
  progress?: number;
  archivedAt?: Date;
}

export class BuilderProject {
  private _id: string;
  private props: BuilderProjectProps;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(props: BuilderProjectProps, id?: string, createdAt?: Date, updatedAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    this._updatedAt = updatedAt || new Date();
    
    this.props = {
      ...props,
      status: props.status || new ProjectStatus(ProjectStatusEnum.PLANNING),
      progress: props.progress ?? 0,
      framework: props.framework || 'nextjs',
      language: props.language || 'typescript',
    };

    this.validate();
  }

  private validate(): void {
    if (this.props.progress < 0 || this.props.progress > 100) {
      throw new Error('Progress deve estar entre 0 e 100');
    }

    if (!this.props.prompt || this.props.prompt.trim().length === 0) {
      throw new Error('Prompt é obrigatório');
    }

    if (this.props.prompt.length > 10000) {
      throw new Error('Prompt muito longo (máximo 10000 caracteres)');
    }
  }

  public get id(): string {
    return this._id;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public set name(name: string) {
    this.props.name = new ProjectName(name);
    this.updateTimestamp();
  }

  public get name(): string {
    return this.props.name.value;
  }

  public get nameObject(): ProjectName {
    return this.props.name;
  }

  public set description(description: string | undefined) {
    if (description && description.length > 500) {
      throw new Error('Descrição muito longa (máximo 500 caracteres)');
    }
    this.props.description = description;
    this.updateTimestamp();
  }

  public get description(): string | undefined {
    return this.props.description;
  }

  public set prompt(prompt: string) {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error('Prompt é obrigatório');
    }
    if (prompt.length > 10000) {
      throw new Error('Prompt muito longo (máximo 10000 caracteres)');
    }
    this.props.prompt = prompt;
    this.updateTimestamp();
  }

  public get prompt(): string {
    return this.props.prompt;
  }

  public get companyId(): string {
    return this.props.companyId;
  }

  public set stackType(stackType: StackTypeEnum | string) {
    this.props.stackType = typeof stackType === 'string' 
      ? new StackType(stackType) 
      : new StackType(stackType);
    this.updateTimestamp();
  }

  public get stackType(): StackTypeEnum {
    return this.props.stackType.value;
  }

  public get stackTypeObject(): StackType {
    return this.props.stackType;
  }

  public set framework(framework: string) {
    this.props.framework = framework;
    this.updateTimestamp();
  }

  public get framework(): string {
    return this.props.framework || 'nextjs';
  }

  public set language(language: string) {
    this.props.language = language;
    this.updateTimestamp();
  }

  public get language(): string {
    return this.props.language || 'typescript';
  }

  public set status(status: ProjectStatusEnum | string) {
    const newStatus = typeof status === 'string' 
      ? new ProjectStatus(status) 
      : new ProjectStatus(status);
    
    if (!this.props.status?.canTransitionTo(newStatus)) {
      throw new Error(`Transição de status inválida: ${this.props.status?.toString()} → ${newStatus.toString()}`);
    }
    
    this.props.status = newStatus;
    this.updateTimestamp();
  }

  public get status(): ProjectStatusEnum {
    return this.props.status?.value || ProjectStatusEnum.PLANNING;
  }

  public get statusObject(): ProjectStatus {
    return this.props.status || new ProjectStatus(ProjectStatusEnum.PLANNING);
  }

  public set progress(progress: number) {
    if (progress < 0 || progress > 100) {
      throw new Error('Progress deve estar entre 0 e 100');
    }
    this.props.progress = progress;
    this.updateTimestamp();
  }

  public get progress(): number {
    return this.props.progress ?? 0;
  }

  public archive(): void {
    this.props.archivedAt = new Date();
    this.updateTimestamp();
  }

  public unarchive(): void {
    this.props.archivedAt = undefined;
    this.updateTimestamp();
  }

  public get archivedAt(): Date | undefined {
    return this.props.archivedAt;
  }

  public isArchived(): boolean {
    return this.props.archivedAt !== undefined;
  }

  public isActive(): boolean {
    return !this.isArchived() && this.statusObject.isActive();
  }

  public isCompleted(): boolean {
    return this.statusObject.isCompleted();
  }

  public hasError(): boolean {
    return this.statusObject.hasError();
  }

  private updateTimestamp(): void {
    this._updatedAt = new Date();
  }

  public static create(
    name: string,
    prompt: string,
    companyId: string,
    stackType: StackTypeEnum | string,
    description?: string,
    framework?: string,
    language?: string,
    id?: string
  ): BuilderProject {
    return new BuilderProject({
      name: new ProjectName(name),
      prompt,
      companyId,
      stackType: typeof stackType === 'string' ? new StackType(stackType) : new StackType(stackType),
      description,
      framework,
      language,
    }, id);
  }
}

