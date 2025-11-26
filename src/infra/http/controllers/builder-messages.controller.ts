/* eslint-disable prettier/prettier */

import { Controller, Post, Get, Param, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser } from '../../auth/user.decorator';
import { JwtUserPayload } from '../../auth/jwt.payload';
import { IBuilderProjectRepository } from '../../../application/repositories/builder-project.repository.interface';
import { IBuilderConversationRepository } from '../../../application/repositories/builder-conversation.repository.interface';
import { IBuilderContextRepository } from '../../../application/repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../../application/repositories/builder-file.repository.interface';
import { ProcessMessageUseCase } from '../../../application/use-cases/messages/process-message.use-case';
import { ProcessMessageRequestDto, GetMessagesResponseDto } from '../../../domain/dtos/message.dto';
import { AIAdapterFactory } from '../../../application/factories/ai-adapter.factory';
import { ZhalaPromptsProvider } from '../../../application/providers/zhala-prompts.provider';
import { XyronPromptsProvider } from '../../../application/providers/xyron-prompts.provider';
import { EngineerPlanUseCase } from '../../../application/use-cases/engineering/engineer-plan.use-case';
import { GeneratePlanUseCase } from '../../../application/use-cases/planning/generate-plan.use-case';
import { CodeAgentStartUseCase } from '../../../application/use-cases/code-agent/code-agent-start.use-case';
import { GenerateRootStructureUseCase } from '../../../application/use-cases/code-agent/generate-root-structure.use-case';
import { GenerateBackendUseCase } from '../../../application/use-cases/code-agent/generate-backend.use-case';

@Controller('builder/projects/:projectId/messages')
@UseGuards(JwtAuthGuard)
export class BuilderMessagesController {
  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly conversationRepository: IBuilderConversationRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly zhalaPrompts: ZhalaPromptsProvider,
    private readonly xyronPrompts: XyronPromptsProvider,
  ) {}

  @Post()
  async processMessage(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
    @Body() dto: ProcessMessageRequestDto,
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

    // Instanciar use cases necessários para o ProcessMessageUseCase
    // Ordem: primeiro os use cases que não dependem de outros, depois os que dependem
    // Nota: GenerateBackendUseCase precisa de GenerateFrontendUseCase, mas vamos simplificar
    // criando apenas o necessário para o fluxo funcionar
    const generateBackendUseCase = new GenerateBackendUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      null as any, // GenerateFrontendUseCase será criado depois se necessário
    );

    const generateRootStructureUseCase = new GenerateRootStructureUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      generateBackendUseCase,
    );

    const codeAgentStartUseCase = new CodeAgentStartUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      generateRootStructureUseCase,
    );

    const engineerPlanUseCase = new EngineerPlanUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      codeAgentStartUseCase,
    );

    const generatePlanUseCase = new GeneratePlanUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.aiAdapterFactory,
      this.zhalaPrompts,
    );

    const useCase = new ProcessMessageUseCase(
      this.projectRepository,
      this.conversationRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.aiAdapterFactory,
      this.zhalaPrompts,
      this.xyronPrompts,
      engineerPlanUseCase,
      generatePlanUseCase,
    );

    return useCase.execute({
      ...dto,
      projectId,
      userId: user.id,
    });
  }

  @Get()
  async getMessages(
    @CurrentUser() user: JwtUserPayload,
    @Param('projectId') projectId: string,
  ): Promise<GetMessagesResponseDto> {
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

    const messages = await this.conversationRepository.findByProjectId(projectId);

    return {
      success: true,
      messages: messages.map(m => ({
        id: m.id,
        content: m.content,
        role: m.isUserMessage() ? 'user' : m.isAgentMessage() ? 'agent' : 'system',
        agentType: m.agentType,
        createdAt: m.createdAt,
      })),
    };
  }
}

