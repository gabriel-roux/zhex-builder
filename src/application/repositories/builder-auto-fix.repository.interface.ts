/* eslint-disable prettier/prettier */

import { BuilderAutoFix } from '../../domain/entities/builder-auto-fix';
import { AutoFixTypeEnum } from '../../domain/value-objects/auto-fix-type';

export abstract class IBuilderAutoFixRepository {
  // CRUD básico
  abstract save(autoFix: BuilderAutoFix): Promise<BuilderAutoFix>;
  abstract findById(id: string): Promise<BuilderAutoFix | null>;
  abstract update(autoFix: BuilderAutoFix): Promise<BuilderAutoFix>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderAutoFix[]>;
  abstract countByProjectId(projectId: string): Promise<number>;
  abstract findUnappliedByProjectId(projectId: string): Promise<BuilderAutoFix[]>;

  // Busca por Error
  abstract findByErrorId(errorId: string): Promise<BuilderAutoFix[]>;

  // Busca por File
  abstract findByFilePath(projectId: string, filePath: string): Promise<BuilderAutoFix[]>;

  // Busca por Type
  abstract findByType(projectId: string, type: AutoFixTypeEnum | string): Promise<BuilderAutoFix[]>;
}

