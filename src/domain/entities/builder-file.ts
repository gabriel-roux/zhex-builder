/* eslint-disable prettier/prettier */

import { randomUUID } from "crypto";
import { FilePath } from "../value-objects/file-path";
import { AgentType, AgentTypeEnum } from "../value-objects/agent-type";
import { FileStatus, FileStatusEnum } from "../value-objects/file-status";

interface BuilderFileProps {
  projectId: string;
  path: FilePath;
  content: string;
  generatedBy: AgentType;
  lastEditBy?: AgentType;
  isGenerated?: boolean;
  status?: FileStatus;
  encoding?: string;
}

export class BuilderFile {
  private _id: string;
  private props: BuilderFileProps;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(props: BuilderFileProps, id?: string, createdAt?: Date, updatedAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    this._updatedAt = updatedAt || new Date();
    
    this.props = {
      ...props,
      isGenerated: props.isGenerated ?? true,
      status: props.status || new FileStatus(FileStatusEnum.DRAFT),
      encoding: props.encoding || 'utf-8',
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

  public set path(path: string) {
    this.props.path = new FilePath(path);
    this.updateTimestamp();
  }

  public get path(): string {
    return this.props.path.value;
  }

  public get pathObject(): FilePath {
    return this.props.path;
  }

  public get name(): string {
    return this.props.path.getFileName();
  }

  public get extension(): string {
    return this.props.path.getExtension();
  }

  public get directory(): string {
    return this.props.path.getDirectory();
  }

  public set content(content: string) {
    this.props.content = content;
    this.updateTimestamp();
  }

  public get content(): string {
    return this.props.content;
  }

  public get size(): number {
    const encoding = (this.props.encoding || 'utf-8') as BufferEncoding;
    return Buffer.byteLength(this.props.content, encoding);
  }

  public get linesOfCode(): number {
    return this.props.content.split('\n').length;
  }

  public set generatedBy(agentType: AgentTypeEnum | string) {
    this.props.generatedBy = typeof agentType === 'string' 
      ? new AgentType(agentType) 
      : new AgentType(agentType);
    this.updateTimestamp();
  }

  public get generatedBy(): AgentTypeEnum {
    return this.props.generatedBy.value;
  }

  public get generatedByObject(): AgentType {
    return this.props.generatedBy;
  }

  public set lastEditBy(agentType: AgentTypeEnum | string | undefined) {
    this.props.lastEditBy = agentType 
      ? (typeof agentType === 'string' ? new AgentType(agentType) : new AgentType(agentType))
      : undefined;
    this.updateTimestamp();
  }

  public get lastEditBy(): AgentTypeEnum | undefined {
    return this.props.lastEditBy?.value;
  }

  public get lastEditByObject(): AgentType | undefined {
    return this.props.lastEditBy;
  }

  public set isGenerated(isGenerated: boolean) {
    this.props.isGenerated = isGenerated;
    this.updateTimestamp();
  }

  public get isGenerated(): boolean {
    return this.props.isGenerated ?? true;
  }

  public set status(status: FileStatusEnum | string) {
    this.props.status = typeof status === 'string' 
      ? new FileStatus(status) 
      : new FileStatus(status);
    this.updateTimestamp();
  }

  public get status(): FileStatusEnum {
    return this.props.status?.value || FileStatusEnum.DRAFT;
  }

  public get statusObject(): FileStatus {
    return this.props.status || new FileStatus(FileStatusEnum.DRAFT);
  }

  public set encoding(encoding: string) {
    this.props.encoding = encoding;
    this.updateTimestamp();
  }

  public get encoding(): string {
    return this.props.encoding || 'utf-8';
  }

  public markAsApproved(): void {
    this.props.status = new FileStatus(FileStatusEnum.APPROVED);
    this.updateTimestamp();
  }

  public markAsNeedsUpdate(): void {
    this.props.status = new FileStatus(FileStatusEnum.NEEDS_UPDATE);
    this.updateTimestamp();
  }

  public markAsDeprecated(): void {
    this.props.status = new FileStatus(FileStatusEnum.DEPRECATED);
    this.updateTimestamp();
  }

  public isDraft(): boolean {
    return this.statusObject.isDraft();
  }

  public isApproved(): boolean {
    return this.statusObject.isApproved();
  }

  public set lastErrorId(lastErrorId: string | undefined) {
    (this.props as any).lastErrorId = lastErrorId;
    this.updateTimestamp();
  }

  public get lastErrorId(): string | undefined {
    return (this.props as any).lastErrorId;
  }

  private updateTimestamp(): void {
    this._updatedAt = new Date();
  }

  public static create(
    projectId: string,
    path: string,
    content: string,
    generatedBy: AgentTypeEnum | string,
    isGenerated: boolean = true,
    id?: string
  ): BuilderFile {
    return new BuilderFile({
      projectId,
      path: new FilePath(path),
      content,
      generatedBy: typeof generatedBy === 'string' ? new AgentType(generatedBy) : new AgentType(generatedBy),
      isGenerated,
    }, id);
  }
}

