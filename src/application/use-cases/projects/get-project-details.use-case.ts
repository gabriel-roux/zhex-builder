/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { StartPreviewUseCase } from '../preview/start-preview.use-case';

export interface GetProjectDetailsRequest {
  projectId: string;
  companyId: string;
  autoStartPreview?: boolean;
}

export interface GetProjectDetailsResponse {
  success: boolean;
  project?: {
    id: string;
    name: string;
    description?: string;
    prompt: string;
    companyId: string;
    stackType: string;
    framework: string;
    language: string;
    status: string;
    progress: number;
    createdAt: Date;
    updatedAt: Date;
  };
  context?: {
    id: string;
    projectId: string;
    requirements?: string;
    design?: string;
    tasks?: string;
    architecture?: string;
    summary?: string;
    engineeringPlan?: string;
  };
  snapshots?: Array<{
    id: string;
    version: string;
    name: string;
    isActive: boolean;
    createdAt: Date;
  }>;
  preview?: {
    id: string;
    status: string;
    backendPort?: number;
    frontendPort?: number;
    previewUrl?: string;
    startedAt?: Date;
  };
  lastAgentRun?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    startedAt: Date;
  };
  error?: string;
}

@Injectable()
export class GetProjectDetailsUseCase {
  private readonly logger = new Logger(GetProjectDetailsUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly startPreviewUseCase: StartPreviewUseCase,
  ) {}

  async execute(request: GetProjectDetailsRequest): Promise<GetProjectDetailsResponse> {
    try {
      this.logger.log(`Getting project details: ${request.projectId}`);

      // 1. Validar projeto existe e pertence ao companyId
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      if (project.companyId !== request.companyId) {
        throw new Error('Projeto não pertence a esta empresa');
      }

      // 2. Buscar contexto
      const context = await this.contextRepository.findByProjectId(request.projectId);

      // 3. Buscar snapshots
      const snapshots = await this.snapshotRepository.findByProjectId(request.projectId);
      const activeSnapshot = snapshots.find(s => s.isActive);

      // 4. Buscar preview
      let preview = await this.previewRepository.findByProjectId(request.projectId);

      // 5. Auto-start preview se necessário
      if (request.autoStartPreview && !preview && project.status === 'COMPLETED') {
        this.logger.log('Auto-starting preview for completed project...');
        try {
          const previewResult = await this.startPreviewUseCase.execute({
            projectId: request.projectId,
          });
          if (previewResult.success) {
            preview = await this.previewRepository.findByProjectId(request.projectId);
          }
        } catch (error: any) {
          this.logger.warn(`Failed to auto-start preview: ${error.message}`);
        }
      }

      // 6. Buscar último agent run
      const agentRuns = await this.agentRunRepository.findByProjectId(request.projectId);
      const lastAgentRun = agentRuns.sort((a, b) => 
        b.startedAt.getTime() - a.startedAt.getTime()
      )[0];

      // 7. Retornar resposta completa
      return {
        success: true,
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          prompt: project.prompt,
          companyId: project.companyId,
          stackType: project.stackType,
          framework: project.framework,
          language: project.language,
          status: project.status,
          progress: project.progress,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
        context: context ? {
          id: context.id,
          projectId: context.projectId,
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          architecture: context.architecture,
          summary: context.summary,
          engineeringPlan: context.engineeringPlan,
        } : undefined,
        snapshots: snapshots.map(s => ({
          id: s.id,
          version: s.version,
          name: s.name,
          isActive: s.isActive,
          createdAt: s.createdAt,
        })),
        preview: preview ? {
          id: preview.id,
          status: preview.status,
          backendPort: preview.backendPort,
          frontendPort: preview.frontendPort,
          previewUrl: preview.previewUrl,
          startedAt: preview.startedAt,
        } : undefined,
        lastAgentRun: lastAgentRun ? {
          id: lastAgentRun.id,
          runId: lastAgentRun.runId,
          agentType: lastAgentRun.agentType,
          status: lastAgentRun.status,
          startedAt: lastAgentRun.startedAt,
        } : undefined,
      };
    } catch (error: any) {
      this.logger.error(`Error getting project details: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao buscar detalhes do projeto',
      };
    }
  }
}

