/* eslint-disable prettier/prettier */

import { BuilderError } from '../../../domain/entities/builder-error';
import { ErrorType } from '../../../domain/value-objects/error-type';

type PrismaBuilderError = {
  id: string;
  projectId: string;
  agentRunId: string | null;
  filePath: string | null;
  lineNumber: number | null;
  columnNumber: number | null;
  type: string;
  message: string;
  stack: string | null;
  solved: boolean;
  solvedAt: Date | null;
  createdAt: Date;
};

export class BuilderErrorMapper {
  static toDomain(prismaData: PrismaBuilderError): BuilderError {
    return new BuilderError(
      {
        projectId: prismaData.projectId,
        agentRunId: prismaData.agentRunId || undefined,
        filePath: prismaData.filePath || undefined,
        lineNumber: prismaData.lineNumber || undefined,
        columnNumber: prismaData.columnNumber || undefined,
        type: new ErrorType(prismaData.type),
        message: prismaData.message,
        stack: prismaData.stack || undefined,
        solved: prismaData.solved,
        solvedAt: prismaData.solvedAt || undefined,
      },
      prismaData.id,
      prismaData.createdAt,
    );
  }

  static toPrisma(domainEntity: BuilderError): {
    id: string;
    projectId: string;
    agentRunId: string | null;
    filePath: string | null;
    lineNumber: number | null;
    columnNumber: number | null;
    type: string;
    message: string;
    stack: string | null;
    solved: boolean;
    solvedAt: Date | null;
    createdAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      agentRunId: domainEntity.agentRunId || null,
      filePath: domainEntity.filePath || null,
      lineNumber: domainEntity.lineNumber || null,
      columnNumber: domainEntity.columnNumber || null,
      type: domainEntity.type,
      message: domainEntity.message,
      stack: domainEntity.stack || null,
      solved: domainEntity.solved,
      solvedAt: domainEntity.solvedAt || null,
      createdAt: domainEntity.createdAt,
    };
  }

  static toPrismaCreate(domainEntity: BuilderError): {
    projectId: string;
    agentRunId: string | null;
    filePath: string | null;
    lineNumber: number | null;
    columnNumber: number | null;
    type: string;
    message: string;
    stack: string | null;
    solved: boolean;
    solvedAt: Date | null;
  } {
    return {
      projectId: domainEntity.projectId,
      agentRunId: domainEntity.agentRunId || null,
      filePath: domainEntity.filePath || null,
      lineNumber: domainEntity.lineNumber || null,
      columnNumber: domainEntity.columnNumber || null,
      type: domainEntity.type,
      message: domainEntity.message,
      stack: domainEntity.stack || null,
      solved: domainEntity.solved,
      solvedAt: domainEntity.solvedAt || null,
    };
  }

  static toPrismaUpdate(domainEntity: BuilderError): {
    agentRunId?: string | null;
    filePath?: string | null;
    lineNumber?: number | null;
    columnNumber?: number | null;
    type?: string;
    message?: string;
    stack?: string | null;
    solved?: boolean;
    solvedAt?: Date | null;
  } {
    return {
      agentRunId: domainEntity.agentRunId || null,
      filePath: domainEntity.filePath || null,
      lineNumber: domainEntity.lineNumber || null,
      columnNumber: domainEntity.columnNumber || null,
      type: domainEntity.type,
      message: domainEntity.message,
      stack: domainEntity.stack || null,
      solved: domainEntity.solved,
      solvedAt: domainEntity.solvedAt || null,
    };
  }
}

