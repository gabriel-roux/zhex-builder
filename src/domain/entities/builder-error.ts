/* eslint-disable prettier/prettier */

import { randomUUID } from 'crypto';
import { ErrorType, ErrorTypeEnum } from '../value-objects/error-type';

interface BuilderErrorProps {
  projectId: string;
  agentRunId?: string;
  filePath?: string;
  lineNumber?: number;
  columnNumber?: number;
  type: ErrorType;
  message: string;
  stack?: string;
  solved?: boolean;
  solvedAt?: Date;
}

export class BuilderError {
  private _id: string;
  private props: BuilderErrorProps;
  private _createdAt: Date;

  constructor(props: BuilderErrorProps, id?: string, createdAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();

    this.props = {
      ...props,
      solved: props.solved ?? false,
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

  public get agentRunId(): string | undefined {
    return this.props.agentRunId;
  }

  public set agentRunId(agentRunId: string | undefined) {
    this.props.agentRunId = agentRunId;
  }

  public get filePath(): string | undefined {
    return this.props.filePath;
  }

  public set filePath(filePath: string | undefined) {
    this.props.filePath = filePath;
  }

  public get lineNumber(): number | undefined {
    return this.props.lineNumber;
  }

  public set lineNumber(lineNumber: number | undefined) {
    this.props.lineNumber = lineNumber;
  }

  public get columnNumber(): number | undefined {
    return this.props.columnNumber;
  }

  public set columnNumber(columnNumber: number | undefined) {
    this.props.columnNumber = columnNumber;
  }

  public set type(type: ErrorTypeEnum | string) {
    this.props.type = typeof type === 'string' ? new ErrorType(type) : new ErrorType(type);
  }

  public get type(): ErrorTypeEnum {
    return this.props.type.value;
  }

  public get typeObject(): ErrorType {
    return this.props.type;
  }

  public get message(): string {
    return this.props.message;
  }

  public set message(message: string) {
    this.props.message = message;
  }

  public get stack(): string | undefined {
    return this.props.stack;
  }

  public set stack(stack: string | undefined) {
    this.props.stack = stack;
  }

  public get solved(): boolean {
    return this.props.solved ?? false;
  }

  public markAsSolved(): void {
    this.props.solved = true;
    this.props.solvedAt = new Date();
  }

  public markAsUnsolved(): void {
    this.props.solved = false;
    this.props.solvedAt = undefined;
  }

  public get solvedAt(): Date | undefined {
    return this.props.solvedAt;
  }

  public static create(
    projectId: string,
    type: ErrorTypeEnum | string,
    message: string,
    options?: {
      agentRunId?: string;
      filePath?: string;
      lineNumber?: number;
      columnNumber?: number;
      stack?: string;
    },
    id?: string,
  ): BuilderError {
    return new BuilderError(
      {
        projectId,
        type: typeof type === 'string' ? new ErrorType(type) : new ErrorType(type),
        message,
        agentRunId: options?.agentRunId,
        filePath: options?.filePath,
        lineNumber: options?.lineNumber,
        columnNumber: options?.columnNumber,
        stack: options?.stack,
      },
      id,
    );
  }
}

