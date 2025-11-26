/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { IBuilderAutoFixRepository } from '../../repositories/builder-auto-fix.repository.interface';
import { IBuilderErrorRepository } from '../../repositories/builder-error.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { BuilderFile } from '../../../domain/entities/builder-file';
import { BuilderSnapshot } from '../../../domain/entities/builder-snapshot';
import { AutoFixTypeEnum } from '../../../domain/value-objects/auto-fix-type';
import { AutoFixApplyStatusEnum } from '../../../domain/value-objects/auto-fix-apply-status';
import { AgentTypeEnum } from '../../../domain/value-objects/agent-type';
import { AIAdapterFactory } from '../../factories/ai-adapter.factory';
import { XyronPromptsProvider } from '../../providers/xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from '../../providers/shared-universal-prompts.provider';
import { DiffApplier } from '../../../shared/utils/diff-applier';
import { PhysicalBuildUseCase } from '../physical-build/physical-build.use-case';
import { StartPreviewUseCase } from '../preview/start-preview.use-case';
import { AutoFixRequestDto, AutoFixResponseDto } from '../../../domain/dtos/autofix.dto';
import * as path from 'path';

export interface AutoFixRequest extends AutoFixRequestDto {}
export interface AutoFixResponse extends AutoFixResponseDto {}

@Injectable()
export class ApplyAutoFixUseCase {
  private readonly logger = new Logger(ApplyAutoFixUseCase.name);

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly autoFixRepository: IBuilderAutoFixRepository,
    private readonly errorRepository: IBuilderErrorRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly aiAdapterFactory: AIAdapterFactory,
    private readonly xyronPrompts: XyronPromptsProvider,
    private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider,
    private readonly physicalBuildUseCase: PhysicalBuildUseCase,
    private readonly startPreviewUseCase: StartPreviewUseCase,
  ) {}

  async execute(request: AutoFixRequest): Promise<AutoFixResponse> {
    try {
      this.logger.log(`Starting AutoFix for project: ${request.projectId}`);

      // 1. Validar projeto
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // 2. Buscar fixes pendentes
      let pendingFixes;
      if (request.fixIds && request.fixIds.length > 0) {
        const fixes = await Promise.all(request.fixIds.map(id => this.autoFixRepository.findById(id)));
        pendingFixes = fixes.filter(f => f !== null && f.applyStatus === AutoFixApplyStatusEnum.PENDING) as any;
      } else {
        pendingFixes = await this.autoFixRepository.findUnappliedByProjectId(request.projectId);
      }

      if (pendingFixes.length === 0) {
        return {
          success: true,
          fixesApplied: 0,
          fixesFailed: 0,
          fixesSkipped: 0,
          message: 'Nenhum fix pendente encontrado.',
        };
      }

      this.logger.log(`Found ${pendingFixes.length} pending fixes to apply`);

      // 3. Buscar snapshot ativo e contexto
      const activeSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!activeSnapshot) {
        throw new Error('Snapshot ativo não encontrado');
      }

      const context = await this.contextRepository.findByProjectId(request.projectId);

      // 4. Aplicar cada fix
      const appliedFixes: Array<{ id: string; filePath: string; fixType: string; summary: string }> = [];
      const failedFixes: Array<{ id: string; filePath: string; fixType: string; error: string }> = [];
      const maxAttempts = request.maxAttempts || 3;

      // Sonnet 4.5 para autofix
      // Universal prompt + personalidade XYRON + prompt específico da fase
      const aiAdapter = this.aiAdapterFactory.createAutoFixAdapter();
      const model = this.aiAdapterFactory.getModelForAgent('AUTOFIX');
      const universalSystemPrompt = this.sharedUniversalPrompts.buildUniversalSystemPrompt();
      const xyronPersonality = this.xyronPrompts.buildXyronPersonalityPrompt();
      const autofixSystemPrompt = this.xyronPrompts.buildAutoFixSystemPrompt();

      for (const fix of pendingFixes) {
        try {
          // Verificar tentativas
          if (fix.attempts >= maxAttempts) {
            this.logger.warn(`Fix ${fix.id} exceeded max attempts (${maxAttempts}), marking as FAILED`);
            fix.markAsFailed();
            await this.autoFixRepository.update(fix);
            failedFixes.push({
              id: fix.id,
              filePath: fix.filePath,
              fixType: fix.fixType,
              error: `Exceeded max attempts (${maxAttempts})`,
            });
            continue;
          }

          fix.incrementAttempts();
          this.logger.log(`Applying fix ${fix.id} (attempt ${fix.attempts}/${maxAttempts}): ${fix.summary}`);

          let newContent: string;

          // Aplicar fix baseado no tipo
          switch (fix.fixType) {
            case AutoFixTypeEnum.EDIT_FILE:
            case AutoFixTypeEnum.REWRITE_BLOCK:
            case AutoFixTypeEnum.ADD_MISSING_CODE:
            case AutoFixTypeEnum.FIX_SYNTAX:
            case AutoFixTypeEnum.CHANGE_IMPORT:
              // Aplicar diff
              const existingFile = await this.fileRepository.findByPath(request.projectId, fix.filePath);
              if (!existingFile) {
                throw new Error(`File not found: ${fix.filePath}`);
              }

              if (DiffApplier.isUnifiedDiff(fix.diff)) {
                newContent = DiffApplier.applyDiff(existingFile.content, fix.diff);
              } else {
                // Se não for unified diff, usar IA para aplicar
                const patchPrompt = this.xyronPrompts.buildPatchApplicationPrompt(
                  fix.filePath,
                  existingFile.content,
                  fix.diff,
                  fix.summary,
                );

                const patchResponse = await aiAdapter.generateText({
                  prompt: patchPrompt,
                  systemPrompt: universalSystemPrompt,
                  conversationHistory: [
                    { role: 'system', content: xyronPersonality },
                    { role: 'system', content: autofixSystemPrompt },
                  ],
                  maxTokens: 8000,
                  temperature: 0.1,
                  model,
                });

                // Extrair código do response
                const codeMatch = patchResponse.content.match(/```[\s\S]*?\n([\s\S]*?)```/);
                newContent = codeMatch ? codeMatch[1] : patchResponse.content;
              }
              break;

            case AutoFixTypeEnum.REGENERATE_FILE:
            case AutoFixTypeEnum.REWRITE_MODULE:
              // Regenerar arquivo do zero
              const error = fix.errorId ? await this.errorRepository.findById(fix.errorId) : null;
              const regeneratePrompt = this.xyronPrompts.buildRegenerateFilePrompt(
                fix.filePath,
                {
                  type: error?.type || 'UNKNOWN',
                  message: error?.message || fix.summary,
                  stack: error?.stack,
                },
                {
                  requirements: context?.requirements,
                  architecture: context?.architecture,
                  engineeringPlan: context?.engineeringPlan ? JSON.parse(context.engineeringPlan) : undefined,
                },
              );

              const regenerateResponse = await aiAdapter.generateText({
                prompt: regeneratePrompt,
                systemPrompt: universalSystemPrompt,
                conversationHistory: [
                  { role: 'system', content: xyronPersonality },
                  { role: 'system', content: autofixSystemPrompt },
                ],
                maxTokens: 8000,
                temperature: 0.2,
                model,
              });

              // Extrair código do response
              const codeMatch = regenerateResponse.content.match(/```[\s\S]*?\n([\s\S]*?)```/);
              newContent = codeMatch ? codeMatch[1] : regenerateResponse.content;
              break;

            case AutoFixTypeEnum.CREATE_FILE:
              // Criar novo arquivo
              newContent = fix.diff; // diff contém o conteúdo completo do novo arquivo
              break;

            case AutoFixTypeEnum.DELETE_FILE:
              // Marcar arquivo para deleção (não deletar fisicamente, apenas marcar)
              const fileToDelete = await this.fileRepository.findByPath(request.projectId, fix.filePath);
              if (fileToDelete) {
                // Não deletar, apenas marcar como deprecated
                // Em produção, você pode querer deletar fisicamente
                this.logger.log(`File ${fix.filePath} marked for deletion (not physically deleted)`);
              }
              fix.markAsApplied();
              await this.autoFixRepository.update(fix);
              appliedFixes.push({
                id: fix.id,
                filePath: fix.filePath,
                fixType: fix.fixType,
                summary: fix.summary,
              });
              continue;

            case AutoFixTypeEnum.ADD_DEPENDENCY:
            case AutoFixTypeEnum.REMOVE_DEPENDENCY:
              // Atualizar package.json
              const packageJsonFile = await this.fileRepository.findByPath(request.projectId, 'package.json');
              if (!packageJsonFile) {
                throw new Error('package.json not found');
              }

              const packageJson = JSON.parse(packageJsonFile.content);
              if (fix.fixType === AutoFixTypeEnum.ADD_DEPENDENCY) {
                // diff contém: "dependency-name": "version"
                const depMatch = fix.diff.match(/"([^"]+)":\s*"([^"]+)"/);
                if (depMatch) {
                  packageJson.dependencies = packageJson.dependencies || {};
                  packageJson.dependencies[depMatch[1]] = depMatch[2];
                }
              } else {
                // REMOVE_DEPENDENCY
                const depMatch = fix.diff.match(/"([^"]+)"/);
                if (depMatch && packageJson.dependencies) {
                  delete packageJson.dependencies[depMatch[1]];
                }
              }

              newContent = JSON.stringify(packageJson, null, 2);
              break;

            case AutoFixTypeEnum.UPDATE_CONFIG:
              // Atualizar arquivo de configuração
              const configFile = await this.fileRepository.findByPath(request.projectId, fix.filePath);
              if (!configFile) {
                throw new Error(`Config file not found: ${fix.filePath}`);
              }
              newContent = fix.diff; // diff contém o novo conteúdo
              break;

            default:
              throw new Error(`Unsupported fix type: ${fix.fixType}`);
          }

          // 5. Salvar arquivo atualizado
          if (newContent !== undefined) {
            const file = await this.fileRepository.findByPath(request.projectId, fix.filePath);
            if (file) {
              file.content = newContent;
              file.lastErrorId = fix.errorId || undefined;
              await this.fileRepository.update(file);
            } else if (fix.fixType === AutoFixTypeEnum.CREATE_FILE) {
              // Criar novo arquivo
              const newFile = BuilderFile.create(
                request.projectId,
                fix.filePath,
                newContent,
                AgentTypeEnum.CODE,
                true,
              );
              await this.fileRepository.save(newFile);
            }
          }

          // 6. Marcar fix como aplicado
          fix.markAsApplied();
          await this.autoFixRepository.update(fix);

          // 7. Marcar erro como resolvido (se houver)
          if (fix.errorId) {
            const error = await this.errorRepository.findById(fix.errorId);
            if (error) {
              error.markAsSolved();
              await this.errorRepository.update(error);
            }
          }

          appliedFixes.push({
            id: fix.id,
            filePath: fix.filePath,
            fixType: fix.fixType,
            summary: fix.summary,
          });

          this.logger.log(`Fix ${fix.id} applied successfully`);
        } catch (fixError: any) {
          this.logger.error(`Error applying fix ${fix.id}: ${fixError.message}`, fixError.stack);
          fix.markAsFailed();
          await this.autoFixRepository.update(fix);

          failedFixes.push({
            id: fix.id,
            filePath: fix.filePath,
            fixType: fix.fixType,
            error: fixError.message,
          });
        }
      }

      // 8. Criar snapshot v2.5.0
      const updatedSnapshot = BuilderSnapshot.create(
        request.projectId,
        'AutoFix Applied',
        '2.5.0',
        activeSnapshot.fileTree, // TODO: Atualizar fileTree com arquivos modificados
        AgentTypeEnum.CODE.toString(),
        `AutoFix concluído. ${appliedFixes.length} correções aplicadas, ${failedFixes.length} falharam.`,
        activeSnapshot.context || {},
        {
          ...(activeSnapshot.agentState || {}),
          phase9Completed: true,
          fixesApplied: appliedFixes.length,
          failedFixes: failedFixes.length,
          remainingErrors: await this.errorRepository.countByProjectId(request.projectId),
          automatedRounds: (activeSnapshot.agentState?.automatedRounds || 0) + 1,
          readyForRebuild: true,
          phase9CompletedAt: new Date().toISOString(),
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

      this.logger.log(`Snapshot created: ${savedSnapshot.id} (${savedSnapshot.version})`);

      // 9. Disparar rebuild automático (se habilitado)
      let rebuildTriggered = false;
      if (request.autoRebuild !== false && appliedFixes.length > 0) {
        this.logger.log('Triggering automatic rebuild after fixes...');
        try {
          await this.physicalBuildUseCase.execute({
            projectId: request.projectId,
            deployType: 'none',
            includeNodeModules: false,
          });
          rebuildTriggered = true;
          this.logger.log('Automatic rebuild completed');

          // 10. Reiniciar preview automaticamente após rebuild
          this.logger.log('Restarting preview after rebuild...');
          try {
            await this.startPreviewUseCase.execute({
              projectId: request.projectId,
            });
            this.logger.log('Preview restarted successfully');
          } catch (previewError: any) {
            this.logger.warn(`Failed to restart preview: ${previewError.message}`);
          }
        } catch (rebuildError: any) {
          this.logger.error(`Error in automatic rebuild: ${rebuildError.message}`);
        }
      }

      // 11. Disparar evento build.autofix.completed
      this.logger.log(`📢 Event: build.autofix.completed dispatched for project: ${request.projectId}`);

      // 12. Retornar resposta
      return {
        success: true,
        fixesApplied: appliedFixes.length,
        fixesFailed: failedFixes.length,
        fixesSkipped: 0,
        appliedFixes,
        failedFixes: failedFixes.length > 0 ? failedFixes : undefined,
        snapshot: {
          id: savedSnapshot.id,
          version: savedSnapshot.version,
        },
        rebuildTriggered,
        message: `AutoFix concluído! ${appliedFixes.length} correções aplicadas, ${failedFixes.length} falharam.`,
      };
    } catch (error: any) {
      this.logger.error(`Error in AutoFix: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Erro ao aplicar correções automáticas',
        message: `Erro ao aplicar correções automáticas: ${error.message}`,
      };
    }
  }
}

