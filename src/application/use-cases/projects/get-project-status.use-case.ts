    /* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderPreviewRepository } from '../../repositories/builder-preview.repository.interface';
import { IBuilderErrorRepository } from '../../repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../repositories/builder-auto-fix.repository.interface';
import { GetProjectStatusRequestDto, GetProjectStatusResponseDto } from '../../../domain/dtos/status.dto';

export interface GetProjectStatusRequest extends GetProjectStatusRequestDto {
  companyId: string;
}

export interface GetProjectStatusResponse extends GetProjectStatusResponseDto {}

@Injectable()
export class GetProjectStatusUseCase {
  private readonly logger = new Logger(GetProjectStatusUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
  ) {}

  async execute(request: GetProjectStatusRequest): Promise<GetProjectStatusResponse> {
    try {
      this.logger.log(`Getting project status: ${request.projectId}`);

      // 1. Validar projeto existe e pertence ao companyId
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      if (project.companyId !== request.companyId) {
        throw new Error('Projeto não pertence a esta empresa');
      }

      // 2. Buscar snapshot ativo
      const snapshots = await this.snapshotRepository.findByProjectId(request.projectId);
      const activeSnapshot = snapshots.find(s => s.isActive);

      // 3. Buscar último agent run
      const agentRuns = await this.agentRunRepository.findByProjectId(request.projectId);
      const currentRun = agentRuns
        .filter(r => r.status === 'RUNNING' || r.status === 'PENDING')
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];

      // 4. Buscar preview
      const preview = await this.previewRepository.findByProjectId(request.projectId);

      // 5. Buscar erros
      const errors = await this.errorRepository.findByProjectId(request.projectId);
      const unsolvedErrors = errors.filter(e => !e.solved);

      // 6. Buscar autofixes
      const autofixes = await this.autoFixRepository.findByProjectId(request.projectId);
      const pendingAutofixes = autofixes.filter(f => !f.applied);
      const appliedAutofixes = autofixes.filter(f => f.applied);

      // 7. Determinar fase baseada no status
      const phase = this.determinePhase(project.status);

      // 8. Retornar status consolidado
      return {
        success: true,
        status: {
          projectId: project.id,
          phase,
          progress: project.progress,
          currentAgent: currentRun ? {
            id: currentRun.id,
            runId: currentRun.runId,
            agentType: currentRun.agentType,
            status: currentRun.status,
          } : undefined,
          preview: preview ? {
            status: preview.status,
            backendPort: preview.backendPort,
            frontendPort: preview.frontendPort,
            previewUrl: preview.previewUrl,
          } : undefined,
          errors: {
            total: errors.length,
            unsolved: unsolvedErrors.length,
          },
          autofix: {
            total: autofixes.length,
            pending: pendingAutofixes.length,
            applied: appliedAutofixes.length,
          },
          snapshot: activeSnapshot ? {
            id: activeSnapshot.id,
            version: activeSnapshot.version,
            name: activeSnapshot.name,
          } : undefined,
        },
      };
    } catch (error: any) {
      this.logger.error(`Error getting project status: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao buscar status do projeto',
      };
    }
  }

  private determinePhase(status: string): string {
    const statusMap: Record<string, string> = {
      PLANNING: 'interview',
      DESIGNING: 'planning',
      CODING_PREP: 'engineering',
      CODING: 'code_generation',
      TESTING: 'testing',
      REVIEWING: 'review',
      DEPLOYING: 'deploying',
      COMPLETED: 'completed',
      PAUSED: 'paused',
      ERROR: 'error',
    };

    return statusMap[status] || 'unknown';
  }
}

