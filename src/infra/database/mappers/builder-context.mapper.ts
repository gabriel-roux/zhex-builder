/* eslint-disable prettier/prettier */

import { BuilderContext } from '../../../domain/entities/builder-context';
import { AgentType } from '../../../domain/value-objects/agent-type';

// Type será gerado pelo Prisma após rodar: npx prisma generate
// Usando Partial para engineeringPlan pois pode não estar presente em registros antigos
type PrismaBuilderContext = {
  id: string;
  projectId: string;
  requirements: string | null;
  design: string | null;
  tasks: string | null;
  summary: string | null;
  architecture: string | null;
  engineeringPlan?: string | null; // Opcional para compatibilidade com registros antigos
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
  static toDomain(data: PrismaBuilderContext | any): BuilderContext {
    // Aceitar dados do Prisma mesmo que o tipo TypeScript ainda não tenha engineeringPlan
    return new BuilderContext(
      {
        projectId: data.projectId,
        requirements: data.requirements || undefined,
        design: data.design || undefined,
        tasks: data.tasks || undefined,
        summary: data.summary || undefined,
        architecture: data.architecture || undefined,
        engineeringPlan: data.engineeringPlan || undefined, // Campo pode não estar no tipo ainda
        dependencies: data.dependencies as Record<string, string[]> | undefined,
        embeddings: data.embeddings as Record<string, any> | undefined,
        tokensUsed: data.tokensUsed,
        lastUpdateBy: data.lastUpdateBy 
          ? new AgentType(data.lastUpdateBy) 
          : undefined,
      },
      data.id,
      data.createdAt,
      data.updatedAt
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
    engineeringPlan: string | null;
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
      engineeringPlan: domainEntity.engineeringPlan || null,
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
    engineeringPlan: string | null;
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
      engineeringPlan: domainEntity.engineeringPlan || null,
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
    engineeringPlan?: string | null;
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
      engineeringPlan: domainEntity.engineeringPlan || null,
      dependencies: domainEntity.dependencies || null,
      embeddings: domainEntity.embeddings || null,
      tokensUsed: domainEntity.tokensUsed,
      lastUpdateBy: domainEntity.lastUpdateBy || null,
    };
  }
}

