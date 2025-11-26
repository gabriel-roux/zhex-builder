/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { GetPreviewLogsRequestDto, GetPreviewLogsResponseDto } from '../../../domain/dtos/preview.dto';

export interface GetPreviewLogsRequest extends GetPreviewLogsRequestDto {}
export interface GetPreviewLogsResponse extends GetPreviewLogsResponseDto {}

@Injectable()
export class GetPreviewLogsUseCase {
  private readonly logger = new Logger(GetPreviewLogsUseCase.name);

  constructor(private readonly previewRepository: IBuilderPreviewRepository) {}

  async execute(request: GetPreviewLogsRequest): Promise<GetPreviewLogsResponse> {
    try {
      // 1. Buscar preview
      const preview = await this.previewRepository.findByProjectId(request.projectId);
      if (!preview) {
        return {
          success: false,
          error: 'Preview não encontrado',
          message: 'Preview não está rodando para este projeto',
        };
      }

      // 2. Retornar logs
      const logs = preview.logs || [];
      const limit = request.limit || 100;
      const limitedLogs = logs.slice(-limit);

      return {
        success: true,
        logs: limitedLogs,
        message: `${limitedLogs.length} logs retornados`,
      };
    } catch (error: any) {
      this.logger.error(`Error getting preview logs: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao buscar logs do preview',
        message: `Erro ao buscar logs: ${error.message}`,
      };
    }
  }
}

