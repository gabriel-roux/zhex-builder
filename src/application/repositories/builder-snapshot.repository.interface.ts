/* eslint-disable prettier/prettier */

import { BuilderSnapshot } from '../../domain/entities/builder-snapshot';

export abstract class IBuilderSnapshotRepository {
  // CRUD básico
  abstract save(snapshot: BuilderSnapshot): Promise<BuilderSnapshot>;
  abstract findById(id: string): Promise<BuilderSnapshot | null>;
  abstract update(snapshot: BuilderSnapshot): Promise<BuilderSnapshot>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderSnapshot[]>;
  abstract countByProjectId(projectId: string): Promise<number>;

  // Busca por Version
  abstract findByVersion(
    projectId: string,
    version: string,
  ): Promise<BuilderSnapshot | null>;

  // Busca snapshots ativos
  abstract findActiveByProjectId(projectId: string): Promise<BuilderSnapshot[]>;
  abstract findActiveSnapshot(projectId: string): Promise<BuilderSnapshot | null>;

  // Busca snapshots inativos
  abstract findInactiveByProjectId(projectId: string): Promise<BuilderSnapshot[]>;

  // Busca por criador
  abstract findByCreatedBy(
    projectId: string,
    createdBy: string,
  ): Promise<BuilderSnapshot[]>;

  // Busca mais recente
  abstract findLatestByProjectId(projectId: string): Promise<BuilderSnapshot | null>;
  abstract findLatestByVersion(projectId: string): Promise<BuilderSnapshot | null>;

  // Métodos de ativação
  abstract activate(id: string): Promise<void>;
  abstract deactivate(id: string): Promise<void>;
  abstract deactivateAllByProjectId(projectId: string): Promise<void>;

  // Paginação
  abstract findWithPagination(
    projectId: string,
    page: number,
    limit: number,
    isActive?: boolean,
  ): Promise<{
    snapshots: BuilderSnapshot[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>;

  // Busca e filtros
  abstract searchSnapshots(
    projectId: string,
    query: string,
    limit?: number,
  ): Promise<BuilderSnapshot[]>;
}

