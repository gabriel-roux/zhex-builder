/* eslint-disable prettier/prettier */

import { BuilderProject } from '../../../domain/entities/builder-project';
import { ProjectName } from '../../../domain/value-objects/project-name';
import { StackType } from '../../../domain/value-objects/stack-type';
import { ProjectStatus } from '../../../domain/value-objects/project-status';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderProject = {
  id: string;
  name: string;
  description: string | null;
  prompt: string;
  companyId: string;
  stackType: string;
  framework: string;
  language: string;
  status: string;
  progress: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export class BuilderProjectMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderProject): BuilderProject {
    return new BuilderProject(
      {
        name: new ProjectName(prismaData.name),
        description: prismaData.description || undefined,
        prompt: prismaData.prompt,
        companyId: prismaData.companyId,
        stackType: new StackType(prismaData.stackType),
        framework: prismaData.framework,
        language: prismaData.language,
        status: new ProjectStatus(prismaData.status),
        progress: prismaData.progress,
        archivedAt: prismaData.archivedAt || undefined,
      },
      prismaData.id,
      prismaData.createdAt,
      prismaData.updatedAt
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderProject): {
    id: string;
    name: string;
    description: string | null;
    prompt: string;
    companyId: string;
    stackType: string;
    framework: string;
    language: string;
    status: string;
    progress: number;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  } {
    return {
      id: domainEntity.id,
      name: domainEntity.name,
      description: domainEntity.description || null,
      prompt: domainEntity.prompt,
      companyId: domainEntity.companyId,
      stackType: domainEntity.stackType,
      framework: domainEntity.framework,
      language: domainEntity.language,
      status: domainEntity.status,
      progress: domainEntity.progress,
      archivedAt: domainEntity.archivedAt || null,
      createdAt: domainEntity.createdAt,
      updatedAt: domainEntity.updatedAt,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamps)
   */
  static toPrismaCreate(domainEntity: BuilderProject): {
    name: string;
    description: string | null;
    prompt: string;
    companyId: string;
    stackType: string;
    framework: string;
    language: string;
    status: string;
    progress: number;
    archivedAt: Date | null;
  } {
    return {
      name: domainEntity.name,
      description: domainEntity.description || null,
      prompt: domainEntity.prompt,
      companyId: domainEntity.companyId,
      stackType: domainEntity.stackType,
      framework: domainEntity.framework,
      language: domainEntity.language,
      status: domainEntity.status,
      progress: domainEntity.progress,
      archivedAt: domainEntity.archivedAt || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderProject): {
    name?: string;
    description?: string | null;
    prompt?: string;
    stackType?: string;
    framework?: string;
    language?: string;
    status?: string;
    progress?: number;
    archivedAt?: Date | null;
  } {
    return {
      name: domainEntity.name,
      description: domainEntity.description || null,
      prompt: domainEntity.prompt,
      stackType: domainEntity.stackType,
      framework: domainEntity.framework,
      language: domainEntity.language,
      status: domainEntity.status,
      progress: domainEntity.progress,
      archivedAt: domainEntity.archivedAt || null,
    };
  }
}

