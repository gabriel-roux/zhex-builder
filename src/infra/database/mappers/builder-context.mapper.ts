/* eslint-disable prettier/prettier */

import { BuilderContext } from '../../../domain/entities/builder-context';
import { AgentType } from '../../../domain/value-objects/agent-type';

// Type será gerado pelo Prisma após rodar: npx prisma generate
type PrismaBuilderContext = {
  id: string;
  projectId: string;
  requirements: string | null;
  design: string | null;
  tasks: string | null;
  summary: string | null;
  architecture: string | null;
  dependencies: any;
  embeddings: any;
  tokensUsed: number;
  lastUpdateBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export class BuilderContextMapper {
  /**
   * Converte dados do Prisma para entidade de domínio
   */
  static toDomain(prismaData: PrismaBuilderContext): BuilderContext {
    return new BuilderContext(
      {
        projectId: prismaData.projectId,
        requirements: prismaData.requirements || undefined,
        design: prismaData.design || undefined,
        tasks: prismaData.tasks || undefined,
        summary: prismaData.summary || undefined,
        architecture: prismaData.architecture || undefined,
        dependencies: prismaData.dependencies as Record<string, string[]> | undefined,
        embeddings: prismaData.embeddings as Record<string, any> | undefined,
        tokensUsed: prismaData.tokensUsed,
        lastUpdateBy: prismaData.lastUpdateBy 
          ? new AgentType(prismaData.lastUpdateBy) 
          : undefined,
      },
      prismaData.id,
      prismaData.createdAt,
      prismaData.updatedAt
    );
  }

  /**
   * Converte entidade de domínio para dados do Prisma
   */
  static toPrisma(domainEntity: BuilderContext): {
    id: string;
    projectId: string;
    requirements: string | null;
    design: string | null;
    tasks: string | null;
    summary: string | null;
    architecture: string | null;
    dependencies: any | null;
    embeddings: any | null;
    tokensUsed: number;
    lastUpdateBy: string | null;
    createdAt: Date;
    updatedAt: Date;
  } {
    return {
      id: domainEntity.id,
      projectId: domainEntity.projectId,
      requirements: domainEntity.requirements || null,
      design: domainEntity.design || null,
      tasks: domainEntity.tasks || null,
      summary: domainEntity.summary || null,
      architecture: domainEntity.architecture || null,
      dependencies: domainEntity.dependencies || null,
      embeddings: domainEntity.embeddings || null,
      tokensUsed: domainEntity.tokensUsed,
      lastUpdateBy: domainEntity.lastUpdateBy || null,
      createdAt: domainEntity.createdAt,
      updatedAt: domainEntity.updatedAt,
    };
  }

  /**
   * Converte para dados de criação (sem id e timestamps)
   */
  static toPrismaCreate(domainEntity: BuilderContext): {
    projectId: string;
    requirements: string | null;
    design: string | null;
    tasks: string | null;
    summary: string | null;
    architecture: string | null;
    dependencies: any | null;
    embeddings: any | null;
    tokensUsed: number;
    lastUpdateBy: string | null;
  } {
    return {
      projectId: domainEntity.projectId,
      requirements: domainEntity.requirements || null,
      design: domainEntity.design || null,
      tasks: domainEntity.tasks || null,
      summary: domainEntity.summary || null,
      architecture: domainEntity.architecture || null,
      dependencies: domainEntity.dependencies || null,
      embeddings: domainEntity.embeddings || null,
      tokensUsed: domainEntity.tokensUsed,
      lastUpdateBy: domainEntity.lastUpdateBy || null,
    };
  }

  /**
   * Converte para dados de atualização (apenas campos mutáveis)
   */
  static toPrismaUpdate(domainEntity: BuilderContext): {
    requirements?: string | null;
    design?: string | null;
    tasks?: string | null;
    summary?: string | null;
    architecture?: string | null;
    dependencies?: any | null;
    embeddings?: any | null;
    tokensUsed?: number;
    lastUpdateBy?: string | null;
  } {
    return {
      requirements: domainEntity.requirements || null,
      design: domainEntity.design || null,
      tasks: domainEntity.tasks || null,
      summary: domainEntity.summary || null,
      architecture: domainEntity.architecture || null,
      dependencies: domainEntity.dependencies || null,
      embeddings: domainEntity.embeddings || null,
      tokensUsed: domainEntity.tokensUsed,
      lastUpdateBy: domainEntity.lastUpdateBy || null,
    };
  }
}

