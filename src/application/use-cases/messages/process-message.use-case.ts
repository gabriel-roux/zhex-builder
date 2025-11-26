/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderConversationRepository } from '../../repositories/builder-conversation.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { BuilderConversation } from '../../../domain/entities/builder-conversation';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { ProcessMessageRequestDto, ProcessMessageResponseDto } from '../../../domain/dtos/message.dto';
import { StartInterviewUseCase } from '../interview/start-interview.use-case';
import { ContinueInterviewUseCase } from '../interview/continue-interview.use-case';
import { GeneratePlanUseCase } from '../planning/generate-plan.use-case';
import { StartBuildUseCase } from '../build/start-build.use-case';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { ZhalaPromptsProvider } from '../../providers/zhala-prompts.provider';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { EngineerPlanUseCase } from '../engineering/engineer-plan.use-case';

export interface ProcessMessageRequest extends ProcessMessageRequestDto {
  projectId: string;
  userId: string;
}

export interface ProcessMessageResponse extends ProcessMessageResponseDto {}

@Injectable()
export class ProcessMessageUseCase {
  private readonly logger = new Logger(ProcessMessageUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly zhalaPrompts: ZhalaPromptsProvider,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly engineerPlanUseCase: EngineerPlanUseCase,
    private readonly generatePlanUseCase: GeneratePlanUseCase,
  ) {}

  async execute(request: ProcessMessageRequest): Promise<ProcessMessageResponse> {
    try {
      this.logger.log(`Processing message for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Salvar mensagem do usuário
      const userMessage = BuilderConversation.createUserMessage(
        request.projectId,
        request.content,
      );
      const savedUserMessage = await this.conversationRepository.save(userMessage);
      this.logger.log(`User message saved: ${savedUserMessage.id}`);

      // 3. Detectar fase atual e disparar agente correto
      const phase = this.detectPhase(project.status);
      this.logger.log(`Detected phase: ${phase} for status: ${project.status}`);

      let agentResponse: any;

      switch (phase) {
        case 'INTERVIEW':
          agentResponse = await this.handleInterviewPhase(request, project);
          break;
        case 'PLANNING':
          agentResponse = await this.handlePlanningPhase(request, project);
          break;
        case 'BUILD_START':
          agentResponse = await this.handleBuildStartPhase(request, project);
          break;
        default:
          throw new Error(`Fase não suportada: ${phase}`);
      }

      // 4. Retornar resposta
      return {
        success: true,
        message: {
          id: savedUserMessage.id,
          content: savedUserMessage.content,
          role: 'user',
          createdAt: savedUserMessage.createdAt,
        },
        agentRun: agentResponse.run,
        nextPhase: phase,
        responseMessage: agentResponse.message || 'Mensagem processada com sucesso',
        question: agentResponse.question,
        plan: agentResponse.plan, // Incluir planejamento se disponível
      };
    } catch (error: any) {
      this.logger.error(`Error processing message: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao processar mensagem',
      };
    }
  }

  private detectPhase(status: string): string {
    const statusEnum = status as ProjectStatusEnum;

    if (statusEnum === ProjectStatusEnum.PLANNING) {
      return 'INTERVIEW';
    }

    if (statusEnum === ProjectStatusEnum.DESIGNING) {
      return 'PLANNING';
    }

    if ([ProjectStatusEnum.CODING_PREP, ProjectStatusEnum.CODING].includes(statusEnum)) {
      return 'BUILD_START';
    }

    // Fases avançadas (já em execução)
    return 'CONTINUE';
  }

  private async handleInterviewPhase(
    request: ProcessMessageRequest,
    project: any,
  ): Promise<any> {
    // Verificar se há run PENDING ou RUNNING do InterviewAgent
    const pendingRuns = await this.agentRunRepository.findByAgentTypeAndStatus(
      request.projectId,
      AgentTypeEnum.INTERVIEWER,
      AgentStatusEnum.PENDING,
    );
    const runningRuns = await this.agentRunRepository.findByAgentTypeAndStatus(
      request.projectId,
      AgentTypeEnum.INTERVIEWER,
      AgentStatusEnum.RUNNING,
    );

    const pendingRun = pendingRuns[0];
    const runningRun = runningRuns[0];

    if (runningRun) {
      // Continuar entrevista existente (run já está RUNNING)
      const continueInterviewUseCase = new ContinueInterviewUseCase(
        this.projectRepository,
        this.contextRepository,
        this.conversationRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.aiAdapterFactory,
        this.zhalaPrompts,
        this.generatePlanUseCase,
      );

      const response = await continueInterviewUseCase.execute({
        projectId: request.projectId,
        agentRunId: runningRun.runId,
        answer: request.content,
      });

      // Buscar run atualizado após continue
      const updatedRun = await this.agentRunRepository.findById(runningRun.id);

      return {
        run: updatedRun ? {
          id: updatedRun.id,
          runId: updatedRun.runId,
          agentType: updatedRun.agentType,
          status: updatedRun.status,
        } : {
          id: runningRun.id,
          runId: runningRun.runId,
          agentType: runningRun.agentType,
          status: runningRun.status,
        },
        message: response.message || response.question?.content || 'Entrevista continuada.',
        question: response.question,
        plan: response.plan, // Incluir planejamento se disponível
      };
    } else if (pendingRun) {
      // Iniciar entrevista (run está PENDING, precisa ser iniciado)
      const startInterviewUseCase = new StartInterviewUseCase(
        this.projectRepository,
        this.contextRepository,
        this.conversationRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.aiAdapterFactory,
        this.zhalaPrompts,
      );

      const response = await startInterviewUseCase.execute({
        projectId: request.projectId,
        agentRunId: pendingRun.id,
      });

      return {
        run: response.run,
        message: response.message || response.question?.content || 'Entrevista iniciada.',
        question: response.question,
      };
    } else {
      // Nenhum run encontrado, criar novo
      const startInterviewUseCase = new StartInterviewUseCase(
        this.projectRepository,
        this.contextRepository,
        this.conversationRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.aiAdapterFactory,
        this.zhalaPrompts,
      );

      const response = await startInterviewUseCase.execute({
        projectId: request.projectId,
      });

      return {
        run: response.run,
        message: response.message || response.question?.content || 'Entrevista iniciada.',
        question: response.question,
      };
    }
  }

  private async handlePlanningPhase(
    request: ProcessMessageRequest,
    project: any,
  ): Promise<any> {
    // Verificar se planejamento já foi concluído
    const context = await this.contextRepository.findByProjectId(request.projectId);
    if (context && context.requirements && context.design && context.tasks) {
      // Planejamento já concluído, aguardando aprovação do usuário
      const shouldStartBuild = 
        request.userAction === 'start_build' || 
        request.content.toLowerCase().includes('iniciar') || 
        request.content.toLowerCase().includes('começar') ||
        request.content.toLowerCase().includes('start') ||
        request.content.toLowerCase().includes('vamos');

      if (shouldStartBuild) {
        // Iniciar build
        const startBuildUseCase = new StartBuildUseCase(
          this.projectRepository,
          this.contextRepository,
          this.agentRunRepository,
          this.snapshotRepository,
          this.engineerPlanUseCase,
        );

        const response = await startBuildUseCase.execute({
          projectId: request.projectId,
          userId: request.userId,
          comment: request.content,
        });

        return {
          run: response.run,
          message: response.message || 'Build iniciado com sucesso! O EngineerAgent está gerando o plano de engenharia.',
        };
      } else {
        // Retornar plan do contexto quando planejamento já está concluído
        return {
          run: undefined,
          message: 'Planejamento concluído. Digite "iniciar", "começar" ou "vamos" para iniciar o build.',
          plan: {
            requirements: context.requirements,
            design: context.design,
            tasks: context.tasks,
            architecture: context.architecture,
            summary: context.summary,
          },
        };
      }
    } else {
      // Gerar planejamento
      const generatePlanUseCase = new GeneratePlanUseCase(
        this.projectRepository,
        this.contextRepository,
        this.agentRunRepository,
        this.snapshotRepository,
        this.aiAdapterFactory,
        this.zhalaPrompts,
      );

      const response = await generatePlanUseCase.execute({
        projectId: request.projectId,
      });

      return {
        run: response.run,
        message: response.message || 'Planejamento gerado com sucesso! Revise os documentos e digite "iniciar" para começar o build.',
        plan: response.plan, // Incluir dados do planejamento
      };
    }
  }

  private async handleBuildStartPhase(
    request: ProcessMessageRequest,
    project: any,
  ): Promise<any> {
    // Fase de build já iniciada, apenas retornar status
    const lastRun = await this.agentRunRepository.findByProjectId(request.projectId);
    const codeRun = lastRun
      .filter(r => r.agentType === AgentTypeEnum.CODE)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];

    return {
      run: codeRun ? {
        id: codeRun.id,
        runId: codeRun.runId,
        agentType: codeRun.agentType,
        status: codeRun.status,
      } : undefined,
      message: 'Build em andamento. Aguarde a conclusão.',
    };
  }
}

