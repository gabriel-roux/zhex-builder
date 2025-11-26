/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { PreviewStatusEnum } from '../../../domain/value-objects/preview-status';
import { BuilderPreview } from '../../../domain/entities/builder-preview';
import { PreviewRuntime, PreviewRuntimeConfig } from '../../../shared/utils/preview-runtime';
import { FileSystemUtils } from '../../../shared/utils/file-system-utils';
import { StartPreviewRequestDto, StartPreviewResponseDto } from '../../../domain/dtos/preview.dto';
import * as path from 'path';
import * as os from 'os';

export interface StartPreviewRequest extends StartPreviewRequestDto {}
export interface StartPreviewResponse extends StartPreviewResponseDto {}

@Injectable()
export class StartPreviewUseCase {
  private readonly logger = new Logger(StartPreviewUseCase.name);
  private readonly buildBasePath = path.join(os.tmpdir(), 'zhex', 'builder');

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
  ) {}

  async execute(request: StartPreviewRequest): Promise<StartPreviewResponse> {
    try {
      this.logger.log(`Starting preview for project: ${request.projectId}`);

      // 1. Validar projeto
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      if (project.status !== ProjectStatusEnum.COMPLETED) {
        throw new Error(`Projeto não está COMPLETED. Status atual: ${project.status}`);
      }

      // 2. Verificar se preview já existe
      let preview = await this.previewRepository.findByProjectId(request.projectId);
      if (preview && preview.status === PreviewStatusEnum.RUNNING) {
        this.logger.log(`Preview already running for project: ${request.projectId}`);
        return {
          success: true,
          previewUrl: preview.previewUrl || `/builder/preview/${request.projectId}`,
          backendPort: preview.backendPort,
          frontendPort: preview.frontendPort,
          status: preview.status,
          containerId: preview.containerId,
          message: 'Preview já está rodando',
        };
      }

      // 3. Verificar se build físico existe
      const projectPath = path.join(this.buildBasePath, request.projectId);
      const buildOutputPath = path.join(projectPath, 'build-output');
      const artifactExists = await FileSystemUtils.fileExists(path.join(buildOutputPath, 'manifest.json'));

      if (!artifactExists) {
        throw new Error('Build físico não encontrado. Execute PhysicalBuildUseCase primeiro.');
      }

      // 4. Criar ou atualizar preview
      if (!preview) {
        preview = BuilderPreview.create(request.projectId);
      }

      preview.markAsStarted();
      preview = await this.previewRepository.save(preview);

      // 5. Iniciar runtime
      this.logger.log('Starting preview runtime...');
      const runtimeConfig: PreviewRuntimeConfig = {
        projectId: request.projectId,
        projectPath,
        backendPort: request.backendPort,
        frontendPort: request.frontendPort,
      };

      const runtimeResult = await PreviewRuntime.start(runtimeConfig);

      if (!runtimeResult.success) {
        preview.markAsFailed();
        await this.previewRepository.update(preview);
        throw new Error(`Failed to start preview runtime: ${runtimeResult.error}`);
      }

      // 6. Atualizar preview com informações do runtime
      preview.containerId = runtimeResult.containerId;
      preview.backendPort = runtimeResult.backendPort;
      preview.frontendPort = runtimeResult.frontendPort;
      preview.previewUrl = `/builder/preview/${request.projectId}`;
      preview.markAsRunning();

      // Adicionar log inicial
      preview.addLog({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'info',
        message: `Preview started. Backend: ${runtimeResult.backendPort || 'N/A'}, Frontend: ${runtimeResult.frontendPort || 'N/A'}`,
      });

      preview = await this.previewRepository.update(preview);

      this.logger.log(`Preview started successfully. Container ID: ${runtimeResult.containerId}`);

      // 7. Disparar evento preview.started
      this.logger.log(`📢 Event: preview.started dispatched for project: ${request.projectId}`);

      // 8. Retornar resposta
      return {
        success: true,
        previewUrl: preview.previewUrl,
        backendPort: preview.backendPort,
        frontendPort: preview.frontendPort,
        status: preview.status,
        containerId: preview.containerId,
        message: `Preview iniciado com sucesso! Backend: ${preview.backendPort || 'N/A'}, Frontend: ${preview.frontendPort || 'N/A'}`,
      };
    } catch (error: any) {
      this.logger.error(`Error starting preview: ${error.message}`, error.stack);

      // Marcar preview como failed se existir
      try {
        const preview = await this.previewRepository.findByProjectId(request.projectId);
        if (preview) {
          preview.markAsFailed();
          await this.previewRepository.update(preview);
        }
      } catch {
        // Ignore
      }

      return {
        success: false,
        error: error.message || 'Erro ao iniciar preview',
        message: `Erro ao iniciar preview: ${error.message}`,
      };
    }
  }
}

