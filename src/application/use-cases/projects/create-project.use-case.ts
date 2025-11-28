/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderConversationRepository } from '../../repositories/builder-conversation.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { BuilderProject } from '../../../domain/entities/builder-project';
import { BuilderContext } from '../../../domain/entities/builder-context';
import { BuilderConversation } from '../../../domain/entities/builder-conversation';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { BuilderAgentRun } from '../../../domain/entities/builder-agent-run';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { MessageRoleEnum } from '../../../domain/value-objects/message-role';
import { StackTypeEnum } from '../../../domain/value-objects/stack-type';
import { CreateProjectRequestDto, CreateProjectResponseDto } from '../../../domain/dtos/builder-project.dto';

export interface CreateProjectRequest extends CreateProjectRequestDto {}

export interface CreateProjectResponse extends CreateProjectResponseDto {}

@Injectable()
export class CreateProjectUseCase {
  private readonly logger = new Logger(CreateProjectUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
  ) {}

  async execute(request: CreateProjectRequest & { companyId: string }): Promise<CreateProjectResponse> {
    try {
      this.logger.log(`Creating project from prompt for company: ${request.companyId}`);

      // 1. Validar dados obrigatórios
      this.validateRequest(request);

      // 2. Gerar nome do projeto a partir do prompt (primeiras palavras)
      const projectName = this.generateProjectName(request.prompt);

      // 3. Criar BuilderProject com valores padrão (IA decidirá stack/framework depois)
      const project = BuilderProject.create(
        projectName,
        request.prompt,
        request.companyId,
        StackTypeEnum.FULLSTACK, // Padrão, será ajustado pelo PlannerAgent
        undefined, // description será gerado pelo PlannerAgent
        'nextjs', // Padrão, será ajustado pelo PlannerAgent
        'typescript', // Padrão, será ajustado pelo PlannerAgent
      );

      const savedProject = await this.projectRepository.save(project);
      this.logger.log(`Project created: ${savedProject.id}`);

      // 3. Criar BuilderContext vazio
      const context = BuilderContext.create(savedProject.id);
      const savedContext = await this.contextRepository.save(context);
      this.logger.log(`Context created: ${savedContext.id}`);

      // 4. Criar primeira mensagem USER (com o prompt inicial)
      const userMessage = BuilderConversation.createUserMessage(
        savedProject.id,
        request.prompt,
      );
      const savedUserMessage = await this.conversationRepository.save(userMessage);
      this.logger.log(`User message created: ${savedUserMessage.id}`);

      // 5. Criar primeira mensagem SYSTEM (Equipe IA)
      const systemMessageContent = this.generateWelcomeMessage(savedProject.name);
      const systemMessage = BuilderConversation.createSystemMessage(
        savedProject.id,
        systemMessageContent,
      );
      const savedSystemMessage = await this.conversationRepository.save(systemMessage);
      this.logger.log(`System message created: ${savedSystemMessage.id}`);

      // 6. Criar snapshot 0 (base)
      const baseSnapshot = BuilderSnapshot.create(
        savedProject.id,
        'Initial State',
        '0.0.0',
        {}, // fileTree vazio
        'system', // createdBy
        'Estado inicial do projeto antes do planejamento',
        {}, // context vazio
        {}, // agentState vazio
        0, // filesCount
        0, // linesOfCode
        0, // tokensUsed
      );
      const savedSnapshot = await this.snapshotRepository.save(baseSnapshot);
      this.logger.log(`Base snapshot created: ${savedSnapshot.id}`);

      // 7. Criar run PENDING do InterviewAgent
      const interviewRun = BuilderAgentRun.create(
        savedProject.id,
        AgentTypeEnum.INTERVIEWER,
        {
          projectId: savedProject.id,
          prompt: request.prompt,
          userMessageId: savedUserMessage.id,
          systemMessageId: savedSystemMessage.id,
          snapshotId: savedSnapshot.id,
        },
        undefined, // runId será gerado automaticamente
        'system', // triggeredBy
        undefined, // parentRunId
      );
      const savedRun = await this.agentRunRepository.save(interviewRun);
      this.logger.log(`Interview agent run created: ${savedRun.id} (${savedRun.runId})`);

      // 8. Retornar resposta completa
      return {
        success: true,
        project: {
          id: savedProject.id,
          name: savedProject.name,
          description: savedProject.description,
          prompt: savedProject.prompt,
          companyId: savedProject.companyId,
          stackType: savedProject.stackType,
          framework: savedProject.framework,
          language: savedProject.language,
          status: savedProject.status,
          progress: savedProject.progress,
          createdAt: savedProject.createdAt,
          updatedAt: savedProject.updatedAt,
        },
        context: {
          id: savedContext.id,
          projectId: savedContext.projectId,
        },
        initialRun: {
          id: savedRun.id,
          runId: savedRun.runId,
          agentType: savedRun.agentType,
          status: savedRun.status,
          startedAt: savedRun.startedAt,
        },
        message: 'Projeto criado com sucesso. O InterviewAgent está pronto para começar.',
      };
    } catch (error) {
      this.logger.error(`Error creating project: ${error.message}`, error.stack);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido ao criar projeto',
      };
    }
  }

  private validateRequest(request: CreateProjectRequest): void {
    if (!request.prompt || request.prompt.trim().length === 0) {
      throw new Error('Prompt é obrigatório');
    }

    if (request.prompt.length > 100000) {
      throw new Error('Prompt muito longo (máximo 100000 caracteres)');
    }
  }

  private generateProjectName(prompt: string): string {
    // Extrai as primeiras palavras do prompt para criar um nome temporário
    const words = prompt.trim().split(/\s+/).slice(0, 4);
    const baseName = words.join(' ').substring(0, 50);
    return baseName || 'Novo Projeto';
  }

  private generateWelcomeMessage(projectName: string): string {
    return `🎯 Olá! Sou a ZHALA, Lider do Time de Desenvolvimento do Zhex Vision.

Estou aqui para te ajudar a construir "${projectName}" do zero.

Vamos começar com uma entrevista guiada para entender exatamente o que você precisa. Vou fazer algumas perguntas estratégicas para garantir que criamos exatamente o projeto dos seus sonhos.

Pronto para começar? 🚀`;
  }
}

