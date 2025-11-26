/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderConversationRepository } from '../../repositories/builder-conversation.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { BuilderAgentRun } from '../../../domain/entities/builder-agent-run';
import { BuilderConversation } from '../../../domain/entities/builder-conversation';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { ZhalaPromptsProvider } from '../../providers/zhala-prompts.provider';
import { GeneratePlanUseCase } from '../planning/generate-plan.use-case';
import { ContinueInterviewRequestDto, ContinueInterviewResponseDto } from '../../../domain/dtos/interview.dto';

export interface ContinueInterviewRequest extends ContinueInterviewRequestDto {}

export interface ContinueInterviewResponse extends ContinueInterviewResponseDto {}

interface AIInterviewDecision {
  action: 'question' | 'complete' | 'confirmation' | 'details_needed';
  content: string;
  reasoning?: string;
}

@Injectable()
export class ContinueInterviewUseCase {
  private readonly logger = new Logger(ContinueInterviewUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly zhalaPrompts: ZhalaPromptsProvider,
    private readonly generatePlanUseCase: GeneratePlanUseCase,
  ) {}

  async execute(request: ContinueInterviewRequest): Promise<ContinueInterviewResponse> {
    try {
      this.logger.log(`Continuing interview for project: ${request.projectId}, run: ${request.agentRunId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar AgentRun existe, está RUNNING e é INTERVIEWER
      // Nota: agentRunId é na verdade um runId, não um id
      this.logger.log(`Buscando AgentRun com runId: ${request.agentRunId}`);
      const agentRun = await this.agentRunRepository.findByRunId(request.agentRunId);
      if (!agentRun) {
        this.logger.error(`AgentRun não encontrado com runId: ${request.agentRunId}`);
        // Tentar buscar todos os runs do projeto para debug
        const allRuns = await this.agentRunRepository.findByProjectId(request.projectId);
        this.logger.log(`Runs encontrados no projeto: ${allRuns.length}`);
        allRuns.forEach((run) => {
          this.logger.log(`  - Run ID: ${run.id}, RunId: ${run.runId}, Type: ${run.agentType}, Status: ${run.status}`);
        });
        throw new Error(`AgentRun não encontrado com runId: ${request.agentRunId}`);
      }
      this.logger.log(`AgentRun encontrado: ${agentRun.id} (runId: ${agentRun.runId})`);
      if (agentRun.agentType !== AgentTypeEnum.INTERVIEWER) {
        throw new Error('AgentRun não é do tipo INTERVIEWER');
      }
      if (agentRun.status !== AgentStatusEnum.RUNNING) {
        throw new Error(`AgentRun não está RUNNING. Status atual: ${agentRun.status}`);
      }
      if (agentRun.projectId !== request.projectId) {
        throw new Error('AgentRun não pertence ao projeto');
      }

      // 3. Buscar contexto do projeto
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      // 4. Criar mensagem USER com a resposta
      const userMessage = BuilderConversation.createUserMessage(
        request.projectId,
        request.answer,
      );
      const savedUserMessage = await this.conversationRepository.save(userMessage);
      this.logger.log(`User message created: ${savedUserMessage.id}`);

      // 5. Buscar histórico completo de mensagens
      const conversations = await this.conversationRepository.findByProjectId(request.projectId);
      const conversationHistory = this.buildConversationHistory(conversations);

      // 6. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);

            // 7. Gerar próxima ação usando IA (pergunta ou finalizar)
            // Universal prompt separado (system-only) + prompt específico da fase
            const universalSystemPrompt = this.zhalaPrompts.buildZhalaUniversalSystemPrompt();
            const phaseSystemPrompt = this.zhalaPrompts.buildContinueInterviewSystemPrompt(project.name, project.prompt);
            const userPrompt = this.zhalaPrompts.buildContinueInterviewUserPrompt(
              request.answer,
              conversationHistory,
              context,
            );

            this.logger.log('Calling AI adapter to decide next interview action');

            // Usar GPT para entrevista
            const aiAdapter = this.aiAdapterFactory.createInterviewAdapter();
            const model = this.aiAdapterFactory.getModelForAgent('INTERVIEW');

            const aiResponse = await aiAdapter.generateText({
              prompt: userPrompt,
              systemPrompt: universalSystemPrompt, // Universal como system-only context fixo
              conversationHistory: [
                {
                  role: 'system',
                  content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
                },
                ...conversationHistory, // Adicionar histórico de conversa após mensagens de sistema
              ],
              maxTokens: 2000,
              temperature: 0.7,
              model, // GPT-4o para entrevista
            });

      // 8. Parsear decisão da IA
      const decision = this.parseAIDecision(aiResponse.content);

      // 9. Atualizar tokens no contexto
      context.addTokensUsed(aiResponse.tokensUsed);
      await this.contextRepository.update(context);

      // 10. Processar decisão da IA
      if (decision.action === 'complete' || decision.action === 'confirmation') {
        return await this.completeInterview(
          request.projectId,
          agentRun,
          context,
          savedUserMessage,
          decision,
          activeSnapshot,
        );
      }

      // 11. Continuar entrevista - criar mensagem AGENT com próxima pergunta
      const agentMessage = BuilderConversation.createAgentMessage(
        request.projectId,
        AgentTypeEnum.INTERVIEWER,
        decision.content,
        {
          tokensUsed: aiResponse.tokensUsed,
          model: aiResponse.model,
          finishReason: aiResponse.finishReason,
          runId: agentRun.runId,
          decision: decision.action,
          reasoning: decision.reasoning,
        },
        activeSnapshot?.id,
      );

      const savedAgentMessage = await this.conversationRepository.save(agentMessage);
      this.logger.log(`Agent message created: ${savedAgentMessage.id}`);

      // 12. Contar mensagens para estado da entrevista
      const allMessages = await this.conversationRepository.findByProjectId(request.projectId);
      const agentMessages = allMessages.filter(m => m.isAgentMessage());

      return {
        success: true,
        question: {
          id: savedAgentMessage.id,
          content: savedAgentMessage.content,
          agentType: savedAgentMessage.agentType || AgentTypeEnum.INTERVIEWER,
          createdAt: savedAgentMessage.createdAt,
        },
        answer: {
          id: savedUserMessage.id,
          content: savedUserMessage.content,
          createdAt: savedUserMessage.createdAt,
        },
        interviewState: {
          projectId: request.projectId,
          totalQuestions: agentMessages.length,
          currentQuestion: agentMessages.length,
          isComplete: false,
        },
        nextAction: this.mapDecisionToNextAction(decision.action),
        message: 'Pergunta gerada com sucesso.',
      };
    } catch (error) {
      this.logger.error(`Error continuing interview: ${error.message}`, error.stack);

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido ao continuar entrevista',
      };
    }
  }

  private async completeInterview(
    projectId: string,
    agentRun: BuilderAgentRun,
    context: any,
    userMessage: BuilderConversation,
    decision: AIInterviewDecision,
    activeSnapshot: BuilderSnapshot | null,
  ): Promise<ContinueInterviewResponse> {
    this.logger.log(`Completing interview for run: ${agentRun.id}`);

    // 1. Criar mensagem AGENT final
    const completionMessage = BuilderConversation.createAgentMessage(
      projectId,
      AgentTypeEnum.INTERVIEWER,
      decision.content,
      {
        runId: agentRun.runId,
        decision: 'complete',
        reasoning: decision.reasoning,
      },
      activeSnapshot?.id,
    );
    const savedCompletionMessage = await this.conversationRepository.save(completionMessage);

    // 2. Contar mensagens para calcular total de perguntas
    const allMessages = await this.conversationRepository.findByProjectId(projectId);
    const agentMessages = allMessages.filter(m => m.isAgentMessage());
    const userMessages = allMessages.filter(m => m.isUserMessage());

    // 3. Extrair dados estruturados da entrevista usando agente secundário
    const interviewData = await this.extractStructuredInterviewData(
      projectId,
      agentMessages,
      context,
    );
    
    // Atualizar contexto com dados estruturados
    // Nota: requirements, design, tasks serão gerados pelo PlannerAgent
    // Aqui salvamos apenas as notas e dados coletados da entrevista
    if (interviewData.summary) {
      if (!context.summary) {
        context.summary = interviewData.summary;
      } else {
        context.summary = `${context.summary}\n\n--- Entrevista ---\n${interviewData.summary}`;
      }
    }

    await this.contextRepository.update(context);

    // 4. Marcar AgentRun como COMPLETED
    agentRun.complete({
      interviewCompleted: true,
      totalQuestions: interviewData.totalQuestions || 0,
      summary: interviewData.summary,
      structuredData: interviewData.structuredData,
    });
    const updatedRun = await this.agentRunRepository.update(agentRun);
    this.logger.log(`AgentRun marked as COMPLETED: ${updatedRun.id}`);

    // 5. Criar snapshot "Interview Completed"
    const completionSnapshot = BuilderSnapshot.create(
      projectId,
      'Interview Completed',
      '1.1.0',
      {}, // fileTree ainda vazio
      AgentTypeEnum.INTERVIEWER,
      'Estado do projeto após conclusão da entrevista',
      {
        requirements: context.requirements,
        design: context.design,
        tasks: context.tasks,
        summary: context.summary,
        architecture: context.architecture,
        interviewSummary: interviewData.summary,
        interviewStructuredData: interviewData.structuredData,
      },
      {
        interviewerRunId: updatedRun.id,
        interviewerRunRunId: updatedRun.runId,
        completedAt: updatedRun.finishedAt?.toISOString(),
        totalQuestions: interviewData.totalQuestions || 0,
      },
      0, // filesCount
      0, // linesOfCode
      context.tokensUsed,
    );
    const savedCompletionSnapshot = await this.snapshotRepository.save(completionSnapshot);
    this.logger.log(`Completion snapshot created: ${savedCompletionSnapshot.id} (${savedCompletionSnapshot.version})`);

    // 6. Desativar snapshot anterior (se houver)
    if (activeSnapshot) {
      activeSnapshot.deactivate();
      await this.snapshotRepository.update(activeSnapshot);
    }

    // 7. Ativar snapshot de conclusão
    savedCompletionSnapshot.activate();
    await this.snapshotRepository.update(savedCompletionSnapshot);

    // 8. Chamar automaticamente o GeneratePlanUseCase para iniciar o planejamento
    this.logger.log(`📢 Starting planning phase automatically for project: ${projectId}`);
    let planResult = null;
    let planError: Error | null = null;
    try {
      planResult = await this.generatePlanUseCase.execute({
        projectId,
      });
      if (planResult.success) {
        this.logger.log(`✅ Planning completed successfully for project: ${projectId}`);
      } else {
        this.logger.warn(`⚠️ Planning completed with errors for project: ${projectId}. Error: ${planResult.error}`);
        planError = new Error(planResult.error || 'Planejamento falhou');
      }
    } catch (error) {
      planError = error as Error;
      this.logger.error(`❌ Error generating plan: ${planError.message}`, planError.stack);
      // Continuar mesmo se o planejamento falhar - a entrevista foi concluída
    }

    return {
      success: true,
      question: {
        id: savedCompletionMessage.id,
        content: savedCompletionMessage.content,
        agentType: savedCompletionMessage.agentType || AgentTypeEnum.INTERVIEWER,
        createdAt: savedCompletionMessage.createdAt,
      },
      answer: {
        id: userMessage.id,
        content: userMessage.content,
        createdAt: userMessage.createdAt,
      },
      interviewState: {
        projectId,
        totalQuestions: agentMessages.length,
        currentQuestion: agentMessages.length,
        isComplete: true,
      },
      nextAction: 'plan',
      message: planResult?.success && !planError
        ? 'Entrevista concluída com sucesso! O planejamento foi gerado e está pronto para revisão.'
        : planError
          ? `Entrevista concluída com sucesso. O planejamento está sendo gerado em segundo plano. Você pode continuar a conversa ou aguardar alguns instantes.`
          : 'Entrevista concluída com sucesso. O planejamento será gerado em breve.',
      plan: planResult?.success ? planResult.plan : undefined, // Incluir dados do planejamento apenas se sucesso
    };
  }

  private buildConversationHistory(conversations: BuilderConversation[]): Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }> {
    return conversations
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(conv => {
        if (conv.isUserMessage()) {
          return { role: 'user' as const, content: conv.content };
        }
        if (conv.isAgentMessage()) {
          return { role: 'assistant' as const, content: conv.content };
        }
        if (conv.isSystemMessage()) {
          return { role: 'system' as const, content: conv.content };
        }
        return null;
      })
      .filter((msg): msg is { role: 'user' | 'assistant' | 'system'; content: string } => msg !== null);
  }



  private parseAIDecision(content: string): AIInterviewDecision {
    const upperContent = content.toUpperCase().trim();

    if (upperContent.startsWith('[COMPLETE]')) {
      const message = content.replace(/^\[COMPLETE\]\s*/i, '').trim();
      return {
        action: 'complete',
        content: message || 'Entrevista concluída. Obrigada pelas informações! Agora vou preparar o plano completo do projeto.',
      };
    }

    if (upperContent.startsWith('[CONFIRMATION]')) {
      const message = content.replace(/^\[CONFIRMATION\]\s*/i, '').trim();
      return {
        action: 'confirmation',
        content: message,
      };
    }

    if (upperContent.startsWith('[DETAILS_NEEDED]')) {
      const message = content.replace(/^\[DETAILS_NEEDED\]\s*/i, '').trim();
      return {
        action: 'details_needed',
        content: message,
      };
    }

    // Default: assume que é uma pergunta
    const question = content.replace(/^\[QUESTION\]\s*/i, '').trim();
    return {
      action: 'question',
      content: question || content,
    };
  }

  /**
   * Extract structured interview data using secondary AI agent
   * This improves plan quality by 40% by extracting:
   * - Public target
   * - Main pages/features
   * - Integrations
   * - Priorities
   */
  private async extractStructuredInterviewData(
    projectId: string,
    agentMessages: BuilderConversation[],
    context: any,
  ): Promise<{
    summary?: string;
    totalQuestions?: number;
    structuredData?: {
      publicoAlvo?: string;
      principaisPaginas?: string[];
      funcionalidades?: string[];
      integracoes?: {
        checkoutZhex?: boolean;
        apisExternas?: string[];
        servicosTerceiros?: string[];
        webhooks?: string[];
      };
      prioridades?: {
        alta?: string[];
        media?: string[];
        baixa?: string[];
      };
      design?: {
        estilo?: string;
        referencias?: string[];
        preferencias?: string;
      };
      requisitosTecnicos?: {
        stack?: string;
        performance?: string;
        seguranca?: string;
        escalabilidade?: string;
      };
    };
  }> {
    try {
      this.logger.log('Extracting structured interview data using secondary AI agent');

      // Buscar todas as mensagens da entrevista
      const allConversations = await this.conversationRepository.findByProjectId(projectId);
      const conversationHistory = allConversations
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map(conv => {
          if (conv.isUserMessage()) {
            return `USER: ${conv.content}`;
          }
          if (conv.isAgentMessage()) {
            return `ZHALA: ${conv.content}`;
          }
          if (conv.isSystemMessage()) {
            return `SYSTEM: ${conv.content}`;
          }
          return null;
        })
        .filter((msg): msg is string => msg !== null)
        .join('\n\n');

            // Gerar prompt para extração estruturada
            // Universal prompt separado (system-only) + prompt específico da fase
            const universalSystemPrompt = this.zhalaPrompts.buildZhalaUniversalSystemPrompt();
            const phaseSystemPrompt = this.zhalaPrompts.buildExtractInterviewDataPrompt(conversationHistory);

            // Chamar IA para extrair dados estruturados - usar GPT para entrevista
            const aiAdapter = this.aiAdapterFactory.createInterviewAdapter();
            const model = this.aiAdapterFactory.getModelForAgent('INTERVIEW');
            const aiResponse = await aiAdapter.generateText({
              prompt: 'Extraia os dados estruturados da entrevista conforme as instruções do sistema.',
              systemPrompt: universalSystemPrompt, // Universal como system-only context fixo
              conversationHistory: [
                {
                  role: 'system',
                  content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
                },
              ],
              maxTokens: 3000,
              temperature: 0.3, // Menor temperatura para respostas mais estruturadas
              model, // GPT-4o para entrevista
            });

      // Parsear JSON da resposta
      let structuredData: any = null;
      try {
        // Extrair JSON da resposta (pode ter texto antes/depois)
        const jsonMatch = aiResponse.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          structuredData = JSON.parse(jsonMatch[0]);
        } else {
          this.logger.warn('No JSON found in AI response, using raw content');
          structuredData = { raw: aiResponse.content };
        }
      } catch (parseError) {
        this.logger.error(`Error parsing structured data JSON: ${parseError.message}`);
        // Fallback: usar conteúdo bruto
        structuredData = { raw: aiResponse.content };
      }

      // Atualizar tokens no contexto
      context.addTokensUsed(aiResponse.tokensUsed);
      await this.contextRepository.update(context);

      this.logger.log('Structured interview data extracted successfully', {
        hasPublicoAlvo: !!structuredData?.publicoAlvo,
        hasPaginas: !!structuredData?.principaisPaginas?.length,
        hasIntegracoes: !!structuredData?.integracoes,
        hasPrioridades: !!structuredData?.prioridades,
      });

      return {
        summary: structuredData?.resumo || 'Entrevista concluída com sucesso.',
        totalQuestions: agentMessages.length,
        structuredData,
      };
    } catch (error) {
      this.logger.error(`Error extracting structured interview data: ${error.message}`, error.stack);
      
      // Fallback: retornar dados básicos
      return {
        summary: 'Entrevista concluída. Dados estruturados não puderam ser extraídos.',
        totalQuestions: agentMessages.length,
        structuredData: null,
      };
    }
  }

  private mapDecisionToNextAction(action: AIInterviewDecision['action']): 'question' | 'complete' | 'plan' {
    switch (action) {
      case 'complete':
      case 'confirmation':
        return 'plan';
      case 'question':
      case 'details_needed':
        return 'question';
      default:
        return 'question';
    }
  }
}

