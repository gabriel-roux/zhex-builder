/* eslint-disable prettier/prettier */

import { BuilderPreview } from '../../domain/entities/builder-preview';

export abstract class IBuilderPreviewRepository {
  // CRUD básico
  abstract save(preview: BuilderPreview): Promise<BuilderPreview>;
  abstract findById(id: string): Promise<BuilderPreview | null>;
  abstract update(preview: BuilderPreview): Promise<BuilderPreview>;
  abstract delete(id: string): Promise<void>;
  abstract existsById(id: string): Promise<boolean>;

  // Busca por Project
  abstract findByProjectId(projectId: string): Promise<BuilderPreview | null>;
  abstract existsByProjectId(projectId: string): Promise<boolean>;
}

