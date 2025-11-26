/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";

interface BuilderSnapshotProps {
  projectId: string;
  name: string;
  description?: string;
  version: string;
  fileTree: Record<string, any>;
  context?: Record<string, any>;
  agentState?: Record<string, any>;
  filesCount?: number;
  linesOfCode?: number;
  tokensUsed?: number;
  isActive?: boolean;
  createdBy: string;
}

export class BuilderSnapshot {
  private _id: string;
  private props: BuilderSnapshotProps;
  private _createdAt: Date;

  constructor(props: BuilderSnapshotProps, id?: string, createdAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    
    this.props = {
      ...props,
      filesCount: props.filesCount ?? 0,
      linesOfCode: props.linesOfCode ?? 0,
      tokensUsed: props.tokensUsed ?? 0,
      isActive: props.isActive ?? true,
    };

    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Nome do snapshot é obrigatório');
    }

    if (this.props.name.length > 200) {
      throw new Error('Nome do snapshot muito longo (máximo 200 caracteres)');
    }

    if (!this.props.version || !this.isValidVersion(this.props.version)) {
      throw new Error('Versão deve seguir formato semver (ex: 0.1.0)');
    }

    if (this.props.filesCount < 0) {
      throw new Error('Número de arquivos não pode ser negativo');
    }

    if (this.props.linesOfCode < 0) {
      throw new Error('Linhas de código não podem ser negativas');
    }

    if (this.props.tokensUsed < 0) {
      throw new Error('Tokens usados não pode ser negativo');
    }
  }

  private isValidVersion(version: string): boolean {
    // Valida formato semver básico (ex: 0.1.0, 1.2.3, 2.0.0-beta.1)
    const semverPattern = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/;
    return semverPattern.test(version);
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

  public set name(name: string) {
    if (!name || name.trim().length === 0) {
      throw new Error('Nome do snapshot é obrigatório');
    }
    if (name.length > 200) {
      throw new Error('Nome do snapshot muito longo (máximo 200 caracteres)');
    }
    this.props.name = name.trim();
  }

  public get name(): string {
    return this.props.name;
  }

  public set description(description: string | undefined) {
    if (description && description.length > 1000) {
      throw new Error('Descrição muito longa (máximo 1000 caracteres)');
    }
    this.props.description = description;
  }

  public get description(): string | undefined {
    return this.props.description;
  }

  public set version(version: string) {
    if (!this.isValidVersion(version)) {
      throw new Error('Versão deve seguir formato semver (ex: 0.1.0)');
    }
    this.props.version = version;
  }

  public get version(): string {
    return this.props.version;
  }

  public set fileTree(fileTree: Record<string, any>) {
    if (!fileTree || typeof fileTree !== 'object') {
      throw new Error('FileTree deve ser um objeto válido');
    }
    this.props.fileTree = fileTree;
  }

  public get fileTree(): Record<string, any> {
    return this.props.fileTree;
  }

  public set context(context: Record<string, any> | undefined) {
    this.props.context = context;
  }

  public get context(): Record<string, any> | undefined {
    return this.props.context;
  }

  public set agentState(agentState: Record<string, any> | undefined) {
    this.props.agentState = agentState;
  }

  public get agentState(): Record<string, any> | undefined {
    return this.props.agentState;
  }

  public set filesCount(filesCount: number) {
    if (filesCount < 0) {
      throw new Error('Número de arquivos não pode ser negativo');
    }
    this.props.filesCount = filesCount;
  }

  public get filesCount(): number {
    return this.props.filesCount ?? 0;
  }

  public set linesOfCode(linesOfCode: number) {
    if (linesOfCode < 0) {
      throw new Error('Linhas de código não podem ser negativas');
    }
    this.props.linesOfCode = linesOfCode;
  }

  public get linesOfCode(): number {
    return this.props.linesOfCode ?? 0;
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

  public set isActive(isActive: boolean) {
    this.props.isActive = isActive;
  }

  public get isActive(): boolean {
    return this.props.isActive ?? true;
  }

  public get createdBy(): string {
    return this.props.createdBy;
  }

  public activate(): void {
    this.props.isActive = true;
  }

  public deactivate(): void {
    this.props.isActive = false;
  }

  public getSize(): number {
    // Estima tamanho do snapshot em bytes
    const fileTreeSize = JSON.stringify(this.props.fileTree).length;
    const contextSize = this.props.context ? JSON.stringify(this.props.context).length : 0;
    const agentStateSize = this.props.agentState ? JSON.stringify(this.props.agentState).length : 0;
    
    return fileTreeSize + contextSize + agentStateSize;
  }

  public static create(
    projectId: string,
    name: string,
    version: string,
    fileTree: Record<string, any>,
    createdBy: string,
    description?: string,
    context?: Record<string, any>,
    agentState?: Record<string, any>,
    filesCount?: number,
    linesOfCode?: number,
    tokensUsed?: number,
    id?: string
  ): BuilderSnapshot {
    return new BuilderSnapshot({
      projectId,
      name,
      description,
      version,
      fileTree,
      context,
      agentState,
      filesCount,
      linesOfCode,
      tokensUsed,
      createdBy,
    }, id);
  }
}

