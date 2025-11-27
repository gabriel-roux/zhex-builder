/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { IBuilderErrorRepository } from '../../repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../repositories/builder-auto-fix.repository.interface';
import { BuilderError } from '../../../domain/entities/builder-error';
import { BuilderAutoFix } from '../../../domain/entities/builder-auto-fix';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { ErrorTypeEnum } from '../../../domain/value-objects/error-type';
import { AutoFixTypeEnum } from '../../../domain/value-objects/auto-fix-type';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { LogAnalysisRequestDto, LogAnalysisResponseDto } from '../../../domain/dtos/log-analysis.dto';
import { forwardRef, Inject } from '@nestjs/common';
import { ApplyAutoFixUseCase } from '../autofix/apply-autofix.use-case';

export interface LogAnalysisRequest extends LogAnalysisRequestDto {}
export interface LogAnalysisResponse extends LogAnalysisResponseDto {}

@Injectable()
export class AnalyzeLogsUseCase {
  private readonly logger = new Logger(AnalyzeLogsUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    @Inject(forwardRef(() => ApplyAutoFixUseCase))
    private readonly applyAutoFixUseCase: ApplyAutoFixUseCase,
  ) {}

  async execute(request: LogAnalysisRequest): Promise<LogAnalysisResponse> {
    try {
      this.logger.log(`Analyzing logs for project: ${request.projectId}`);

      // 1. Validar projeto existe
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Buscar snapshot ativo
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado');
      }

      // 3. Analisar logs com IA (LogAgent)
      this.logger.log(`Analyzing ${request.logs.length} log entries...`);
      // Sonnet 4.5 para análise de logs
      const aiAdapter = this.aiAdapterFactory.createLogAnalysisAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('LOG_ANALYSIS');
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const xyronPersonality = this.xyronPrompts.buildXyronPersonalityPrompt();
      const logAnalysisSystemPrompt = this.xyronPrompts.buildLogAnalysisSystemPrompt();

      const analysisPrompt = this.xyronPrompts.buildLogAnalysisPrompt(request.logs, project.name);

      const aiResponse = await aiAdapter.generateText({
        prompt: analysisPrompt,
        systemPrompt: universalSystemPrompt,
        conversationHistory: [
          { role: 'system', content: xyronPersonality },
          { role: 'system', content: logAnalysisSystemPrompt },
        ],
        maxTokens: 4000,
        temperature: 0.2,
        model, // Claude Sonnet 4.5 para análise de logs
      });

      // Parsear resposta JSON
      let analysisResult: {
        errors: Array<{
          type: string;
          source: string;
          message: string;
          filePath?: string;
          lineNumber?: number;
          columnNumber?: number;
          stack?: string;
          explanation?: string;
        }>;
        summary: string;
      };

      try {
        // Limpar markdown code blocks se houver
        const cleanedContent = aiResponse.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        analysisResult = JSON.parse(cleanedContent);
      } catch (parseError) {
        this.logger.error(`Error parsing AI response: ${parseError.message}`);
        throw new Error(`Erro ao parsear resposta da IA: ${parseError.message}`);
      }

      if (!analysisResult.errors || !Array.isArray(analysisResult.errors)) {
        throw new Error('Resposta da IA inválida: errors não é um array');
      }

      this.logger.log(`Detected ${analysisResult.errors.length} errors from logs`);

      // 4. Criar BuilderError entities
      const createdErrors: BuilderError[] = [];
      for (const errorData of analysisResult.errors) {
        try {
          const builderError = BuilderError.create(
            request.projectId,
            errorData.type || ErrorTypeEnum.OTHER,
            errorData.message,
            {
              filePath: errorData.filePath,
              lineNumber: errorData.lineNumber,
              columnNumber: errorData.columnNumber,
              stack: errorData.stack,
            },
          );

          const savedError = await this.errorRepository.save(builderError);
          createdErrors.push(savedError);

          // Atualizar lastErrorId no arquivo (se filePath existir)
          if (errorData.filePath) {
            const file = await this.fileRepository.findByPath(request.projectId, errorData.filePath);
            if (file) {
              file.lastErrorId = savedError.id;
              await this.fileRepository.update(file);
            }
          }

          this.logger.log(`Error created: ${savedError.id} (${errorData.type})`);
        } catch (errorError: any) {
          this.logger.error(`Error creating BuilderError: ${errorError.message}`);
        }
      }

      // 5. Gerar AutoFixPlans para cada erro
      const createdAutoFixes: BuilderAutoFix[] = [];
      for (const error of createdErrors) {
        try {
          // Buscar conteúdo do arquivo se filePath existir
          let fileContent: string | undefined;
          if (error.filePath) {
            const file = await this.fileRepository.findByPath(request.projectId, error.filePath);
            fileContent = file?.content;
          }

          // Gerar AutoFixPlan com IA
          const fixPrompt = this.xyronPrompts.buildAutoFixPlanPrompt(
            {
              type: error.type,
              source: 'build',
              message: error.message,
              filePath: error.filePath,
              lineNumber: error.lineNumber,
              stack: error.stack,
            },
            fileContent,
            project.name,
          );

          const fixResponse = await aiAdapter.generateText({
            prompt: fixPrompt,
            systemPrompt: universalSystemPrompt,
            conversationHistory: [
              { role: 'system', content: xyronPersonality },
              { role: 'system', content: logAnalysisSystemPrompt },
            ],
            maxTokens: 3000,
            temperature: 0.2,
            model,
          });

          // Parsear resposta JSON
          let fixPlan: {
            fixType: string;
            filePath: string;
            summary: string;
            diff: string;
            explanation?: string;
          };

          try {
            const cleanedContent = fixResponse.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            fixPlan = JSON.parse(cleanedContent);
          } catch (parseError) {
            this.logger.warn(`Error parsing fix plan for error ${error.id}: ${parseError.message}`);
            continue;
          }

          // Criar BuilderAutoFix
          const autoFix = BuilderAutoFix.create(
            request.projectId,
            fixPlan.filePath || error.filePath || 'unknown',
            fixPlan.diff,
            fixPlan.summary,
            fixPlan.fixType || AutoFixTypeEnum.EDIT_FILE,
            {
              errorId: error.id,
            },
          );

          const savedAutoFix = await this.autoFixRepository.save(autoFix);
          createdAutoFixes.push(savedAutoFix);

          this.logger.log(`AutoFix plan created: ${savedAutoFix.id} for error ${error.id}`);
        } catch (fixError: any) {
          this.logger.error(`Error creating AutoFixPlan for error ${error.id}: ${fixError.message}`);
        }
      }

      // 6. Atualizar snapshot (v2.4.0)
      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'Log & Error Analysis Completed',
        '2.4.0',
        activeSnapshot.fileTree,
        AgentTypeEnum.CODE.toString(),
        `Análise de logs concluída. ${createdErrors.length} erros detectados, ${createdAutoFixes.length} planos de correção gerados.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase8Completed: true,
          errorsDetected: createdErrors.length,
          autoFixPlansGenerated: createdAutoFixes.length,
          errorSummary: analysisResult.summary,
          phase8CompletedAt: new Date().toISOString(),
          readyForAutoFix: createdAutoFixes.length > 0,
        },
        activeSnapshot.filesCount,
        activeSnapshot.linesOfCode,
        activeSnapshot.tokensUsed,
      );

      // Desativar snapshot anterior
      activeSnapshot.deactivate();
      await this.snapshotRepository.update(activeSnapshot);

      // Salvar novo snapshot
      const savedSnapshot = await this.snapshotRepository.save(updatedSnapshot);
      savedSnapshot.activate();
      await this.snapshotRepository.update(savedSnapshot);

      this.logger.log(`Snapshot updated: ${savedSnapshot.id} (${savedSnapshot.version})`);

      // 7. Se houver planos de correção, chamar automaticamente ApplyAutoFixUseCase (FASE 8)
      if (createdAutoFixes.length > 0) {
        this.logger.log(`Calling ApplyAutoFixUseCase to begin Phase 8 (AutoFix)...`);
        try {
          const autoFixResult = await this.applyAutoFixUseCase.execute({
            projectId: request.projectId,
            autoRebuild: true, // Rebuild automático após correções
          });

          if (!autoFixResult.success) {
            this.logger.warn(`ApplyAutoFixUseCase failed: ${autoFixResult.error}`);
          } else {
            this.logger.log(`✅ Phase 8 (AutoFix) completed: ${autoFixResult.fixesApplied || 0} fixes applied`);
            // FASE 9 (Preview) será chamada automaticamente pelo ApplyAutoFixUseCase se autoRebuild: true
          }
        } catch (autoFixError: any) {
          this.logger.error(`Error in automatic AutoFix: ${autoFixError.message}`, autoFixError.stack);
          // Não falhar o fluxo, apenas logar o erro
        }
      } else {
        this.logger.log(`No auto-fix plans generated. Skipping Phase 8 (AutoFix).`);
      }

      // 8. Disparar evento build.logAnalysis.completed
      this.logger.log(
        `📢 Event: build.logAnalysis.completed dispatched for project: ${request.projectId}`,
      );

      // 9. Retornar resposta
      return {
        success: true,
        errorsDetected: createdErrors.length,
        errors: createdErrors.map(e => ({
          id: e.id,
          type: e.type,
          source: 'build',
          message: e.message,
          filePath: e.filePath,
          lineNumber: e.lineNumber,
          explanation: analysisResult.errors.find(er => er.message === e.message)?.explanation,
        })),
        autoFixPlans: createdAutoFixes.map(af => ({
          id: af.id,
          errorId: af.errorId || '',
          filePath: af.filePath,
          fixType: af.fixType,
          summary: af.summary,
          diff: af.diff,
        })),
        summary: analysisResult.summary,
        snapshot: {
          id: savedSnapshot.id,
          version: savedSnapshot.version,
        },
        message: `Análise de logs concluída! ${createdErrors.length} erros detectados, ${createdAutoFixes.length} planos de correção gerados.`,
      };
    } catch (error: any) {
      this.logger.error(`Error analyzing logs: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao analisar logs',
        message: `Erro ao analisar logs: ${error.message}`,
      };
    }
  }
}

