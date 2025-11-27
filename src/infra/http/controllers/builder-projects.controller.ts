/* eslint-disable prettier/prettier */

import { Controller, Post, Get, Param, Body, UseGuards, Res } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderConversationRepository } from '../../../application/repositories/builder-conversation.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';
import { CreateProjectUseCase } from '../../../application/use-cases/projects/create-project.use-case';
import { GetProjectDetailsUseCase } from '../../../application/use-cases/projects/get-project-details.use-case';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { CreateProjectRequestDto } from '../../../domain/dtos/builder-project.dto';
import { PhysicalBuildUseCase } from '../../../application/use-cases/physical-build/physical-build.use-case';
import { AnalyzeLogsUseCase } from '../../../application/use-cases/log-agent/analyze-logs.use-case';
import { ApplyAutoFixUseCase } from '../../../application/use-cases/autofix/apply-autofix.use-case';
import { AIAdapterFactory } from '../../../application/factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../../application/providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../../application/providers/shared-universal-prompts.provider';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { IBuilderLogRepository } from '../../../application/repositories/builder-log.repository.interface';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

@Controller('builder/projects')
@UseGuards(JwtAuthGuard)
export class BuilderProjectsController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly logRepository: IBuilderLogRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
  ) {}

  @Post()
  async create(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: CreateProjectRequestDto,
  ) {
    if (!user.companyId) {
      return {
        success: false,
        error: 'Usuário não possui companyId associado',
      };
    }

    const useCase = new CreateProjectUseCase(
      this.projectRepository,
      this.contextRepository,
      this.conversationRepository,
      this.snapshotRepository,
      this.agentRunRepository,
    );

    return useCase.execute({
      ...dto,
      companyId: user.companyId,
    });
  }

  @Get()
  async list(@CurrentUser() user: JwtUserPayload) {
    if (!user.companyId) {
      return {
        success: false,
        error: 'Usuário não possui companyId associado',
      };
    }

    const projects = await this.projectRepository.findByCompanyId(user.companyId);

    return {
      success: true,
      projects: projects.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        prompt: p.prompt,
        companyId: p.companyId,
        stackType: p.stackType,
        framework: p.framework,
        language: p.language,
        status: p.status,
        progress: p.progress,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
    };
  }

  @Get(':projectId')
  async getDetails(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ) {
    if (!user.companyId) {
      return {
        success: false,
        error: 'Usuário não possui companyId associado',
      };
    }

    // Verificar se projeto pertence ao companyId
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

    const startPreviewUseCase = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    const useCase = new GetProjectDetailsUseCase(
      this.projectRepository,
      this.contextRepository,
      this.snapshotRepository,
      this.previewRepository,
      this.agentRunRepository,
      startPreviewUseCase,
    );

    return useCase.execute({
      projectId,
      companyId: user.companyId,
      autoStartPreview: true,
    });
  }

  @Get(':projectId/download')
  async download(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
    @Res() res: Response,
  ) {
    if (!user.companyId) {
      return res.status(400).json({
        success: false,
        error: 'Usuário não possui companyId associado',
      });
    }

    // Validar projeto pertence ao companyId
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Projeto não encontrado',
      });
    }

    if (project.companyId !== user.companyId) {
      return res.status(403).json({
        success: false,
        error: 'Projeto não pertence a esta empresa',
      });
    }

    // Verificar se projeto está COMPLETED
    if (project.status !== 'COMPLETED') {
      return res.status(400).json({
        success: false,
        error: `Projeto não está completo. Status atual: ${project.status}`,
      });
    }

    try {
      // Buscar último build artifact
      const buildBasePath = path.join(os.tmpdir(), 'zhex', 'builder', projectId, 'build-output');
      
      // Listar arquivos ZIP no diretório
      const files = await fs.readdir(buildBasePath).catch(() => []);
      const zipFiles = files.filter(f => f.endsWith('.zip')).sort().reverse();

      if (zipFiles.length === 0) {
        // Se não há ZIP, executar build primeiro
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
        const analyzeLogsUseCase = new AnalyzeLogsUseCase(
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

        // Recriar PhysicalBuildUseCase com AnalyzeLogsUseCase
        const physicalBuildUseCase = new PhysicalBuildUseCase(
          this.projectRepository,
          this.contextRepository,
          this.agentRunRepository,
          this.snapshotRepository,
          this.fileRepository,
          analyzeLogsUseCase,
        );

        const buildResult = await physicalBuildUseCase.execute({
          projectId,
          deployType: 'none',
          includeNodeModules: false,
        });

        if (!buildResult.success || !buildResult.filePath) {
          return res.status(500).json({
            success: false,
            error: buildResult.error || 'Erro ao gerar build para download',
          });
        }

        // Servir arquivo recém-criado
        const filePath = buildResult.filePath;
        const fileName = buildResult.fileName || `${project.name.toLowerCase().replace(/\s+/g, '-')}.zip`;
        
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        
        const fileStream = await fs.readFile(filePath);
        return res.send(fileStream);
      }

      // Servir último ZIP encontrado
      const latestZip = zipFiles[0];
      const zipPath = path.join(buildBasePath, latestZip);

      const stats = await fs.stat(zipPath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${latestZip}"`);
      res.setHeader('Content-Length', stats.size.toString());

      const fileStream = await fs.readFile(zipPath);
      return res.send(fileStream);
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error.message || 'Erro ao fazer download do projeto',
      });
    }
  }
}

