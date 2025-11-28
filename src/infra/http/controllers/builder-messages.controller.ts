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
import { HektorPromptsProvider } from '../../../application/providers/hektor-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../../application/providers/shared-universal-prompts.provider';
import { EngineerPlanUseCase } from '../../../application/use-cases/engineering/engineer-plan.use-case';
import { GeneratePlanUseCase } from '../../../application/use-cases/planning/generate-plan.use-case';
import { CodeAgentStartUseCase } from '../../../application/use-cases/code-agent/code-agent-start.use-case';
import { GenerateRootStructureUseCase } from '../../../application/use-cases/code-agent/generate-root-structure.use-case';
import { GenerateBackendUseCase } from '../../../application/use-cases/code-agent/generate-backend.use-case';
import { GenerateFrontendUseCase } from '../../../application/use-cases/code-agent/generate-frontend.use-case';
import { GenerateUIUseCase } from '../../../application/use-cases/code-agent/generate-ui.use-case';
import { GenerateIntegrationUseCase } from '../../../application/use-cases/code-agent/generate-integration.use-case';
import { PhysicalBuildUseCase } from '../../../application/use-cases/physical-build/physical-build.use-case';
import { AnalyzeLogsUseCase } from '../../../application/use-cases/log-agent/analyze-logs.use-case';
import { ApplyAutoFixUseCase } from '../../../application/use-cases/autofix/apply-autofix.use-case';
import { StartPreviewUseCase } from '../../../application/use-cases/preview/start-preview.use-case';
import { IBuilderErrorRepository } from '../../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../../application/repositories/builder-auto-fix.repository.interface';
import { IBuilderLogRepository } from '../../../application/repositories/builder-log.repository.interface';
import { IBuilderPreviewRepository } from '../../../application/repositories/builder-preview.repository.interface';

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
    private readonly hektorPrompts: HektorPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly logRepository: IBuilderLogRepository,
    private readonly previewRepository: IBuilderPreviewRepository,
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
    
    // 1. Criar StartPreviewUseCase primeiro (não depende de outros)
    const startPreviewUseCase = new StartPreviewUseCase(
      this.projectRepository,
      this.previewRepository,
      this.snapshotRepository,
    );

    // 2. Criar ApplyAutoFixUseCase (depende de StartPreviewUseCase e PhysicalBuildUseCase)
    // Mas PhysicalBuildUseCase ainda não existe, então vamos criar depois
    
    // 3. Criar AnalyzeLogsUseCase (depende de ApplyAutoFixUseCase)
    // Mas ApplyAutoFixUseCase ainda não existe, então vamos criar depois
    
    // 4. Criar PhysicalBuildUseCase (depende de AnalyzeLogsUseCase)
    // Mas AnalyzeLogsUseCase ainda não existe, então vamos criar depois
    
    // 5. Agora criar AnalyzeLogsUseCase com ApplyAutoFixUseCase temporário (null)
    const analyzeLogsUseCase = new AnalyzeLogsUseCase(
      this.projectRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.errorRepository,
      this.autoFixRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
      null as any, // Será injetado depois
    );

    // 6. Criar PhysicalBuildUseCase (depende de AnalyzeLogsUseCase)
    const physicalBuildUseCase = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      analyzeLogsUseCase,
    );

    // 7. Criar ApplyAutoFixUseCase (depende de PhysicalBuildUseCase e StartPreviewUseCase)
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
      physicalBuildUseCase,
      startPreviewUseCase,
    );

    // 8. Atualizar AnalyzeLogsUseCase com ApplyAutoFixUseCase
    // Como não podemos atualizar depois da instanciação, vamos recriar
    const analyzeLogsUseCaseWithAutoFix = new AnalyzeLogsUseCase(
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

    // 9. Recriar PhysicalBuildUseCase com AnalyzeLogsUseCase atualizado
    const physicalBuildUseCaseWithLogs = new PhysicalBuildUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      analyzeLogsUseCaseWithAutoFix,
    );

    // 10. Criar GenerateIntegrationUseCase (depende de PhysicalBuildUseCase)
    const generateIntegrationUseCase = new GenerateIntegrationUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.hektorPrompts,
      this.sharedUniversalPrompts,
      physicalBuildUseCaseWithLogs,
    );

    // 2. Criar GenerateUIUseCase (não depende mais de GenerateIntegrationUseCase)
    const generateUIUseCase = new GenerateUIUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.hektorPrompts,
      this.sharedUniversalPrompts,
    );

    // 12. Criar GenerateFrontendUseCase (não depende mais de GenerateUIUseCase)
    const generateFrontendUseCase = new GenerateFrontendUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.hektorPrompts,
      this.sharedUniversalPrompts,
    );

    // 13. Criar GenerateBackendUseCase (depende de GenerateFrontendUseCase, GenerateUIUseCase e GenerateIntegrationUseCase)
    const generateBackendUseCase = new GenerateBackendUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
      generateFrontendUseCase,
      generateUIUseCase,
      generateIntegrationUseCase,
    );

    const generateRootStructureUseCase = new GenerateRootStructureUseCase(
      this.projectRepository,
      this.contextRepository,
      this.agentRunRepository,
      this.snapshotRepository,
      this.fileRepository,
      this.aiAdapterFactory,
      this.xyronPrompts,
      this.sharedUniversalPrompts,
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
      this.sharedUniversalPrompts,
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

