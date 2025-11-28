/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { IBuilderProjectRepository } from '../../repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../repositories/builder-context.repository.interface';
import { IBuilderAgentRunRepository } from '../../repositories/builder-agent-run.repository.interface';
import { IBuilderSnapshotRepository } from '../../repositories/builder-snapshot.repository.interface';
import { IBuilderFileRepository } from '../../repositories/builder-file.repository.interface';
import { ProjectStatusEnum } from '../../../domain/value-objects/project-status';
import { AgentStatusEnum } from '../../../domain/value-objects/agent-status';
import { PhysicalBuildRequestDto, PhysicalBuildResponseDto } from '../../../domain/dtos/physical-build.dto';
import { FileSystemUtils } from '../../../shared/utils/file-system-utils';
import { DependencyAnalyzer } from '../../../shared/utils/dependency-analyzer';
import { BuildExecutor, BuildLog } from '../../../shared/utils/build-executor';
import { ZipGenerator } from '../../../shared/utils/zip-generator';
import { AnalyzeLogsUseCase } from '../log-agent/analyze-logs.use-case';
import * as path from 'path';
import * as os from 'os';

export interface PhysicalBuildRequest extends PhysicalBuildRequestDto {}
export interface PhysicalBuildResponse extends PhysicalBuildResponseDto {}

@Injectable()
export class PhysicalBuildUseCase {
  private readonly logger = new Logger(PhysicalBuildUseCase.name);
  private readonly buildBasePath = path.join(os.tmpdir(), 'zhex', 'builder');

  constructor(
    private readonly projectRepository: IBuilderProjectRepository,
    private readonly contextRepository: IBuilderContextRepository,
    private readonly agentRunRepository: IBuilderAgentRunRepository,
    private readonly snapshotRepository: IBuilderSnapshotRepository,
    private readonly fileRepository: IBuilderFileRepository,
    private readonly analyzeLogsUseCase: AnalyzeLogsUseCase,
  ) {}

  async execute(request: PhysicalBuildRequest): Promise<PhysicalBuildResponse> {
    const projectPath = path.join(this.buildBasePath, request.projectId);
    const allLogs: BuildLog[] = [];
    const allErrors: Array<{
      type: 'build-error' | 'dependency-error' | 'syntax-error' | 'runtime-error';
      source: string;
      message: string;
      file?: string;
      line?: number;
      stack?: string;
    }> = [];

    try {
      this.logger.log(`Starting physical build for project: ${request.projectId}`);

      // 1. Validar projeto e Snapshots
      const project = await this.projectRepository.findById(request.projectId);
      if (!project) {
        throw new Error('Projeto não encontrado');
      }

      // Aceitar CODING (com progress 100%), TESTING ou COMPLETED
      // O fluxo automático pode chamar quando está em CODING com progress 100% (pulando TESTING)
      this.logger.log(`Project status: ${project.status}, progress: ${project.progress}%`);
      const isValidStatus = 
        project.status === ProjectStatusEnum.COMPLETED || 
        project.status === ProjectStatusEnum.TESTING ||
        (project.status === ProjectStatusEnum.CODING && project.progress === 100); // Aceitar CODING com 100% de progresso
      
      if (!isValidStatus) {
        throw new Error(`Projeto não está em status válido para build. Status atual: ${project.status}, Progress: ${project.progress}%. Esperado: COMPLETED, TESTING, ou CODING com progress 100%`);
      }

      // Buscar snapshot final
      const finalSnapshot = await this.snapshotRepository.findActiveSnapshot(request.projectId);
      if (!finalSnapshot) {
        throw new Error('Snapshot final não encontrado');
      }

      if (finalSnapshot.version < '2.3.5') {
        throw new Error(`Snapshot final deve ser versão ≥ 2.3.5. Versão atual: ${finalSnapshot.version}`);
      }

      // Validar engineeringPlan
      const context = await this.contextRepository.findByProjectId(request.projectId);
      if (!context || !context.engineeringPlan) {
        throw new Error('Plano de engenharia não encontrado');
      }

      // 2. Criar diretório físico isolado
      this.logger.log(`Creating project directory: ${projectPath}`);
      
      // GARANTIR que o diretório base existe primeiro
      // Isso é importante porque os.tmpdir() pode retornar um caminho que ainda não existe
      await FileSystemUtils.ensureDirectoryExists(this.buildBasePath);
      this.logger.log(`Base directory ensured: ${this.buildBasePath}`);
      
      await FileSystemUtils.removeDirectory(projectPath); // Cleanup if exists
      await FileSystemUtils.createProjectStructure(projectPath);

      allLogs.push({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'info',
        message: `Project directory created: ${projectPath}`,
      });

      // 3. Restaurar builder_files → disco
      this.logger.log('Restoring files from database to disk...');
      const files = await this.fileRepository.findByProjectId(request.projectId);
      this.logger.log(`Found ${files.length} files to restore`);

      let restoredCount = 0;
      for (const file of files) {
        try {
          // file.path sempre começa com / (normalizado pelo FilePath)
          // Precisamos remover o / inicial para que path.join funcione corretamente
          const relativePath = file.path.startsWith('/') ? file.path.slice(1) : file.path;
          const filePath = path.join(projectPath, relativePath);
          await FileSystemUtils.writeFile(filePath, file.content);
          restoredCount++;

          if (restoredCount % 10 === 0) {
            this.logger.log(`Restored ${restoredCount}/${files.length} files...`);
          }
        } catch (fileError: any) {
          this.logger.error(`Error restoring file ${file.path}: ${fileError.message}`);
          allErrors.push({
            type: 'runtime-error',
            source: 'file-restore',
            message: `Failed to restore file ${file.path}: ${fileError.message}`,
            file: file.path,
          });
        }
      }

      allLogs.push({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'success',
        message: `Restored ${restoredCount}/${files.length} files to disk`,
      });

      // 4. Gerar package.json consolidado
      this.logger.log('Analyzing dependencies and generating package.json...');
      const { dependencies, devDependencies } = DependencyAnalyzer.analyzeDependencies(files);

      const packageJsonContent = DependencyAnalyzer.generatePackageJson(
        project.name,
        dependencies,
        devDependencies,
        project.framework,
      );

      const packageJsonPath = path.join(projectPath, 'package.json');
      await FileSystemUtils.writeFile(packageJsonPath, packageJsonContent);

      allLogs.push({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'info',
        message: `Generated package.json with ${Object.keys(dependencies).length} dependencies`,
      });

      // 5. Instalar dependências
      this.logger.log('Installing dependencies...');
      const installResult = await BuildExecutor.installDependencies(
        projectPath,
        'pnpm',
        (log) => allLogs.push(log),
      );

      if (!installResult.success) {
        installResult.errors.forEach((error) => {
          allErrors.push({
            type: 'dependency-error',
            source: 'install',
            message: error,
          });
        });
      }

      // 6. Executar build
      const backendPath = path.join(projectPath, 'backend');
      const frontendPath = path.join(projectPath, 'frontend');
      const manifest: PhysicalBuildResponse['manifest'] = {
        dependencies: {
          installed: installResult.success,
          count: Object.keys(dependencies).length + Object.keys(devDependencies).length,
          missing: installResult.errors.length > 0 ? installResult.errors : undefined,
        },
      };

      // Build backend (se existir)
      if (await FileSystemUtils.fileExists(path.join(backendPath, 'package.json'))) {
        this.logger.log('Building backend...');
        const backendBuildResult = await BuildExecutor.buildBackend(backendPath, (log) => allLogs.push(log));

        manifest.backend = {
          buildSuccess: backendBuildResult.success,
          outputPath: backendBuildResult.outputPath,
          errors: backendBuildResult.errors.length > 0 ? backendBuildResult.errors : undefined,
        };

        if (!backendBuildResult.success) {
          backendBuildResult.errors.forEach((error) => {
            allErrors.push({
              type: 'build-error',
              source: 'backend',
              message: error,
            });
          });
        }
      }

      // Build frontend (se existir)
      if (await FileSystemUtils.fileExists(path.join(frontendPath, 'package.json'))) {
        this.logger.log('Building frontend...');
        const frontendBuildResult = await BuildExecutor.buildFrontend(frontendPath, (log) => allLogs.push(log));

        manifest.frontend = {
          buildSuccess: frontendBuildResult.success,
          outputPath: frontendBuildResult.outputPath,
          errors: frontendBuildResult.errors.length > 0 ? frontendBuildResult.errors : undefined,
        };

        if (!frontendBuildResult.success) {
          frontendBuildResult.errors.forEach((error) => {
            allErrors.push({
              type: 'build-error',
              source: 'frontend',
              message: error,
            });
          });
        }
      }

      // 7. Gerar artefato final (ZIP)
      this.logger.log('Creating build artifact...');
      const buildOutputPath = path.join(projectPath, 'build-output');
      await FileSystemUtils.ensureDirectoryExists(buildOutputPath);

      const artifactFileName = `${project.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.zip`;
      const artifactPath = path.join(buildOutputPath, artifactFileName);

      const excludePatterns = request.includeNodeModules
        ? ['.git', '.next', 'dist', 'build', '.env']
        : ['node_modules', '.git', '.next', 'dist', 'build', '.env'];

      const zipResult = await ZipGenerator.createZip(projectPath, artifactPath, excludePatterns);

      if (!zipResult.success) {
        throw new Error(`Failed to create ZIP artifact: ${zipResult.error}`);
      }

      allLogs.push({
        timestamp: new Date().toISOString(),
        source: 'system',
        level: 'success',
        message: `Build artifact created: ${artifactFileName} (${(zipResult.size / 1024 / 1024).toFixed(2)} MB)`,
      });

      // 8. Criar manifest.json
      const manifestContent = JSON.stringify(
        {
          projectId: request.projectId,
          projectName: project.name,
          version: finalSnapshot.version,
          buildTimestamp: new Date().toISOString(),
          filesCount: files.length,
          dependencies: {
            count: Object.keys(dependencies).length + Object.keys(devDependencies).length,
            list: { ...dependencies, ...devDependencies },
          },
          build: {
            backend: manifest.backend,
            frontend: manifest.frontend,
          },
          errors: allErrors.length > 0 ? allErrors : undefined,
        },
        null,
        2,
      );

      const manifestPath = path.join(buildOutputPath, 'manifest.json');
      await FileSystemUtils.writeFile(manifestPath, manifestContent);

      // 9. Salvar logs
      const logsPath = path.join(buildOutputPath, 'logs.txt');
      const logsContent = allLogs.map((log) => `[${log.timestamp}] [${log.source}] [${log.level}] ${log.message}`).join('\n');
      await FileSystemUtils.writeFile(logsPath, logsContent);

      // 10. Preview/Deploy (opcional)
      const preview: PhysicalBuildResponse['preview'] = {};

      if (request.deployType === 'local') {
        // TODO: Implement local docker-compose deployment
        preview.dockerComposeUrl = `file://${path.join(projectPath, 'docker-compose.yml')}`;
        preview.localPorts = {
          backend: 3001,
          frontend: 3000,
          database: 5432,
        };
      }

      // 11. Chamar automaticamente o AnalyzeLogsUseCase (FASE 7)
      this.logger.log('Calling AnalyzeLogsUseCase to begin Phase 7 (Log Analysis)...');
      const logAnalysisResult = await this.analyzeLogsUseCase.execute({
        projectId: request.projectId,
        logs: allLogs,
        errors: allErrors,
      });

      if (!logAnalysisResult.success) {
        this.logger.warn(`Log analysis failed: ${logAnalysisResult.error}. Continuing with build response...`);
      } else {
        this.logger.log(
          `Phase 7 (Log Analysis) completed: ${logAnalysisResult.errorsDetected || 0} errors detected, ${logAnalysisResult.autoFixPlans?.length || 0} fix plans generated`,
        );
      }

      // 12. Retornar resposta
      return {
        success: true,
        artifactUrl: artifactPath, // TODO: Upload to S3/Storage and return public URL
        filePath: artifactPath,
        fileName: artifactFileName,
        fileSize: zipResult.size,
        logs: allLogs,
        manifest,
        preview: Object.keys(preview).length > 0 ? preview : undefined,
        errors: allErrors.length > 0 ? allErrors : undefined,
        message: `Physical build completed! ${files.length} files, ${(zipResult.size / 1024 / 1024).toFixed(2)} MB artifact created.`,
      };
    } catch (error: any) {
      this.logger.error(`Error in physical build: ${error.message}`, error.stack);

      // Cleanup on error
      try {
        await FileSystemUtils.removeDirectory(projectPath);
      } catch (cleanupError) {
        this.logger.warn(`Failed to cleanup project directory: ${cleanupError}`);
      }

      return {
        success: false,
        error: error.message || 'Erro ao executar build físico',
        message: `Erro ao executar build físico: ${error.message}`,
        logs: allLogs,
        errors: allErrors,
      };
    }
  }
}

