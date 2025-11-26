/* eslint-disable prettier/prettier */

import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderSnapshot = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  version: string;
  fileTree: any;
  context: any | null;
  agentState: any | null;
  filesCount: number;
  linesOfCode: number;
  tokensUsed: number;
  isActive: boolean;
  createdAt: Date;
  createdBy: string;
};

export class BuilderSnapshotMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderSnapshot): BuilderSnapshot {
    return new BuilderSnapshot(
      {
        projectId: prismaData.projectId,
        name: prismaData.name,
        description: prismaData.description || undefined,
        version: prismaData.version,
        fileTree: prismaData.fileTree as Record<string, any>,
        context: prismaData.context as Record<string, any> | undefined,
        agentState: prismaData.agentState as Record<string, any> | undefined,
        filesCount: prismaData.filesCount,
        linesOfCode: prismaData.linesOfCode,
        tokensUsed: prismaData.tokensUsed,
        isActive: prismaData.isActive,
        createdBy: prismaData.createdBy,
      },
      prismaData.id,
      prismaData.createdAt
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderSnapshot): {
    id: string;
    projectId: string;
    name: string;
    description: string | null;
    version: string;
    fileTree: any;
    context: any | null;
    agentState: any | null;
    filesCount: number;
    linesOfCode: number;
    tokensUsed: number;
    isActive: boolean;
    createdAt: Date;
    createdBy: string;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      name: domainEntity.name,
      description: domainEntity.description || null,
      version: domainEntity.version,
      fileTree: domainEntity.fileTree,
      context: domainEntity.context || null,
      agentState: domainEntity.agentState || null,
      filesCount: domainEntity.filesCount,
      linesOfCode: domainEntity.linesOfCode,
      tokensUsed: domainEntity.tokensUsed,
      isActive: domainEntity.isActive,
      createdAt: domainEntity.createdAt,
      createdBy: domainEntity.createdBy,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamp)
   */
  static toPrismaCreate(domainEntity: BuilderSnapshot): {
    projectId: string;
    name: string;
    description: string | null;
    version: string;
    fileTree: any;
    context: any | null;
    agentState: any | null;
    filesCount: number;
    linesOfCode: number;
    tokensUsed: number;
    isActive: boolean;
    createdBy: string;
  } {
    return {
      projectId: domainEntity.projectId,
      name: domainEntity.name,
      description: domainEntity.description || null,
      version: domainEntity.version,
      fileTree: domainEntity.fileTree,
      context: domainEntity.context || null,
      agentState: domainEntity.agentState || null,
      filesCount: domainEntity.filesCount,
      linesOfCode: domainEntity.linesOfCode,
      tokensUsed: domainEntity.tokensUsed,
      isActive: domainEntity.isActive,
      createdBy: domainEntity.createdBy,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderSnapshot): {
    name?: string;
    description?: string | null;
    version?: string;
    fileTree?: any;
    context?: any | null;
    agentState?: any | null;
    filesCount?: number;
    linesOfCode?: number;
    tokensUsed?: number;
    isActive?: boolean;
  } {
    return {
      name: domainEntity.name,
      description: domainEntity.description || null,
      version: domainEntity.version,
      fileTree: domainEntity.fileTree,
      context: domainEntity.context || null,
      agentState: domainEntity.agentState || null,
      filesCount: domainEntity.filesCount,
      linesOfCode: domainEntity.linesOfCode,
      tokensUsed: domainEntity.tokensUsed,
      isActive: domainEntity.isActive,
    };
  }
}

