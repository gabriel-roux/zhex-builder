/* eslint-disable prettier/prettier */

import { BuilderContext } from '../../domain/entities/builder-context';

export abstract class IBuilderContextRepository {
  // CRUD básico
  abstract save(context: BuilderContext): Promise<BuilderContext>;
  abstract findById(id: string): Promise<BuilderContext | null>;
  abstract update(context: BuilderContext): Promise<BuilderContext>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderContext | null>;
  abstract existsByProjectId(projectId: string): Promise<boolean>;

  // Métodos específicos
  abstract updateRequirements(
    projectId: string,
    requirements: string,
  ): Promise<BuilderContext>;

  abstract updateDesign(
    projectId: string,
    design: string,
  ): Promise<BuilderContext>;

  abstract updateTasks(
    projectId: string,
    tasks: string,
  ): Promise<BuilderContext>;

  abstract updateSummary(
    projectId: string,
    summary: string,
  ): Promise<BuilderContext>;

  abstract updateArchitecture(
    projectId: string,
    architecture: string,
  ): Promise<BuilderContext>;

  abstract addTokensUsed(
    projectId: string,
    tokens: number,
  ): Promise<BuilderContext>;
}

