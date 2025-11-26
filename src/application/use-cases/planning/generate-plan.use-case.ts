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
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { ZhalaPromptsProvider } from '../../providers/zhala-prompts.provider';
import { GeneratePlanRequestDto, GeneratePlanResponseDto } from '../../../domain/dtos/planning.dto';

export interface GeneratePlanRequest extends GeneratePlanRequestDto {}
export interface GeneratePlanResponse extends GeneratePlanResponseDto {}

@Injectable()
export class GeneratePlanUseCase {
  private readonly logger = new Logger(GeneratePlanUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly zhalaPrompts: ZhalaPromptsProvider,
  ) {}

  async execute(request: GeneratePlanRequest): Promise<GeneratePlanResponse> {
    try {
      this.logger.log(`Generating plan for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar contexto existe e tem dados da entrevista
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      // Verificar se já tem dados estruturados da entrevista
      if (!context.summary) {
        throw new Error('Entrevista não foi concluída. Dados estruturados não encontrados no contexto.');
      }

      // 3. Buscar ou criar AgentRun do PLANNER
      let plannerRun: BuilderAgentRun;
      if (request.agentRunId) {
        plannerRun = await this.agentRunRepository.findById(request.agentRunId);
        if (!plannerRun) {
          throw new Error('AgentRun não encontrado');
        }
        if (plannerRun.agentType !== AgentTypeEnum.PLANNER) {
          throw new Error('AgentRun não é do tipo PLANNER');
        }
        if (plannerRun.projectId !== request.projectId) {
          throw new Error('AgentRun não pertence ao projeto');
        }
      } else {
        // Criar novo AgentRun para o PLANNER
        plannerRun = BuilderAgentRun.create(
          request.projectId,
          AgentTypeEnum.PLANNER,
          {}, // input vazio inicialmente
        );
        plannerRun = await this.agentRunRepository.save(plannerRun);
        this.logger.log(`New Planner AgentRun created: ${plannerRun.id}`);
      }

      // 4. Marcar AgentRun como RUNNING
      plannerRun.start();
      await this.agentRunRepository.update(plannerRun);
      this.logger.log(`Planner AgentRun marked as RUNNING: ${plannerRun.id}`);

      // 5. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);

      // 6. Extrair dados estruturados do contexto
      // Assumindo que o contexto.summary contém os dados estruturados salvos como JSON string
      let structuredData: any = null;
      try {
        // Tentar parsear se for JSON string, senão usar como objeto
        if (typeof context.summary === 'string') {
          structuredData = JSON.parse(context.summary);
        } else {
          structuredData = context.summary;
        }
      } catch (parseError) {
        this.logger.warn('Could not parse structured data from context.summary, using raw summary');
        structuredData = { resumo: context.summary };
      }

      // 7. Gerar documentos de planejamento usando IA - Execução paralela para otimizar tempo
      const aiAdapter = this.aiAdapterFactory.createPlanningAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('PLANNING');

            this.logger.log('Generating planning documents in parallel...');

            // Preparar system prompt (compartilhado por todos)
            // Universal prompt separado (system-only) + prompt específico da fase
            const universalSystemPrompt = this.zhalaPrompts.buildZhalaUniversalSystemPrompt();
            const phaseSystemPrompt = this.zhalaPrompts.buildPlanningSystemPrompt(
              project.name,
              project.prompt,
              structuredData,
            );

      // Preparar todos os prompts
      const requirementsPrompt = this.zhalaPrompts.buildRequirementsPrompt(
        structuredData,
        project.name,
        project.stackType,
      );
      const designPrompt = this.zhalaPrompts.buildDesignPrompt(structuredData, project.name);
      const tasksPrompt = this.zhalaPrompts.buildTasksPrompt(
        structuredData,
        project.name,
        project.stackType,
      );
      const architecturePrompt = this.zhalaPrompts.buildArchitecturePrompt(
        structuredData,
        project.name,
        project.stackType,
        project.framework,
        project.language,
      );
      const summaryPrompt = this.zhalaPrompts.buildSummaryPrompt(
        structuredData,
        project.name,
        project.prompt,
      );

      // Executar todas as chamadas em paralelo usando Promise.all
      const [
        requirementsResponse,
        designResponse,
        tasksResponse,
        architectureResponse,
        summaryResponse,
      ] = await Promise.all([
        // 7.1. Gerar requirements.md
        aiAdapter.generateText({
          prompt: requirementsPrompt,
          systemPrompt: universalSystemPrompt, // Universal como system-only context fixo
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
            },
          ],
          maxTokens: 3500, // Aumentado para evitar cortes
          temperature: 0.3,
          model,
          timeout: 180000, // 3 minutos para operações de planejamento
        }),
        // 7.2. Gerar design.md
        aiAdapter.generateText({
          prompt: designPrompt,
          systemPrompt: universalSystemPrompt,
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt,
            },
          ],
          maxTokens: 2800, // Aumentado para evitar cortes
          temperature: 0.4,
          model,
          timeout: 180000,
        }),
        // 7.3. Gerar tasks.md
        aiAdapter.generateText({
          prompt: tasksPrompt,
          systemPrompt: universalSystemPrompt,
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt,
            },
          ],
          maxTokens: 3000, // Aumentado para evitar cortes
          temperature: 0.3,
          model,
          timeout: 180000,
        }),
        // 7.4. Gerar architecture.md
        aiAdapter.generateText({
          prompt: architecturePrompt,
          systemPrompt: universalSystemPrompt,
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt,
            },
          ],
          maxTokens: 4000, // Aumentado para evitar cortes
          temperature: 0.3,
          model,
          timeout: 180000,
        }),
        // 7.5. Gerar summary.md
        aiAdapter.generateText({
          prompt: summaryPrompt,
          systemPrompt: universalSystemPrompt,
          conversationHistory: [
            {
              role: 'system',
              content: phaseSystemPrompt,
            },
          ],
          maxTokens: 3000, // Aumentado para evitar cortes
          temperature: 0.4,
          model,
          timeout: 180000,
        }),
      ]);

      // Função helper para limpar markdown code blocks e nomes de arquivo
      const cleanMarkdown = (content: string): string => {
        let cleaned = content.trim();
        
        // Remove ```markdown filename.md no início (com qualquer nome de arquivo)
        cleaned = cleaned.replace(/^```markdown\s+[\w\-\.]+\.md\s*/i, '');
        cleaned = cleaned.replace(/^```markdown\s*[\w\-\.]+\.md\s*/i, '');
        
        // Remove ```markdown no início (sem nome de arquivo)
        cleaned = cleaned.replace(/^```markdown\s*/i, '');
        
        // Remove ```markdown no meio (caso tenha)
        cleaned = cleaned.replace(/\s*```markdown\s*/gi, '');
        
        // Remove ``` no início (caso não tenha markdown)
        cleaned = cleaned.replace(/^```\s*/, '');
        
        // Remove ``` no final
        cleaned = cleaned.replace(/\s*```\s*$/, '');
        
        // Remove múltiplas ocorrências de ``` no final
        cleaned = cleaned.replace(/\s*```+\s*$/g, '');
        
        // Remove linhas que contenham apenas nomes de arquivo (ex: "summary.md", "tasks.md")
        cleaned = cleaned.replace(/^[\w\-\.]+\.md\s*$/gim, '');
        
        return cleaned.trim();
      };

      // Extrair e limpar resultados
      const requirements = cleanMarkdown(requirementsResponse.content);
      const design = cleanMarkdown(designResponse.content);
      const tasks = cleanMarkdown(tasksResponse.content);
      const architecture = cleanMarkdown(architectureResponse.content);
      const summary = cleanMarkdown(summaryResponse.content);

      // Calcular total de tokens usados
      const totalTokensUsed =
        requirementsResponse.tokensUsed +
        designResponse.tokensUsed +
        tasksResponse.tokensUsed +
        architectureResponse.tokensUsed +
        summaryResponse.tokensUsed;

      this.logger.log(
        `All planning documents generated in parallel. Total tokens: ${totalTokensUsed}`,
      );
      this.logger.log(
        `Documents: Requirements (${requirementsResponse.tokensUsed}), Design (${designResponse.tokensUsed}), Tasks (${tasksResponse.tokensUsed}), Architecture (${architectureResponse.tokensUsed}), Summary (${summaryResponse.tokensUsed})`,
      );

      // 8. Atualizar contexto com os documentos gerados
      context.requirements = requirements;
      context.design = design;
      context.tasks = tasks;
      context.architecture = architecture;
      context.summary = summary; // Atualizar summary com o novo documento
      context.lastUpdateBy = AgentTypeEnum.PLANNER;
      context.addTokensUsed(totalTokensUsed);
      await this.contextRepository.update(context);
      this.logger.log('Context updated with planning documents');

      // 9. Marcar AgentRun como COMPLETED
      plannerRun.complete();
      await this.agentRunRepository.update(plannerRun);
      this.logger.log(`Planner AgentRun marked as COMPLETED: ${plannerRun.id}`);

      // 10. Atualizar status do projeto para DESIGNING
      project.status = ProjectStatusEnum.DESIGNING;
      project.progress = 25; // 25% após planejamento completo
      await this.projectRepository.update(project);
      this.logger.log(`Project status updated to DESIGNING: ${project.id}`);

      // 11. Criar snapshot "Planning Completed"
      const planningSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Planning Completed',
        '2.0.0',
        {}, // fileTree ainda vazio (será preenchido pelo CodeAgent)
        AgentTypeEnum.PLANNER.toString(),
        'Estado do projeto após conclusão do planejamento',
        {
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          architecture: context.architecture,
          summary: context.summary,
        },
        {
          plannerRunId: plannerRun.id,
          plannerRunRunId: plannerRun.runId,
          completedAt: plannerRun.finishedAt?.toISOString(),
          documentsGenerated: {
            requirements: !!requirements,
            design: !!design,
            tasks: !!tasks,
            architecture: !!architecture,
            summary: !!summary,
          },
        },
        0, // filesCount
        0, // linesOfCode
        context.tokensUsed,
      );
      const savedPlanningSnapshot = await this.snapshotRepository.save(planningSnapshot);
      this.logger.log(`Planning snapshot created: ${savedPlanningSnapshot.id} (${savedPlanningSnapshot.version})`);

      // 12. Desativar snapshot anterior (se houver)
      if (activeSnapshot) {
        activeSnapshot.deactivate();
        await this.snapshotRepository.update(activeSnapshot);
      }

      // 13. Ativar snapshot de planejamento
      savedPlanningSnapshot.activate();
      await this.snapshotRepository.update(savedPlanningSnapshot);

      // 14. Planejamento concluído - aguardando aprovação do usuário
      // O build.start será disparado pelo StartBuildUseCase quando o usuário aprovar explicitamente
      this.logger.log(
        `✅ Planning completed for project: ${request.projectId}. ` +
          `Waiting for user approval via StartBuildUseCase to begin code generation.`,
      );

      // 15. Retornar resposta
      return {
        success: true,
        plan: {
          requirements,
          design,
          tasks,
          architecture,
          summary,
        },
        snapshot: {
          id: savedPlanningSnapshot.id,
          version: savedPlanningSnapshot.version,
          name: savedPlanningSnapshot.name,
          createdAt: savedPlanningSnapshot.createdAt,
        },
        project: {
          id: project.id,
          status: project.status,
          progress: project.progress,
        },
        run: {
          id: plannerRun.id,
          runId: plannerRun.runId,
          agentType: plannerRun.agentType,
          status: plannerRun.status,
          completedAt: plannerRun.finishedAt,
        },
        message: 'Plano gerado com sucesso! O projeto está pronto para iniciar a fase de desenvolvimento.',
      };
    } catch (error) {
      this.logger.error(`Error generating plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar plano',
        message: `Erro ao gerar plano: ${error.message}`,
      };
    }
  }
}

