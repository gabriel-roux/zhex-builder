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
import { CodeAgentStartRequestDto, CodeAgentStartResponseDto } from '../../../domain/dtos/code-agent.dto';
import { GenerateRootStructureUseCase } from './generate-root-structure.use-case';

export interface CodeAgentStartRequest extends CodeAgentStartRequestDto {}
export interface CodeAgentStartResponse extends CodeAgentStartResponseDto {}

@Injectable()
export class CodeAgentStartUseCase {
  private readonly logger = new Logger(CodeAgentStartUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly generateRootStructureUseCase: GenerateRootStructureUseCase,
  ) {}

  async execute(request: CodeAgentStartRequest): Promise<CodeAgentStartResponse> {
    try {
      this.logger.log(`Starting code generation for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar status do projeto (deve estar em CODING_PREP)
      if (project.status !== ProjectStatusEnum.CODING_PREP) {
        throw new Error(
          `Projeto não está pronto para iniciar geração de código. Status atual: ${project.status}. ` +
            `Status esperado: ${ProjectStatusEnum.CODING_PREP}`,
        );
      }

      // 3. Validar contexto existe e tem engineeringPlan
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      if (!context.engineeringPlan || context.engineeringPlan.trim().length === 0) {
        throw new Error(
          'Plano de engenharia não encontrado. Execute o EngineerPlanUseCase primeiro.',
        );
      }

      // 4. Validar que existe um ENGINEER RUN COMPLETED
      const engineerRuns = await this.agentRunRepository.findByProjectId(request.projectId);
      const completedEngineerRun = engineerRuns.find(
        run => run.agentType === AgentTypeEnum.ENGINEER && run.status === AgentStatusEnum.COMPLETED,
      );

      if (!completedEngineerRun) {
        throw new Error(
          'Nenhum AgentRun do tipo ENGINEER encontrado com status COMPLETED. Execute o EngineerPlanUseCase primeiro.',
        );
      }

      // Se foi passado um engineerRunId, validar que é o correto
      if (request.engineerRunId && completedEngineerRun.id !== request.engineerRunId) {
        this.logger.warn(
          `EngineerRunId fornecido (${request.engineerRunId}) não corresponde ao run completado (${completedEngineerRun.id}). Usando o run completado.`,
        );
      }

      // 5. Parsear engineeringPlan do contexto
      let engineeringPlan: any = null;
      try {
        engineeringPlan = JSON.parse(context.engineeringPlan);
      } catch (parseError) {
        this.logger.error(`Error parsing engineering plan: ${parseError.message}`);
        throw new Error(`Erro ao parsear engineering-plan.json: ${parseError.message}`);
      }

      // Validar estrutura básica
      if (!engineeringPlan.buildPhases || !Array.isArray(engineeringPlan.buildPhases)) {
        throw new Error('Engineering plan inválido: buildPhases não encontrado ou não é array');
      }

      if (engineeringPlan.buildPhases.length === 0) {
        throw new Error('Engineering plan inválido: buildPhases está vazio');
      }

      // 6. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);

      // 7. Criar AgentRun do tipo CODE com status RUNNING
      const codeRun = BuilderAgentRun.create(
        request.projectId,
        AgentTypeEnum.CODE,
        {
          triggeredBy: completedEngineerRun.id,
          engineeringPlan: {
            buildPhases: engineeringPlan.buildPhases.length,
            totalTasks: engineeringPlan.buildPhases.reduce(
              (sum: number, phase: any) => sum + (phase.tasks?.length || 0),
              0,
            ),
          },
        },
      );
      codeRun.start(); // Marcar como RUNNING imediatamente
      const savedCodeRun = await this.agentRunRepository.save(codeRun);
      this.logger.log(`Code AgentRun created and marked as RUNNING: ${savedCodeRun.id} (${savedCodeRun.runId})`);

      // 8. Criar snapshot "Build Running" (v2.3.0)
      const buildRunningSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Build Running',
        '2.3.0',
        {}, // fileTree ainda vazio (será preenchido pelos sub-use-cases)
        AgentTypeEnum.CODE.toString(),
        'Estado do projeto após início da geração de código pelo CodeAgent',
        {
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          architecture: context.architecture,
          summary: context.summary,
          engineeringPlan: engineeringPlan, // Objeto parsed
        },
        {
          codeRunId: savedCodeRun.id,
          codeRunRunId: savedCodeRun.runId,
          engineerRunId: completedEngineerRun.id,
          engineerRunRunId: completedEngineerRun.runId,
          startedAt: savedCodeRun.startedAt.toISOString(),
          currentPhase: 1,
          totalPhases: engineeringPlan.buildPhases.length,
        },
        0, // filesCount
        0, // linesOfCode
        context.tokensUsed,
      );
      const savedBuildSnapshot = await this.snapshotRepository.save(buildRunningSnapshot);
      this.logger.log(`Build Running snapshot created: ${savedBuildSnapshot.id} (${savedBuildSnapshot.version})`);

      // 9. Desativar snapshot anterior (se houver)
      if (activeSnapshot) {
        activeSnapshot.deactivate();
        await this.snapshotRepository.update(activeSnapshot);
      }

      // 10. Ativar snapshot "Build Running"
      savedBuildSnapshot.activate();
      await this.snapshotRepository.update(savedBuildSnapshot);

      // 11. Atualizar status do projeto para CODING
      project.status = ProjectStatusEnum.CODING;
      project.progress = 50; // 50% após iniciar geração de código
      await this.projectRepository.update(project);
      this.logger.log(`Project status updated to CODING (progress: 50%): ${project.id}`);

      // 12. Chamar automaticamente o GenerateRootStructureUseCase para iniciar fase 1
      this.logger.log('Calling GenerateRootStructureUseCase to begin Phase 1 (Root Structure)...');
      const rootStructureResult = await this.generateRootStructureUseCase.execute({
        projectId: request.projectId,
        codeRunId: savedCodeRun.id,
      });

      if (!rootStructureResult.success) {
        this.logger.error(`GenerateRootStructureUseCase failed: ${rootStructureResult.error}`);
        throw new Error(`Erro ao gerar estrutura base: ${rootStructureResult.error}`);
      }

      this.logger.log(
        `Phase 1 (Root Structure) completed: ${rootStructureResult.files?.length || 0} files generated`,
      );

      // 13. Disparar evento "build.phase.2.start"
      // O evento será disparado pelo GenerateRootStructureUseCase
      this.logger.log(
        `✅ Phase 1 completed. build.phase.2.start will be dispatched by GenerateRootStructureUseCase for project: ${request.projectId}`,
      );

      // 14. Retornar resposta
      return {
        success: true,
        run: {
          id: savedCodeRun.id,
          runId: savedCodeRun.runId,
          agentType: savedCodeRun.agentType,
          status: savedCodeRun.status,
          startedAt: savedCodeRun.startedAt,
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
        engineeringPlan: {
          buildPhases: engineeringPlan.buildPhases.length,
          totalTasks: engineeringPlan.buildPhases.reduce(
            (sum: number, phase: any) => sum + (phase.tasks?.length || 0),
            0,
          ),
        },
        message: 'CodeAgent iniciado com sucesso! A geração de código começará agora.',
      };
    } catch (error) {
      this.logger.error(`Error starting code agent: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao iniciar CodeAgent',
        message: `Erro ao iniciar CodeAgent: ${error.message}`,
      };
    }
  }
}

