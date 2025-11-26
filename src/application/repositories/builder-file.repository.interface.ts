/* eslint-disable prettier/prettier */

import { BuilderFile } from '../../domain/entities/builder-file';
import { FileStatusEnum } from '../../domain/value-objects/file-status';
import { AgentTypeEnum } from '../../domain/value-objects/agent-type';

export abstract class IBuilderFileRepository {
  // CRUD básico
  abstract save(file: BuilderFile): Promise<BuilderFile>;
  abstract findById(id: string): Promise<BuilderFile | null>;
  abstract update(file: BuilderFile): Promise<BuilderFile>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderFile[]>;
  abstract countByProjectId(projectId: string): Promise<number>;

  // Busca por Path
  abstract findByPath(projectId: string, path: string): Promise<BuilderFile | null>;
  abstract existsByPath(projectId: string, path: string): Promise<boolean>;

  // Busca por Status
  abstract findByStatus(
    projectId: string,
    status: FileStatusEnum | string,
  ): Promise<BuilderFile[]>;

  // Busca por Agent
  abstract findByGeneratedBy(
    projectId: string,
    agentType: AgentTypeEnum | string,
  ): Promise<BuilderFile[]>;

  // Busca por Diretório
  abstract findByDirectory(
    projectId: string,
    directory: string,
  ): Promise<BuilderFile[]>;

  // Busca por Extensão
  abstract findByExtension(
    projectId: string,
    extension: string,
  ): Promise<BuilderFile[]>;

  // Árvore de arquivos
  abstract getFileTree(projectId: string): Promise<{
    path: string;
    name: string;
    extension: string;
    size: number;
    status: string;
    isGenerated: boolean;
  }[]>;

  // Métodos de atualização
  abstract updateContent(
    projectId: string,
    path: string,
    content: string,
  ): Promise<BuilderFile>;

  abstract updateStatus(
    projectId: string,
    path: string,
    status: FileStatusEnum | string,
  ): Promise<BuilderFile>;

  // Busca e filtros
  abstract searchFiles(
    projectId: string,
    query: string,
    limit?: number,
  ): Promise<BuilderFile[]>;
}

