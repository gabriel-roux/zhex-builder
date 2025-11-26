/* eslint-disable prettier/prettier */

import { BuilderProject } from '../../domain/entities/builder-project';
import { ProjectStatusEnum } from '../../domain/value-objects/project-status';
import { StackTypeEnum } from '../../domain/value-objects/stack-type';

export abstract class IBuilderProjectRepository {
  // CRUD básico
  abstract save(project: BuilderProject): Promise<BuilderProject>;
  abstract findById(id: string): Promise<BuilderProject | null>;
  abstract update(project: BuilderProject): Promise<BuilderProject>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Company
  abstract findByCompanyId(companyId: string): Promise<BuilderProject[]>;
  abstract findActiveByCompanyId(companyId: string): Promise<BuilderProject[]>;
  abstract findArchivedByCompanyId(companyId: string): Promise<BuilderProject[]>;
  abstract countByCompanyId(companyId: string): Promise<number>;

  // Busca por Status
  abstract findByStatus(status: ProjectStatusEnum | string): Promise<BuilderProject[]>;
  abstract findByStatusAndCompanyId(
    companyId: string,
    status: ProjectStatusEnum | string,
  ): Promise<BuilderProject[]>;

  // Busca por Stack Type
  abstract findByStackType(stackType: StackTypeEnum | string): Promise<BuilderProject[]>;
  abstract findByStackTypeAndCompanyId(
    companyId: string,
    stackType: StackTypeEnum | string,
  ): Promise<BuilderProject[]>;

  // Paginação
  abstract findWithPagination(
    companyId: string,
    page: number,
    limit: number,
    status?: ProjectStatusEnum | string,
    stackType?: StackTypeEnum | string,
    search?: string,
  ): Promise<{
    projects: BuilderProject[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>;

  // Busca e filtros
  abstract searchProjects(
    companyId: string,
    query: string,
    limit?: number,
  ): Promise<BuilderProject[]>;

  // Métodos de arquivamento
  abstract archive(id: string): Promise<void>;
  abstract unarchive(id: string): Promise<void>;
}

