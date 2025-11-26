/* eslint-disable prettier/prettier */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

const execAsync = promisify(exec);

export interface BuildLog {
  timestamp: string;
  source: 'backend' | 'frontend' | 'install' | 'build' | 'system';
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  file?: string;
  line?: number;
}

export interface BuildResult {
  success: boolean;
  logs: BuildLog[];
  errors: string[];
  outputPath?: string;
}

/**
 * Build Executor
 * Executes build commands and collects logs
 */
export class BuildExecutor {
  /**
   * Install dependencies
   */
  static async installDependencies(
    projectPath: string,
    packageManager: 'pnpm' | 'npm' | 'yarn' = 'pnpm',
    onLog?: (log: BuildLog) => void,
  ): Promise<BuildResult> {
    const logs: BuildLog[] = [];
    const errors: string[] = [];

    try {
      const command = packageManager === 'pnpm' ? 'pnpm install' : packageManager === 'yarn' ? 'yarn install' : 'npm install --legacy-peer-deps';

      const logMessage = (message: string, level: BuildLog['level'] = 'info') => {
        const log: BuildLog = {
          timestamp: new Date().toISOString(),
          source: 'install',
          level,
          message,
        };
        logs.push(log);
        onLog?.(log);
      };

      logMessage(`Installing dependencies with ${packageManager}...`, 'info');

      const { stdout, stderr } = await execAsync(command, {
        cwd: projectPath,
        maxBuffer: 10 * 1024 * 1024, // 10MB
      });

      // Parse output
      stdout.split('\n').forEach(line => {
        if (line.trim()) {
          if (line.includes('error') || line.includes('Error') || line.includes('ERROR')) {
            logMessage(line, 'error');
            errors.push(line);
          } else if (line.includes('warning') || line.includes('Warning') || line.includes('WARN')) {
            logMessage(line, 'warn');
          } else {
            logMessage(line, 'info');
          }
        }
      });

      if (stderr) {
        stderr.split('\n').forEach(line => {
          if (line.trim()) {
            logMessage(line, 'warn');
          }
        });
      }

      if (errors.length === 0) {
        logMessage('Dependencies installed successfully', 'success');
        return { success: true, logs, errors, outputPath: path.join(projectPath, 'node_modules') };
      } else {
        return { success: false, logs, errors, outputPath: path.join(projectPath, 'node_modules') };
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error during dependency installation';
      logs.push({
        timestamp: new Date().toISOString(),
        source: 'install',
        level: 'error',
        message: errorMessage,
      });
      errors.push(errorMessage);
      return { success: false, logs, errors };
    }
  }

  /**
   * Build backend (NestJS)
   */
  static async buildBackend(
    backendPath: string,
    onLog?: (log: BuildLog) => void,
  ): Promise<BuildResult> {
    const logs: BuildLog[] = [];
    const errors: string[] = [];

    try {
      const logMessage = (message: string, level: BuildLog['level'] = 'info', file?: string, line?: number) => {
        const log: BuildLog = {
          timestamp: new Date().toISOString(),
          source: 'backend',
          level,
          message,
          file,
          line,
        };
        logs.push(log);
        onLog?.(log);
      };

      logMessage('Building backend...', 'info');

      const { stdout, stderr } = await execAsync('pnpm build || npm run build', {
        cwd: backendPath,
        maxBuffer: 10 * 1024 * 1024,
      });

      // Parse build output
      stdout.split('\n').forEach(line => {
        if (line.trim()) {
          // Try to extract file and line from error messages
          const fileMatch = line.match(/([^\s]+\.ts):(\d+):(\d+)/);
          if (fileMatch) {
            const [, file, lineNum] = fileMatch;
            if (line.includes('error') || line.includes('Error')) {
              logMessage(line, 'error', file, parseInt(lineNum));
              errors.push(line);
            } else {
              logMessage(line, 'info', file, parseInt(lineNum));
            }
          } else {
            if (line.includes('error') || line.includes('Error')) {
              logMessage(line, 'error');
              errors.push(line);
            } else if (line.includes('warning')) {
              logMessage(line, 'warn');
            } else {
              logMessage(line, 'info');
            }
          }
        }
      });

      if (stderr) {
        stderr.split('\n').forEach(line => {
          if (line.trim()) {
            logMessage(line, 'warn');
          }
        });
      }

      const distPath = path.join(backendPath, 'dist');
      if (errors.length === 0) {
        logMessage('Backend build completed successfully', 'success');
        return { success: true, logs, errors, outputPath: distPath };
      } else {
        return { success: false, logs, errors, outputPath: distPath };
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error during backend build';
      logs.push({
        timestamp: new Date().toISOString(),
        source: 'backend',
        level: 'error',
        message: errorMessage,
      });
      errors.push(errorMessage);
      return { success: false, logs, errors };
    }
  }

  /**
   * Build frontend (Next.js)
   */
  static async buildFrontend(
    frontendPath: string,
    onLog?: (log: BuildLog) => void,
  ): Promise<BuildResult> {
    const logs: BuildLog[] = [];
    const errors: string[] = [];

    try {
      const logMessage = (message: string, level: BuildLog['level'] = 'info', file?: string, line?: number) => {
        const log: BuildLog = {
          timestamp: new Date().toISOString(),
          source: 'frontend',
          level,
          message,
          file,
          line,
        };
        logs.push(log);
        onLog?.(log);
      };

      logMessage('Building frontend...', 'info');

      const { stdout, stderr } = await execAsync('pnpm build || npm run build', {
        cwd: frontendPath,
        maxBuffer: 10 * 1024 * 1024,
      });

      // Parse build output
      stdout.split('\n').forEach(line => {
        if (line.trim()) {
          // Try to extract file and line from error messages
          const fileMatch = line.match(/([^\s]+\.(tsx?|jsx?)):(\d+):(\d+)/);
          if (fileMatch) {
            const [, file, , lineNum] = fileMatch;
            if (line.includes('error') || line.includes('Error')) {
              logMessage(line, 'error', file, parseInt(lineNum));
              errors.push(line);
            } else {
              logMessage(line, 'info', file, parseInt(lineNum));
            }
          } else {
            if (line.includes('error') || line.includes('Error')) {
              logMessage(line, 'error');
              errors.push(line);
            } else if (line.includes('warning')) {
              logMessage(line, 'warn');
            } else {
              logMessage(line, 'info');
            }
          }
        }
      });

      if (stderr) {
        stderr.split('\n').forEach(line => {
          if (line.trim()) {
            logMessage(line, 'warn');
          }
        });
      }

      const nextPath = path.join(frontendPath, '.next');
      if (errors.length === 0) {
        logMessage('Frontend build completed successfully', 'success');
        return { success: true, logs, errors, outputPath: nextPath };
      } else {
        return { success: false, logs, errors, outputPath: nextPath };
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error during frontend build';
      logs.push({
        timestamp: new Date().toISOString(),
        source: 'frontend',
        level: 'error',
        message: errorMessage,
      });
      errors.push(errorMessage);
      return { success: false, logs, errors };
    }
  }
}

