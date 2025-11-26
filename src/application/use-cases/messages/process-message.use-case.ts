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
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { ZhalaPromptsProvider } from '../../providers/zhala-prompts.provider';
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
        case 'CODE_GENERATION':
          // Geração de código já está em andamento, apenas retornar status
          agentResponse = await this.handleCodeGenerationPhase(request, project);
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
      return 'CODE_GENERATION';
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
      const shouldStartCodeGeneration = 
        request.userAction === 'approve_planning' || 
        request.userAction === 'start_code_generation' ||
        request.content.toLowerCase().includes('iniciar') || 
        request.content.toLowerCase().includes('começar') ||
        request.content.toLowerCase().includes('start') ||
        request.content.toLowerCase().includes('vamos') ||
        request.content.toLowerCase().includes('aprovar');

      if (shouldStartCodeGeneration) {
        // Iniciar geração de código chamando EngineerPlanUseCase diretamente
        // O build físico (StartBuildUseCase) só acontece depois que o código está pronto
        this.logger.log('User approved planning. Starting code generation via EngineerPlanUseCase...');
        
        const engineeringResult = await this.engineerPlanUseCase.execute({
          projectId: request.projectId,
          builderRunId: undefined, // Será criado pelo EngineerPlanUseCase se necessário
        });

        if (!engineeringResult.success) {
          this.logger.error(`EngineerPlanUseCase failed: ${engineeringResult.error}`);
          return {
            run: undefined,
            message: `Erro ao iniciar geração de código: ${engineeringResult.error}`,
          };
        }

        return {
          run: engineeringResult.run,
          message: engineeringResult.message || 'Geração de código iniciada com sucesso! Os agentes começaram a programar.',
        };
      } else {
        // Retornar plan do contexto quando planejamento já está concluído
        return {
          run: undefined,
          message: 'Planejamento concluído. Digite "iniciar", "começar" ou "vamos" para os agentes começarem a programar.',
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
        message: response.message || 'Planejamento gerado com sucesso! Revise os documentos e digite "iniciar" para os agentes começarem a programar.',
        plan: response.plan, // Incluir dados do planejamento
      };
    }
  }

  private async handleCodeGenerationPhase(
    request: ProcessMessageRequest,
    project: any,
  ): Promise<any> {
    // Geração de código já está em andamento (CODING_PREP ou CODING)
    // Apenas retornar status atual
    this.logger.log(`Code generation phase active for project: ${request.projectId}`);
    
    const allRuns = await this.agentRunRepository.findByProjectId(request.projectId);
    const codeRun = allRuns
      .filter(r => r.agentType === AgentTypeEnum.CODE)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];

    if (codeRun) {
      return {
        run: {
          id: codeRun.id,
          runId: codeRun.runId,
          agentType: codeRun.agentType,
          status: codeRun.status,
        },
        message: 'Geração de código em andamento. Aguarde a conclusão.',
      };
    }

    // Se não há CODE run, pode ser que ainda esteja gerando o plano de engenharia
    const engineerRun = allRuns
      .filter(r => r.agentType === AgentTypeEnum.ENGINEER)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];

    if (engineerRun) {
      return {
        run: {
          id: engineerRun.id,
          runId: engineerRun.runId,
          agentType: engineerRun.agentType,
          status: engineerRun.status,
        },
        message: engineerRun.status === AgentStatusEnum.RUNNING
          ? 'Plano de engenharia sendo gerado. Aguarde...'
          : 'Geração de código em andamento. Aguarde a conclusão.',
      };
    }

    return {
      run: undefined,
      message: 'Geração de código em andamento. Aguarde a conclusão.',
    };
  }
}

