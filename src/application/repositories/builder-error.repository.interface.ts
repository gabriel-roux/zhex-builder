/* eslint-disable prettier/prettier */

import { BuilderError } from '../../domain/entities/builder-error';
import { ErrorTypeEnum } from '../../domain/value-objects/error-type';

export abstract class IBuilderErrorRepository {
  // CRUD básico
  abstract save(error: BuilderError): Promise<BuilderError>;
  abstract findById(id: string): Promise<BuilderError | null>;
  abstract update(error: BuilderError): Promise<BuilderError>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderError[]>;
  abstract countByProjectId(projectId: string): Promise<number>;
  abstract findUnsolvedByProjectId(projectId: string): Promise<BuilderError[]>;

  // Busca por Type
  abstract findByType(projectId: string, type: ErrorTypeEnum | string): Promise<BuilderError[]>;

  // Busca por File
  abstract findByFilePath(projectId: string, filePath: string): Promise<BuilderError[]>;

  // Busca por AgentRun
  abstract findByAgentRunId(agentRunId: string): Promise<BuilderError[]>;
}

