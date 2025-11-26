/* eslint-disable prettier/prettier */

import { BuilderFile } from '../../../domain/entities/builder-file';
import { FilePath } from '../../../domain/value-objects/file-path';
import { AgentType } from '../../../domain/value-objects/agent-type';
import { FileStatus } from '../../../domain/value-objects/file-status';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderFile = {
  id: string;
  projectId: string;
  path: string;
  name: string;
  extension: string;
  size: number;
  content: string;
  encoding: string;
  generatedBy: string;
  lastEditBy: string | null;
  isGenerated: boolean;
  status: string;
  lastErrorId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export class BuilderFileMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderFile): BuilderFile {
    const file = new BuilderFile(
      {
        projectId: prismaData.projectId,
        path: new FilePath(prismaData.path),
        content: prismaData.content,
        generatedBy: new AgentType(prismaData.generatedBy),
        lastEditBy: prismaData.lastEditBy 
          ? new AgentType(prismaData.lastEditBy) 
          : undefined,
        isGenerated: prismaData.isGenerated,
        status: new FileStatus(prismaData.status),
        encoding: prismaData.encoding,
      },
      prismaData.id,
      prismaData.createdAt,
      prismaData.updatedAt
    );

    // Set lastErrorId if exists
    if (prismaData.lastErrorId) {
      file.lastErrorId = prismaData.lastErrorId;
    }

    return file;
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderFile): {
    id: string;
    projectId: string;
    path: string;
    name: string;
    extension: string;
    size: number;
    content: string;
    encoding: string;
    generatedBy: string;
    lastEditBy: string | null;
    isGenerated: boolean;
    status: string;
    lastErrorId: string | null;
    createdAt: Date;
    updatedAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      path: domainEntity.path,
      name: domainEntity.name, // Computado do path
      extension: domainEntity.extension, // Computado do path
      size: domainEntity.size, // Computado do content
      content: domainEntity.content,
      encoding: domainEntity.encoding,
      generatedBy: domainEntity.generatedBy,
      lastEditBy: domainEntity.lastEditBy || null,
      isGenerated: domainEntity.isGenerated,
      status: domainEntity.status,
      lastErrorId: domainEntity.lastErrorId || null,
      createdAt: domainEntity.createdAt,
      updatedAt: domainEntity.updatedAt,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamps)
   */
  static toPrismaCreate(domainEntity: BuilderFile): {
    projectId: string;
    path: string;
    name: string;
    extension: string;
    size: number;
    content: string;
    encoding: string;
    generatedBy: string;
    lastEditBy: string | null;
    isGenerated: boolean;
    status: string;
    lastErrorId: string | null;
  } {
    return {
      projectId: domainEntity.projectId,
      path: domainEntity.path,
      name: domainEntity.name, // Computado do path
      extension: domainEntity.extension, // Computado do path
      size: domainEntity.size, // Computado do content
      content: domainEntity.content,
      encoding: domainEntity.encoding,
      generatedBy: domainEntity.generatedBy,
      lastEditBy: domainEntity.lastEditBy || null,
      isGenerated: domainEntity.isGenerated,
      status: domainEntity.status,
      lastErrorId: domainEntity.lastErrorId || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderFile): {
    path?: string;
    name?: string;
    extension?: string;
    size?: number;
    content?: string;
    encoding?: string;
    lastEditBy?: string | null;
    isGenerated?: boolean;
    status?: string;
    lastErrorId?: string | null;
  } {
    return {
      path: domainEntity.path,
      name: domainEntity.name, // Computado do path
      extension: domainEntity.extension, // Computado do path
      size: domainEntity.size, // Computado do content
      content: domainEntity.content,
      encoding: domainEntity.encoding,
      lastEditBy: domainEntity.lastEditBy || null,
      isGenerated: domainEntity.isGenerated,
      status: domainEntity.status,
      lastErrorId: domainEntity.lastErrorId || null,
    };
  }
}

