/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { BuilderAgentRun } from '../../../domain/entities/builder-agent-run';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { StartBuildRequestDto, StartBuildResponseDto } from '../../../domain/dtos/build.dto';
import { EngineerPlanUseCase } from '../engineering/engineer-plan.use-case';

export interface StartBuildRequest extends StartBuildRequestDto {}
export interface StartBuildResponse extends StartBuildResponseDto {}

@Injectable()
export class StartBuildUseCase {
  private readonly logger = new Logger(StartBuildUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly engineerPlanUseCase: EngineerPlanUseCase,
  ) {}

  async execute(request: StartBuildRequest): Promise<StartBuildResponse> {
    try {
      this.logger.log(`Starting build for project: ${request.projectId}, user: ${request.userId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar status do projeto (deve estar em DESIGNING ou PLANNING)
      if (project.status !== ProjectStatusEnum.DESIGNING && project.status !== ProjectStatusEnum.PLANNING) {
        throw new Error(
          `Projeto não está pronto para iniciar build. Status atual: ${project.status}. ` +
            `Status esperado: ${ProjectStatusEnum.DESIGNING} ou ${ProjectStatusEnum.PLANNING}`,
        );
      }

      // 3. Validar contexto existe e tem todos os documentos de planejamento
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      // Validar que todos os documentos de planejamento estão completos
      const missingDocuments: string[] = [];
      if (!context.requirements || context.requirements.trim().length === 0) {
        missingDocuments.push('requirements.md');
      }
      if (!context.design || context.design.trim().length === 0) {
        missingDocuments.push('design.md');
      }
      if (!context.tasks || context.tasks.trim().length === 0) {
        missingDocuments.push('tasks.md');
      }
      if (!context.architecture || context.architecture.trim().length === 0) {
        missingDocuments.push('architecture.md');
      }
      if (!context.summary || context.summary.trim().length === 0) {
        missingDocuments.push('summary.md');
      }

      if (missingDocuments.length > 0) {
        throw new Error(
          `Documentos de planejamento incompletos. Faltam: ${missingDocuments.join(', ')}. ` +
            `Execute o GeneratePlanUseCase primeiro.`,
        );
      }

      // 4. Verificar se já existe um build em andamento (se não for forceRebuild)
      if (!request.forceRebuild) {
        const existingBuildRuns = await this.agentRunRepository.findByProjectId(request.projectId);
        const activeBuildRun = existingBuildRuns.find(
          run => run.agentType === AgentTypeEnum.CODE && run.status === AgentStatusEnum.RUNNING,
        );

        if (activeBuildRun) {
          throw new Error(
            `Já existe um build em andamento (Run ID: ${activeBuildRun.runId}). ` +
              `Use forceRebuild=true para iniciar um novo build.`,
          );
        }
      }

      // 5. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);

      // 6. Criar AgentRun do tipo CODE (BUILDER) com status PENDING
      const builderRun = BuilderAgentRun.create(
        request.projectId,
        AgentTypeEnum.CODE,
        {
          userId: request.userId,
          comment: request.comment,
          triggeredBy: 'user',
          planningDocuments: {
            hasRequirements: !!context.requirements,
            hasDesign: !!context.design,
            hasTasks: !!context.tasks,
            hasArchitecture: !!context.architecture,
            hasSummary: !!context.summary,
          },
        },
      );
      const savedBuilderRun = await this.agentRunRepository.save(builderRun);
      this.logger.log(`Builder AgentRun created: ${savedBuilderRun.id} (${savedBuilderRun.runId})`);

      // 7. Criar snapshot "Build Pending"
      const buildPendingSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Build Pending',
        '2.1.0',
        {}, // fileTree ainda vazio (será preenchido pelo CodeAgent)
        AgentTypeEnum.CODE.toString(),
        `Build iniciado pelo usuário ${request.userId}. ${request.comment || 'Aguardando CodeAgent iniciar.'}`,
        {
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          architecture: context.architecture,
          summary: context.summary,
        },
        {
          builderRunId: savedBuilderRun.id,
          builderRunRunId: savedBuilderRun.runId,
          userId: request.userId,
          userComment: request.comment,
          createdAt: new Date().toISOString(),
        },
        0, // filesCount
        0, // linesOfCode
        context.tokensUsed,
      );
      const savedBuildSnapshot = await this.snapshotRepository.save(buildPendingSnapshot);
      this.logger.log(`Build Pending snapshot created: ${savedBuildSnapshot.id} (${savedBuildSnapshot.version})`);

      // 8. Desativar snapshot anterior (se houver)
      if (activeSnapshot) {
        activeSnapshot.deactivate();
        await this.snapshotRepository.update(activeSnapshot);
      }

      // 9. Ativar snapshot "Build Pending"
      savedBuildSnapshot.activate();
      await this.snapshotRepository.update(savedBuildSnapshot);

      // 10. Atualizar status do projeto para CODING
      project.status = ProjectStatusEnum.CODING;
      project.progress = 30; // 30% após iniciar build
      await this.projectRepository.update(project);
      this.logger.log(`Project status updated to CODING: ${project.id}`);

      // 11. Chamar automaticamente o EngineerPlanUseCase para gerar o plano de engenharia
      this.logger.log('Calling EngineerPlanUseCase to generate engineering plan...');
      const engineeringResult = await this.engineerPlanUseCase.execute({
        projectId: request.projectId,
        builderRunId: savedBuilderRun.id,
      });

      if (!engineeringResult.success) {
        this.logger.error(`EngineerPlanUseCase failed: ${engineeringResult.error}`);
        throw new Error(`Erro ao gerar plano de engenharia: ${engineeringResult.error}`);
      }

      this.logger.log('Engineering plan generated successfully');

      // 12. Disparar evento "build.prepare" para o CodeAgentStartUseCase
      // O evento build.prepare será disparado pelo EngineerPlanUseCase
      // Aqui apenas logamos que o fluxo está completo
      this.logger.log(
        `✅ Build flow initiated: build.prepare will be dispatched by EngineerPlanUseCase for project: ${request.projectId}`,
      );

      // 13. Retornar resposta
      return {
        success: true,
        run: {
          id: savedBuilderRun.id,
          runId: savedBuilderRun.runId,
          agentType: savedBuilderRun.agentType,
          status: savedBuilderRun.status,
          createdAt: savedBuilderRun.startedAt,
        },
        snapshot: {
          id: savedBuildSnapshot.id,
          version: savedBuildSnapshot.version,
          name: savedBuildSnapshot.name,
          createdAt: savedBuildSnapshot.createdAt,
        },
        project: {
          id: project.id,
          status: project.status,
          progress: project.progress,
        },
        message: 'Build iniciado com sucesso! O CodeAgent começará a gerar o projeto em breve.',
      };
    } catch (error) {
      this.logger.error(`Error starting build: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao iniciar build',
        message: `Erro ao iniciar build: ${error.message}`,
      };
    }
  }
}

