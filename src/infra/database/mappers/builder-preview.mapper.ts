/* eslint-disable prettier/prettier */

import { BuilderPreview } from '../../../domain/entities/builder-preview';
import { PreviewStatus } from '../../../domain/value-objects/preview-status';

type PrismaBuilderPreview = {
  id: string;
  projectId: string;
  status: string;
  backendPort: number | null;
  frontendPort: number | null;
  containerId: string | null;
  previewUrl: string | null;
  logs: any | null;
  startedAt: Date | null;
  stoppedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export class BuilderPreviewMapper {
  static toDomain(prismaData: PrismaBuilderPreview): BuilderPreview {
    return new BuilderPreview(
      {
        projectId: prismaData.projectId,
        status: new PreviewStatus(prismaData.status),
        backendPort: prismaData.backendPort || undefined,
        frontendPort: prismaData.frontendPort || undefined,
        containerId: prismaData.containerId || undefined,
        previewUrl: prismaData.previewUrl || undefined,
        logs: prismaData.logs ? (Array.isArray(prismaData.logs) ? prismaData.logs : []) : undefined,
        startedAt: prismaData.startedAt || undefined,
        stoppedAt: prismaData.stoppedAt || undefined,
      },
      prismaData.id,
      prismaData.createdAt,
      prismaData.updatedAt,
    );
  }

  static toPrisma(domainEntity: BuilderPreview): {
    id: string;
    projectId: string;
    status: string;
    backendPort: number | null;
    frontendPort: number | null;
    containerId: string | null;
    previewUrl: string | null;
    logs: any | null;
    startedAt: Date | null;
    stoppedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      status: domainEntity.status,
      backendPort: domainEntity.backendPort || null,
      frontendPort: domainEntity.frontendPort || null,
      containerId: domainEntity.containerId || null,
      previewUrl: domainEntity.previewUrl || null,
      logs: domainEntity.logs || null,
      startedAt: domainEntity.startedAt || null,
      stoppedAt: domainEntity.stoppedAt || null,
      createdAt: domainEntity.createdAt,
      updatedAt: domainEntity.updatedAt,
    };
  }

  static toPrismaCreate(domainEntity: BuilderPreview): {
    projectId: string;
    status: string;
    backendPort: number | null;
    frontendPort: number | null;
    containerId: string | null;
    previewUrl: string | null;
    logs: any | null;
    startedAt: Date | null;
    stoppedAt: Date | null;
  } {
    return {
      projectId: domainEntity.projectId,
      status: domainEntity.status,
      backendPort: domainEntity.backendPort || null,
      frontendPort: domainEntity.frontendPort || null,
      containerId: domainEntity.containerId || null,
      previewUrl: domainEntity.previewUrl || null,
      logs: domainEntity.logs || null,
      startedAt: domainEntity.startedAt || null,
      stoppedAt: domainEntity.stoppedAt || null,
    };
  }

  static toPrismaUpdate(domainEntity: BuilderPreview): {
    status?: string;
    backendPort?: number | null;
    frontendPort?: number | null;
    containerId?: string | null;
    previewUrl?: string | null;
    logs?: any | null;
    startedAt?: Date | null;
    stoppedAt?: Date | null;
  } {
    return {
      status: domainEntity.status,
      backendPort: domainEntity.backendPort || null,
      frontendPort: domainEntity.frontendPort || null,
      containerId: domainEntity.containerId || null,
      previewUrl: domainEntity.previewUrl || null,
      logs: domainEntity.logs || null,
      startedAt: domainEntity.startedAt || null,
      stoppedAt: domainEntity.stoppedAt || null,
    };
  }
}

