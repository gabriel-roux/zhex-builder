/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { BuilderAgentRun } from '../../../domain/entities/builder-agent-run';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { EngineerPlanRequestDto, EngineerPlanResponseDto } from '../../../domain/dtos/engineering.dto';
import { CodeAgentStartUseCase } from '../code-agent/code-agent-start.use-case';

export interface EngineerPlanRequest extends EngineerPlanRequestDto {}
export interface EngineerPlanResponse extends EngineerPlanResponseDto {}

@Injectable()
export class EngineerPlanUseCase {
  private readonly logger = new Logger(EngineerPlanUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly codeAgentStartUseCase: CodeAgentStartUseCase,
  ) {}

  async execute(request: EngineerPlanRequest): Promise<EngineerPlanResponse> {
    try {
      this.logger.log(`Generating engineering plan for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Validar contexto existe
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context) {
        throw new Error('Context não encontrado para o projeto');
      }

      // Fallback Mode: Detectar documentos faltantes (não mais erro fatal)
      const missingDocs: string[] = [];
      if (!context.requirements) missingDocs.push('requirements.md');
      if (!context.design) missingDocs.push('design.md');
      if (!context.tasks) missingDocs.push('tasks.md');
      if (!context.architecture) missingDocs.push('architecture.md');
      if (!context.summary) missingDocs.push('summary.md');

      if (missingDocs.length > 0) {
        this.logger.warn(`⚠️ Fallback Mode: Documentos faltantes: ${missingDocs.join(', ')}. XYRON tentará inferir ou usar fallback.`);
      }

      // Se faltar requirements.md, não pode continuar (crítico)
      if (!context.requirements) {
        throw new Error('requirements.md é obrigatório. Execute o GeneratePlanUseCase primeiro.');
      }

      // 3. Buscar ou criar AgentRun do ENGINEER
      let engineerRun: BuilderAgentRun;
      if (request.builderRunId) {
        // Se foi passado um builderRunId, usar como triggeredBy
        const builderRun = await this.agentRunRepository.findById(request.builderRunId);
        if (!builderRun) {
          throw new Error('BuilderRun não encontrado');
        }
      }

      // Criar novo AgentRun para o ENGINEER
      engineerRun = BuilderAgentRun.create(
        request.projectId,
        AgentTypeEnum.ENGINEER,
        {
          triggeredBy: request.builderRunId || 'system',
          planningDocuments: {
            hasRequirements: !!context.requirements,
            hasDesign: !!context.design,
            hasTasks: !!context.tasks,
            hasArchitecture: !!context.architecture,
            hasSummary: !!context.summary,
          },
        },
      );
      engineerRun = await this.agentRunRepository.save(engineerRun);
      this.logger.log(`Engineer AgentRun created: ${engineerRun.id}`);

      // 4. Marcar AgentRun como RUNNING
      engineerRun.start();
      await this.agentRunRepository.update(engineerRun);
      this.logger.log(`Engineer AgentRun marked as RUNNING: ${engineerRun.id}`);

      // 5. Buscar snapshot ativo atual
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);

      // 6. Buscar arquivos existentes para Context Binding Layer
      const existingFiles = await this.fileRepository.findByProjectId(request.projectId);
      const existingFilePaths = existingFiles.map(f => f.path);
      this.logger.log(`Context Binding: ${existingFilePaths.length} arquivos existentes no projeto`);

      // 7. Gerar engineering-plan.json usando IA - Opus 4.1 para engenharia
      // Universal prompt separado (system-only) + prompt específico da fase
      const universalSystemPrompt = this.xyronPrompts.buildXyronUniversalSystemPrompt();
      const phaseSystemPrompt = this.xyronPrompts.buildEngineeringSystemPrompt(
        project.name,
        project.stackType,
        project.framework,
        project.language,
      );

      const engineeringPrompt = this.xyronPrompts.buildEngineeringPlanPrompt(
        context.requirements || null,
        context.design || null,
        context.tasks || null,
        context.architecture || null,
        context.summary || null,
        project.name,
        project.stackType,
        project.framework,
        project.language,
        existingFilePaths.length > 0 ? existingFilePaths : undefined,
      );

      this.logger.log('Calling AI adapter to generate engineering plan...');

      // Criar adapter via factory - usar Claude Opus 4.1 para engenharia
      const aiAdapter = this.aiAdapterFactory.createEngineeringAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('ENGINEERING');

      // Passar universal como systemPrompt separado (system-only context fixo)
      // Passar phase-specific como mensagem de sistema no conversationHistory (para OpenAI)
      // ou combinado com user prompt (para Anthropic que não suporta múltiplas mensagens de sistema)
      const aiResponse = await aiAdapter.generateText({
        prompt: engineeringPrompt,
        systemPrompt: universalSystemPrompt, // Universal prompt como system-only context fixo
        conversationHistory: [
          {
            role: 'system',
            content: phaseSystemPrompt, // Phase-specific como mensagem de sistema separada
          },
        ],
        maxTokens: 8000, // Plano de engenharia pode ser grande
        temperature: 0.2, // Baixa temperatura para respostas mais estruturadas
        model, // Claude Opus 4.1 para engenharia
      });

      // 7. Parsear JSON da resposta
      let engineeringPlan: any = null;
      try {
        // Extrair JSON da resposta (pode ter texto antes/depois)
        const jsonMatch = aiResponse.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          engineeringPlan = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in AI response');
        }
      } catch (parseError) {
        this.logger.error(`Error parsing engineering plan JSON: ${parseError.message}`);
        throw new Error(`Erro ao parsear engineering-plan.json: ${parseError.message}`);
      }

      // 8. Validar estrutura básica do engineering plan
      if (!engineeringPlan.rootStructure || !engineeringPlan.buildPhases) {
        throw new Error('Engineering plan inválido: faltam campos obrigatórios (rootStructure, buildPhases)');
      }

      // 8.1. Validar shape dos arrays (validação extra)
      if (!Array.isArray(engineeringPlan.rootStructure)) {
        throw new Error('Engineering plan inválido: rootStructure deve ser uma lista.');
      }

      if (!Array.isArray(engineeringPlan.buildPhases)) {
        throw new Error('Engineering plan inválido: buildPhases deve ser uma lista.');
      }

      // Validar que buildPhases contém objetos com tasks
      for (const phase of engineeringPlan.buildPhases) {
        if (!phase.tasks || !Array.isArray(phase.tasks)) {
          throw new Error(`Engineering plan inválido: buildPhases[${phase.phase || 'unknown'}] deve ter tasks como array.`);
        }
      }

      // 9. Atualizar contexto com o plano de engenharia
      const engineeringPlanJson = JSON.stringify(engineeringPlan);
      context.engineeringPlan = engineeringPlanJson;
      context.lastUpdateBy = AgentTypeEnum.ENGINEER;
      
      // Log tokens used antes de adicionar ao contexto
      this.logger.log(`Engineering plan tokens used: ${aiResponse.tokensUsed}`);
      
      context.addTokensUsed(aiResponse.tokensUsed);
      await this.contextRepository.update(context);
      this.logger.log(`Engineering plan saved to context (size: ${engineeringPlanJson.length} chars)`);

      // 10. Marcar AgentRun como COMPLETED
      engineerRun.complete();
      await this.agentRunRepository.update(engineerRun);
      this.logger.log(`Engineer AgentRun marked as COMPLETED: ${engineerRun.id}`);

      // 11. Atualizar status do projeto para CODING_PREP
      project.status = ProjectStatusEnum.CODING_PREP;
      project.progress = 40; // 40% após engenharia completa
      await this.projectRepository.update(project);
      this.logger.log(`Project status updated to CODING_PREP (progress: 40%): ${project.id}`);

      // 12. Criar snapshot "Engineering Completed"
      const engineeringSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Engineering Completed',
        '2.2.0',
        {}, // fileTree ainda vazio (será preenchido pelo CodeAgent)
        AgentTypeEnum.ENGINEER.toString(),
        'Estado do projeto após conclusão do plano de engenharia',
        {
          requirements: context.requirements,
          design: context.design,
          tasks: context.tasks,
          architecture: context.architecture,
          summary: context.summary,
          engineeringPlan: engineeringPlan, // Objeto parsed, não string JSON
        },
        {
          engineerRunId: engineerRun.id,
          engineerRunRunId: engineerRun.runId,
          completedAt: engineerRun.finishedAt?.toISOString(),
          buildPhases: engineeringPlan.buildPhases?.length || 0,
          totalTasks: engineeringPlan.buildPhases?.reduce(
            (sum: number, phase: any) => sum + (phase.tasks?.length || 0),
            0,
          ) || 0,
        },
        0, // filesCount
        0, // linesOfCode
        context.tokensUsed,
      );
      const savedEngineeringSnapshot = await this.snapshotRepository.save(engineeringSnapshot);
      this.logger.log(`Engineering snapshot created: ${savedEngineeringSnapshot.id} (${savedEngineeringSnapshot.version})`);

      // 13. Desativar snapshot anterior (se houver)
      if (activeSnapshot) {
        activeSnapshot.deactivate();
        await this.snapshotRepository.update(activeSnapshot);
      }

      // 14. Ativar snapshot de engenharia
      savedEngineeringSnapshot.activate();
      await this.snapshotRepository.update(savedEngineeringSnapshot);

      // 15. Chamar automaticamente o CodeAgentStartUseCase para iniciar geração de código
      this.logger.log('Calling CodeAgentStartUseCase to begin code generation...');
      const codeAgentResult = await this.codeAgentStartUseCase.execute({
        projectId: request.projectId,
        engineerRunId: engineerRun.id,
      });

      if (!codeAgentResult.success) {
        this.logger.error(`CodeAgentStartUseCase failed: ${codeAgentResult.error}`);
        throw new Error(`Erro ao iniciar CodeAgent: ${codeAgentResult.error}`);
      }

      this.logger.log('CodeAgent started successfully');

      // 16. Retornar resposta
      return {
        success: true,
        engineeringPlan,
        run: {
          id: engineerRun.id,
          runId: engineerRun.runId,
          agentType: engineerRun.agentType,
          status: engineerRun.status,
          completedAt: engineerRun.finishedAt,
        },
        snapshot: {
          id: savedEngineeringSnapshot.id,
          version: savedEngineeringSnapshot.version,
          name: savedEngineeringSnapshot.name,
          createdAt: savedEngineeringSnapshot.createdAt,
        },
        project: {
          id: project.id,
          status: project.status,
          progress: project.progress,
        },
        message: 'Plano de engenharia gerado com sucesso! O CodeAgent pode iniciar a geração de código.',
      };
    } catch (error) {
      this.logger.error(`Error generating engineering plan: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao gerar plano de engenharia',
        message: `Erro ao gerar plano de engenharia: ${error.message}`,
      };
    }
  }
}

