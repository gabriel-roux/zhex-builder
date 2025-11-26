/* eslint-disable prettier/prettier */

import { randomUUID } from 'crypto';
import { PreviewStatus, PreviewStatusEnum } from '../value-objects/preview-status';

interface BuilderPreviewProps {
  projectId: string;
  status: PreviewStatus;
  backendPort?: number;
  frontendPort?: number;
  containerId?: string;
  previewUrl?: string;
  logs?: Array<{
    timestamp: string;
    source: 'backend' | 'frontend' | 'system';
    level: 'info' | 'warn' | 'error';
    message: string;
  }>;
  startedAt?: Date;
  stoppedAt?: Date;
}

export class BuilderPreview {
  private _id: string;
  private props: BuilderPreviewProps;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(props: BuilderPreviewProps, id?: string, createdAt?: Date, updatedAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();
    this._updatedAt = updatedAt || new Date();

    this.props = {
      ...props,
      status: props.status || new PreviewStatus(PreviewStatusEnum.PENDING),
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

  public set status(status: PreviewStatusEnum | string) {
    this.props.status = typeof status === 'string' ? new PreviewStatus(status) : new PreviewStatus(status);
    this.updateTimestamp();
  }

  public get status(): PreviewStatusEnum {
    return this.props.status.value;
  }

  public get statusObject(): PreviewStatus {
    return this.props.status;
  }

  public get backendPort(): number | undefined {
    return this.props.backendPort;
  }

  public set backendPort(port: number | undefined) {
    this.props.backendPort = port;
    this.updateTimestamp();
  }

  public get frontendPort(): number | undefined {
    return this.props.frontendPort;
  }

  public set frontendPort(port: number | undefined) {
    this.props.frontendPort = port;
    this.updateTimestamp();
  }

  public get containerId(): string | undefined {
    return this.props.containerId;
  }

  public set containerId(containerId: string | undefined) {
    this.props.containerId = containerId;
    this.updateTimestamp();
  }

  public get previewUrl(): string | undefined {
    return this.props.previewUrl;
  }

  public set previewUrl(url: string | undefined) {
    this.props.previewUrl = url;
    this.updateTimestamp();
  }

  public get logs(): Array<{ timestamp: string; source: 'backend' | 'frontend' | 'system'; level: 'info' | 'warn' | 'error'; message: string }> | undefined {
    return this.props.logs;
  }

  public addLog(log: { timestamp: string; source: 'backend' | 'frontend' | 'system'; level: 'info' | 'warn' | 'error'; message: string }): void {
    if (!this.props.logs) {
      this.props.logs = [];
    }
    this.props.logs.push(log);
    // Manter apenas os últimos 100 logs
    if (this.props.logs.length > 100) {
      this.props.logs = this.props.logs.slice(-100);
    }
    this.updateTimestamp();
  }

  public clearLogs(): void {
    this.props.logs = [];
    this.updateTimestamp();
  }

  public get startedAt(): Date | undefined {
    return this.props.startedAt;
  }

  public markAsStarted(): void {
    this.props.startedAt = new Date();
    this.props.status = new PreviewStatus(PreviewStatusEnum.STARTING);
    this.updateTimestamp();
  }

  public markAsRunning(): void {
    this.props.status = new PreviewStatus(PreviewStatusEnum.RUNNING);
    this.updateTimestamp();
  }

  public markAsStopped(): void {
    this.props.stoppedAt = new Date();
    this.props.status = new PreviewStatus(PreviewStatusEnum.STOPPED);
    this.updateTimestamp();
  }

  public markAsFailed(): void {
    this.props.status = new PreviewStatus(PreviewStatusEnum.FAILED);
    this.updateTimestamp();
  }

  public markAsRestarting(): void {
    this.props.status = new PreviewStatus(PreviewStatusEnum.RESTARTING);
    this.updateTimestamp();
  }

  public get stoppedAt(): Date | undefined {
    return this.props.stoppedAt;
  }

  private updateTimestamp(): void {
    this._updatedAt = new Date();
  }

  public static create(projectId: string, id?: string): BuilderPreview {
    return new BuilderPreview(
      {
        projectId,
        status: new PreviewStatus(PreviewStatusEnum.PENDING),
      },
      id,
    );
  }
}

