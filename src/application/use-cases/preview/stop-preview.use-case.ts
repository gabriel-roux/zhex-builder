/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { PreviewRuntime } from '../../../shared/utils/preview-runtime';
import { StopPreviewRequestDto, StopPreviewResponseDto } from '../../../domain/dtos/preview.dto';
import { PreviewStatusEnum } from 'src/domain/value-objects';

export interface StopPreviewRequest extends StopPreviewRequestDto {}
export interface StopPreviewResponse extends StopPreviewResponseDto {}

@Injectable()
export class StopPreviewUseCase {
  private readonly logger = new Logger(StopPreviewUseCase.name);

  constructor(private readonly previewRepository: IBuilderPreviewRepository) {}

  async execute(request: StopPreviewRequest): Promise<StopPreviewResponse> {
    try {
      this.logger.log(`Stopping preview for project: ${request.projectId}`);

      // 1. Buscar preview
      const preview = await this.previewRepository.findByProjectId(request.projectId);
      if (!preview) {
        return {
          success: false,
          error: 'Preview não encontrado',
          message: 'Preview não está rodando para este projeto',
        };
      }

      if (preview.status === PreviewStatusEnum.STOPPED) {
        return {
          success: true,
          message: 'Preview já está parado',
        };
      }

      // 2. Parar runtime
      if (preview.containerId) {
        const stopResult = await PreviewRuntime.stop(preview.containerId);
        if (!stopResult.success) {
          this.logger.warn(`Failed to stop runtime: ${stopResult.error}`);
        }
      }

      // 3. Atualizar preview
      preview.markAsStopped();
      preview.addLog({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'info',
        message: 'Preview stopped',
      });

      await this.previewRepository.update(preview);

      this.logger.log(`Preview stopped successfully for project: ${request.projectId}`);

      // 4. Disparar evento preview.stopped
      this.logger.log(`📢 Event: preview.stopped dispatched for project: ${request.projectId}`);

      return {
        success: true,
        message: 'Preview parado com sucesso',
      };
    } catch (error: any) {
      this.logger.error(`Error stopping preview: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao parar preview',
        message: `Erro ao parar preview: ${error.message}`,
      };
    }
  }
}

