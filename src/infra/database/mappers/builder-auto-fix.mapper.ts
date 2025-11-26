/* eslint-disable prettier/prettier */

import { BuilderAutoFix } from '../../../domain/entities/builder-auto-fix';
import { AutoFixType } from '../../../domain/value-objects/auto-fix-type';
import { AutoFixApplyStatus } from '../../../domain/value-objects/auto-fix-apply-status';

type PrismaBuilderAutoFix = {
  id: string;
  projectId: string;
  errorId: string | null;
  filePath: string;
  diff: string;
  summary: string;
  fixType: string;
  applied: boolean;
  appliedAt: Date | null;
  applyStatus: string;
  attempts: number;
  createdAt: Date;
};

export class BuilderAutoFixMapper {
  static toDomain(prismaData: PrismaBuilderAutoFix): BuilderAutoFix {
    return new BuilderAutoFix(
      {
        projectId: prismaData.projectId,
        errorId: prismaData.errorId || undefined,
        filePath: prismaData.filePath,
        diff: prismaData.diff,
        summary: prismaData.summary,
        fixType: new AutoFixType(prismaData.fixType),
        applied: prismaData.applied,
        appliedAt: prismaData.appliedAt || undefined,
        applyStatus: new AutoFixApplyStatus(prismaData.applyStatus),
        attempts: prismaData.attempts,
      },
      prismaData.id,
      prismaData.createdAt,
    );
  }

  static toPrisma(domainEntity: BuilderAutoFix): {
    id: string;
    projectId: string;
    errorId: string | null;
    filePath: string;
    diff: string;
    summary: string;
    fixType: string;
    applied: boolean;
    appliedAt: Date | null;
    applyStatus: string;
    attempts: number;
    createdAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      errorId: domainEntity.errorId || null,
      filePath: domainEntity.filePath,
      diff: domainEntity.diff,
      summary: domainEntity.summary,
      fixType: domainEntity.fixType,
      applied: domainEntity.applied,
      appliedAt: domainEntity.appliedAt || null,
      applyStatus: domainEntity.applyStatus,
      attempts: domainEntity.attempts,
      createdAt: domainEntity.createdAt,
    };
  }

  static toPrismaCreate(domainEntity: BuilderAutoFix): {
    projectId: string;
    errorId: string | null;
    filePath: string;
    diff: string;
    summary: string;
    fixType: string;
    applied: boolean;
    appliedAt: Date | null;
    applyStatus: string;
    attempts: number;
  } {
    return {
      projectId: domainEntity.projectId,
      errorId: domainEntity.errorId || null,
      filePath: domainEntity.filePath,
      diff: domainEntity.diff,
      summary: domainEntity.summary,
      fixType: domainEntity.fixType,
      applied: domainEntity.applied,
      appliedAt: domainEntity.appliedAt || null,
      applyStatus: domainEntity.applyStatus,
      attempts: domainEntity.attempts,
    };
  }

  static toPrismaUpdate(domainEntity: BuilderAutoFix): {
    errorId?: string | null;
    filePath?: string;
    diff?: string;
    summary?: string;
    fixType?: string;
    applied?: boolean;
    appliedAt?: Date | null;
    applyStatus?: string;
    attempts?: number;
  } {
    return {
      errorId: domainEntity.errorId || null,
      filePath: domainEntity.filePath,
      diff: domainEntity.diff,
      summary: domainEntity.summary,
      fixType: domainEntity.fixType,
      applied: domainEntity.applied,
      appliedAt: domainEntity.appliedAt || null,
      applyStatus: domainEntity.applyStatus,
      attempts: domainEntity.attempts,
    };
  }
}

