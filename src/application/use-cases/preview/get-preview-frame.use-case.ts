/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { GetPreviewFrameRequestDto, GetPreviewFrameResponseDto } from '../../../domain/dtos/preview.dto';
import { PreviewStatusEnum } from '../../../domain/value-objects/preview-status';

export interface GetPreviewFrameRequest extends GetPreviewFrameRequestDto {}
export interface GetPreviewFrameResponse extends GetPreviewFrameResponseDto {}

@Injectable()
export class GetPreviewFrameUseCase {
  private readonly logger = new Logger(GetPreviewFrameUseCase.name);

  constructor(private readonly previewRepository: IBuilderPreviewRepository) {}

  async execute(request: GetPreviewFrameRequest): Promise<GetPreviewFrameResponse> {
    try {
      // 1. Buscar preview
      const preview = await this.previewRepository.findByProjectId(request.projectId);
      if (!preview) {
        return {
          success: false,
          error: 'Preview não encontrado',
          message: 'Preview não está rodando. Inicie o preview primeiro.',
        };
      }

      if (preview.status !== PreviewStatusEnum.RUNNING) {
        return {
          success: false,
          error: `Preview não está rodando. Status: ${preview.status}`,
          message: `Preview está com status: ${preview.status}. Inicie o preview primeiro.`,
        };
      }

      // 2. Construir URL do iframe
      const iframeUrl = preview.frontendPort
        ? `http://localhost:${preview.frontendPort}`
        : preview.backendPort
          ? `http://localhost:${preview.backendPort}`
          : undefined;

      if (!iframeUrl) {
        return {
          success: false,
          error: 'Nenhuma porta configurada',
          message: 'Preview não tem portas configuradas',
        };
      }

      return {
        success: true,
        previewUrl: preview.previewUrl,
        iframeUrl,
        status: preview.status,
        message: 'Preview frame URL gerado com sucesso',
      };
    } catch (error: any) {
      this.logger.error(`Error getting preview frame: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao buscar preview frame',
        message: `Erro ao buscar preview frame: ${error.message}`,
      };
    }
  }
}

