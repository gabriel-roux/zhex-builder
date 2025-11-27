/* eslint-disable prettier/prettier */

import { Controller, Post, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderLogRepository } from '../../../application/repositories/builder-log.repository.interface';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { AnalyzeLogsUseCase } from '../../../application/use-cases/log-agent/analyze-logs.use-case';
import { AIAdapterFactory } from '../../../application/factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../../application/providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../../application/providers/shared-universal-prompts.provider';
import { ApplyAutoFixUseCase } from '../../../application/use-cases/autofix/apply-autofix.use-case';
import { PhysicalBuildUseCase } from '../../../application/use-cases/physical-build/physical-build.use-case';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';

@Controller('builder/projects/:projectId')
@UseGuards(JwtAuthGuard)
export class BuilderLogsController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly logRepository: IBuilderLogRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
  ) {}

  @Post('logs/analyze')
  async analyzeLogs(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ) {
    // Validar projeto pertence ao companyId
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      return {
        success: false,
        error: 'Projeto não encontrado',
      };
    }

    if (project.companyId !== user.companyId) {
      return {
        success: false,
        error: 'Projeto não pertence a esta empresa',
      };
    }

    // Buscar logs do repositório
    const logs = await this.logRepository.findByProjectId(projectId);
    const errorLogs = await this.logRepository.findErrorsByProjectId(projectId);

    // Converter logs para o formato esperado
    const logsArray = logs.map(l => {
      // Mapear source para o tipo esperado
      const sourceMap: Record<string, 'backend' | 'frontend' | 'install' | 'build' | 'system'> = {
        'backend': 'backend',
        'frontend': 'frontend',
        'install': 'install',
        'build': 'build',
        'system': 'system',
        'CodeAgent': 'build',
        'API': 'system',
        'WebSocket': 'system',
      };
      const mappedSource = sourceMap[l.source.toLowerCase()] || 'system';

      // Mapear level para o tipo esperado
      const levelMap: Record<string, 'info' | 'warn' | 'error' | 'success'> = {
        'INFO': 'info',
        'WARN': 'warn',
        'ERROR': 'error',
        'CRITICAL': 'error',
        'DEBUG': 'info',
      };
      const mappedLevel = levelMap[l.level] || 'info';

      return {
        timestamp: l.createdAt.toISOString(),
        source: mappedSource,
        level: mappedLevel,
        message: l.message,
        file: l.metadata?.filePath || undefined,
        line: l.metadata?.lineNumber || undefined,
      };
    });

    // Converter error logs para formato de errors
    const errorsArray = errorLogs.map(l => ({
      type: 'build-error' as const,
      source: l.source,
      message: l.message,
      file: l.metadata?.filePath || undefined,
      line: l.metadata?.lineNumber || undefined,
    }));

    // Criar StartPreviewUseCase primeiro
    const startPreviewUseCase = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    // Criar PhysicalBuildUseCase temporário
    const physicalBuildUseCaseTemp = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      null as any, // Será injetado depois
    );

    // Criar ApplyAutoFixUseCase
    const applyAutoFixUseCase = new ApplyAutoFixUseCase(
      this.projectRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.autoFixRepository,
      this.errorRepository,
      this.contextRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
      physicalBuildUseCaseTemp,
      startPreviewUseCase,
    );

    // Criar AnalyzeLogsUseCase com ApplyAutoFixUseCase
    const useCase = new AnalyzeLogsUseCase(
      this.projectRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.errorRepository,
      this.autoFixRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
      applyAutoFixUseCase,
    );

    return useCase.execute({
      projectId,
      logs: logsArray,
      errors: errorsArray.length > 0 ? errorsArray : undefined,
    });
  }

  @Get('errors')
  async getErrors(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ) {
    // Validar projeto pertence ao companyId
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      return {
        success: false,
        error: 'Projeto não encontrado',
      };
    }

    if (project.companyId !== user.companyId) {
      return {
        success: false,
        error: 'Projeto não pertence a esta empresa',
      };
    }

    const errors = await this.errorRepository.findByProjectId(projectId);

    return {
      success: true,
      errors: errors.map(e => ({
        id: e.id,
        type: e.type,
        message: e.message,
        filePath: e.filePath,
        lineNumber: e.lineNumber,
        columnNumber: e.columnNumber,
        solved: e.solved,
        createdAt: e.createdAt,
      })),
    };
  }

  @Get('autofix')
  async getAutofixes(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ) {
    // Validar projeto pertence ao companyId
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      return {
        success: false,
        error: 'Projeto não encontrado',
      };
    }

    if (project.companyId !== user.companyId) {
      return {
        success: false,
        error: 'Projeto não pertence a esta empresa',
      };
    }

    const autofixes = await this.autoFixRepository.findByProjectId(projectId);

    return {
      success: true,
      autofixes: autofixes.map(f => ({
        id: f.id,
        filePath: f.filePath,
        summary: f.summary,
        fixType: f.fixType,
        applied: f.applied,
        applyStatus: f.applyStatus,
        attempts: f.attempts,
        createdAt: f.createdAt,
      })),
    };
  }
}

