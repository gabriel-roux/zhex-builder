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
import { StartInterviewRequestDto, StartInterviewResponseDto } from '../../../domain/dtos/interview.dto';

export interface StartInterviewRequest extends StartInterviewRequestDto {}

export interface StartInterviewResponse extends StartInterviewResponseDto {}

@Injectable()
export class StartInterviewUseCase {
  private readonly logger = new Logger(StartInterviewUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly zhalaPrompts: ZhalaPromptsProvider,
  ) {}

  async execute(request: StartInterviewRequest): Promise<StartInterviewResponse> {
    try {
      this.logger.log(`Starting interview for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Buscar AgentRun PENDING do InterviewAgent
      let agentRun: BuilderAgentRun | null = null;

      if (request.agentRunId) {
        agentRun = await this.agentRunRepository.findById(request.agentRunId);
        if (!agentRun) {
          throw new Error('AgentRun não encontrado');
        }
        if (agentRun.agentType !== AgentTypeEnum.INTERVIEWER) {
          throw new Error('AgentRun não é do tipo INTERVIEWER');
        }
        if (agentRun.status !== AgentStatusEnum.PENDING) {
          throw new Error(`AgentRun não está PENDING. Status atual: ${agentRun.status}`);
        }
      } else {
        // Buscar primeiro run PENDING do InterviewAgent
        const pendingRuns = await this.agentRunRepository.findByAgentTypeAndStatus(
          request.projectId,
          AgentTypeEnum.INTERVIEWER,
          AgentStatusEnum.PENDING,
        );

        if (pendingRuns.length === 0) {
          throw new Error('Nenhum AgentRun PENDING encontrado para o InterviewAgent');
        }

        agentRun = pendingRuns[0];
        this.logger.log(`Found pending run: ${agentRun.id} (${agentRun.runId})`);
      }

      // 3. Buscar contexto do projeto
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      // 4. Buscar mensagens do projeto (histórico)
      const conversations = await this.conversationRepository.findByProjectId(request.projectId);
      const conversationHistory = this.buildConversationHistory(conversations);

      // 5. Marcar AgentRun como RUNNING ANTES da chamada da IA
      // Isso evita estados inconsistentes se a IA travar ou der timeout
      agentRun.start();
      const updatedRun = await this.agentRunRepository.update(agentRun);
      this.logger.log(`AgentRun marked as RUNNING: ${updatedRun.id} (${updatedRun.runId})`);

      // 6. Criar snapshot "Interview Started"
      const interviewSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Interview Started',
        '1.0.0',
        {}, // fileTree vazio
        AgentTypeEnum.INTERVIEWER, // createdBy
        'Estado do projeto quando a entrevista foi iniciada',
        {
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          summary: context.summary,
          architecture: context.architecture,
        },
        {
          interviewerRunId: updatedRun.id,
          interviewerRunRunId: updatedRun.runId,
          startedAt: updatedRun.startedAt.toISOString(),
        },
        0, // filesCount
        0, // linesOfCode
        0, // tokensUsed
      );
      const savedSnapshot = await this.snapshotRepository.save(interviewSnapshot);
      this.logger.log(`Interview snapshot created: ${savedSnapshot.id} (${savedSnapshot.version})`);

      // 7. Gerar texto introdutório e múltiplas perguntas usando IA
      // Para a primeira mensagem, usar um system prompt específico que gera intro + perguntas dinâmicas
      const isFirstQuestion = conversationHistory.length === 0 || conversationHistory.filter(h => h.role === 'assistant').length === 0;
      
      let introText = '';
      let questions: string[] = [];
      let aiResponse: any = null;

      if (isFirstQuestion) {
        // Primeira pergunta: gerar intro + perguntas dinâmicas
        // Universal prompt separado (system-only) + prompt específico da fase
        const universalSystemPrompt = this.zhalaPrompts.buildZhalaUniversalSystemPrompt();
        const phaseSystemPrompt = this.zhalaPrompts.buildFirstInterviewSystemPrompt(project.name, project.prompt);
        const userPrompt = this.zhalaPrompts.buildFirstInterviewUserPrompt();

        this.logger.log('Calling AI adapter to generate intro text and dynamic interview questions');

        // Criar adapter via factory - usar GPT para entrevista
        const aiAdapter = this.aiAdapterFactory.createInterviewAdapter();
        const model = this.aiAdapterFactory.getModelForAgent('INTERVIEW');

        aiResponse = await aiAdapter.generateText({
          prompt: userPrompt,
          systemPrompt: universalSystemPrompt, // Universal como system-only context fixo
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
            },
          ],
          maxTokens: 2500, // Aumentado para suportar intro + múltiplas perguntas
          temperature: 0.8, // Aumentado para mais criatividade e dinamismo
          model, // GPT-4o para entrevista
        });

        // 8. Parsear texto introdutório e múltiplas perguntas da resposta da IA
        const parsed = this.parseIntroAndQuestions(aiResponse.content);
        introText = parsed.introText;
        questions = parsed.questions;
        this.logger.log(`Parsed intro text (${introText.length} chars) and ${questions.length} questions from AI response`);
      } else {
        // Perguntas subsequentes: usar prompt dinâmico do provider
        // Nota: Este caso não deveria acontecer em StartInterviewUseCase (só primeira pergunta)
        // Mas mantido para segurança e casos edge
        // Universal prompt separado (system-only) + prompt específico da fase
        const universalSystemPrompt = this.zhalaPrompts.buildZhalaUniversalSystemPrompt();
        const phaseSystemPrompt = this.zhalaPrompts.buildInterviewSystemPrompt(project.name, project.prompt);
        const userPrompt = this.zhalaPrompts.buildContinueInterviewUserPrompt(
          '', // userAnswer vazio - não aplicável aqui
          conversationHistory,
          context, // Passar context para verificar estado
        );

        this.logger.log('Calling AI adapter to generate next interview question');

        const aiAdapter = this.aiAdapterFactory.createInterviewAdapter();
        const model = this.aiAdapterFactory.getModelForAgent('INTERVIEW');

        aiResponse = await aiAdapter.generateText({
          prompt: userPrompt,
          systemPrompt: universalSystemPrompt, // Universal como system-only context fixo
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
            },
          ],
          maxTokens: 1000,
          temperature: 0.7,
          model,
        });

        // Para perguntas subsequentes, apenas uma pergunta
        questions = [aiResponse.content.trim()];
        this.logger.log('Generated next interview question');
      }

      // 9. Salvar cada pergunta como mensagem AGENT separada
      const savedAgentMessages: BuilderConversation[] = [];
      const tokensPerQuestion = aiResponse ? Math.floor(aiResponse.tokensUsed / Math.max(questions.length, 1)) : 0;
      
      for (const question of questions) {
        const agentMessage = BuilderConversation.createAgentMessage(
          request.projectId,
          AgentTypeEnum.INTERVIEWER,
          question,
          {
            tokensUsed: tokensPerQuestion,
            model: aiResponse?.model || '',
            finishReason: aiResponse?.finishReason,
            runId: updatedRun.runId,
          },
          savedSnapshot.id, // snapshotId
        );

        const savedMessage = await this.conversationRepository.save(agentMessage);
        savedAgentMessages.push(savedMessage);
        this.logger.log(`Agent message created: ${savedMessage.id}`);
      }

      // 10. Atualizar tokens no contexto
      if (aiResponse) {
        context.addTokensUsed(aiResponse.tokensUsed);
        await this.contextRepository.update(context);
      }

      // 11. Contar mensagens para estado da entrevista
      const allMessages = await this.conversationRepository.findByProjectId(request.projectId);
      const agentMessages = allMessages.filter(m => m.isAgentMessage());

      // 12. StepTitle é fixo para primeira etapa
      const stepTitle = 'Etapa 1 - Perguntas';

      // 13. Retornar resposta com a primeira pergunta (para compatibilidade) e todas as perguntas
      const firstMessage = savedAgentMessages[0];
      const allQuestionsContent = savedAgentMessages.map(m => m.content).join('\n\n');

      return {
        success: true,
        question: {
          id: firstMessage.id,
          content: allQuestionsContent, // Retornar todas as perguntas juntas
          agentType: firstMessage.agentType || AgentTypeEnum.INTERVIEWER,
          createdAt: firstMessage.createdAt,
          stepTitle, // Título do step (ex: "Step 1 - Solicitação")
          introText, // Texto introdutório
        },
        run: {
          id: updatedRun.id,
          runId: updatedRun.runId,
          agentType: updatedRun.agentType,
          status: updatedRun.status,
          startedAt: updatedRun.startedAt,
        },
        interviewState: {
          projectId: request.projectId,
          totalQuestions: agentMessages.length,
          currentQuestion: agentMessages.length,
          isComplete: false,
        },
        message: `Entrevista iniciada com sucesso. ${questions.length} perguntas geradas.`,
      };
    } catch (error) {
      this.logger.error(`Error starting interview: ${error.message}`, error.stack);

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido ao iniciar entrevista',
      };
    }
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


  /**
   * Parse texto introdutório e perguntas da resposta da IA
   * Formato esperado: texto introdutório (sem numeração) + linha em branco + perguntas numeradas
   */
  private parseIntroAndQuestions(content: string): { introText: string; questions: string[] } {
    const cleanedContent = content.trim().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = cleanedContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    let introText = '';
    const questions: string[] = [];
    let foundFirstQuestion = false;

    // Procurar pela primeira pergunta numerada (1., 2., etc.)
    const firstQuestionIndex = lines.findIndex(line => /^\d+[.)]\s+/.test(line));

    if (firstQuestionIndex > 0) {
      // Há texto antes da primeira pergunta - esse é o intro
      introText = lines.slice(0, firstQuestionIndex).join(' ').trim();
      foundFirstQuestion = true;
    } else if (firstQuestionIndex === 0) {
      // Primeira linha já é uma pergunta - não há intro
      foundFirstQuestion = true;
    }

    // Extrair perguntas numeradas
    if (foundFirstQuestion) {
      const questionLines = lines.slice(firstQuestionIndex);
      
      // Tentar extrair perguntas numeradas
      const numberedPattern = /^\d+[.)]\s*(.+)$/;
      
      for (const line of questionLines) {
        const match = line.match(numberedPattern);
        if (match) {
          const question = match[1].trim();
          if (question.length > 5) {
            questions.push(question);
          }
        }
      }
    }

    // Se não encontrou perguntas numeradas, tentar outras estratégias
    if (questions.length === 0) {
      // Fallback: dividir por linhas que parecem perguntas
      const questionWords = ['qual', 'quais', 'como', 'onde', 'quando', 'por que', 'porque', 'quem', 'o que', 'que', 'você', 'seu', 'sua', 'precisa', 'tem', 'possui'];
      const potentialQuestions = lines.filter(line => {
        const lower = line.toLowerCase();
        return lower.endsWith('?') || 
               questionWords.some(word => lower.startsWith(word)) ||
               (line.length > 20 && !lower.startsWith('importante') && !lower.startsWith('formato'));
      });

      if (potentialQuestions.length >= 3) {
        questions.push(...potentialQuestions.slice(0, 5)); // Máximo 5
        // Se não tinha intro antes, usar as primeiras linhas que não são perguntas
        if (!introText && firstQuestionIndex === -1) {
          const nonQuestionLines = lines.filter(l => !potentialQuestions.includes(l));
          if (nonQuestionLines.length > 0) {
            introText = nonQuestionLines.slice(0, 3).join(' ').trim();
          }
        }
      }
    }

    // Se ainda não tem intro, usar texto padrão
    if (!introText || introText.length < 10) {
      introText = 'Para desenvolver seu projeto com sucesso, precisamos de algumas informações essenciais:';
    }

    // Garantir pelo menos 3 perguntas
    if (questions.length < 3) {
      this.logger.warn(`Only found ${questions.length} questions, expected at least 3. Using fallback.`);
      // Fallback: dividir o conteúdo em sentenças que parecem perguntas
      const sentences = cleanedContent.split(/[.!?]+/).filter(s => s.trim().length > 10);
      const questionSentences = sentences.filter(s => {
        const trimmed = s.trim();
        return trimmed.endsWith('?') || trimmed.length > 30;
      });
      
      if (questionSentences.length >= 3) {
        questions.length = 0; // Limpar perguntas anteriores
        questions.push(...questionSentences.slice(0, 5).map(s => s.trim()));
      } else {
        // Último fallback: usar o conteúdo como perguntas
        const fallbackQuestions = cleanedContent.split(/\n+/).filter(l => l.trim().length > 10);
        if (fallbackQuestions.length >= 3) {
          questions.length = 0;
          questions.push(...fallbackQuestions.slice(0, 5).map(q => q.trim()));
        }
      }
    }

    // Limitar a 5 perguntas no máximo
    if (questions.length > 5) {
      questions.splice(5);
    }

    this.logger.log(`Parsed intro: "${introText.substring(0, 50)}..." and ${questions.length} questions`);

    return { introText, questions };
  }


}

