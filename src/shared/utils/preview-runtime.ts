/* eslint-disable prettier/prettier */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs/promises';

const execAsync = promisify(exec);

export interface PreviewRuntimeConfig {
  projectId: string;
  projectPath: string;
  backendPort?: number;
  frontendPort?: number;
}

export interface PreviewRuntimeResult {
  success: boolean;
  containerId?: string;
  backendPort?: number;
  frontendPort?: number;
  error?: string;
}

/**
 * Preview Runtime Manager
 * Manages isolated runtime for preview rendering
 */
export class PreviewRuntime {
  /**
   * Start preview runtime (backend + frontend)
   */
  static async start(config: PreviewRuntimeConfig): Promise<PreviewRuntimeResult> {
    try {
      const backendPath = path.join(config.projectPath, 'backend');
      const frontendPath = path.join(config.projectPath, 'frontend');

      // Check if paths exist
      const backendExists = await this.pathExists(backendPath);
      const frontendExists = await this.pathExists(frontendPath);

      if (!backendExists && !frontendExists) {
        throw new Error('Neither backend nor frontend directories found');
      }

      // Assign ports
      const backendPort = config.backendPort || await this.findAvailablePort(3001);
      const frontendPort = config.frontendPort || await this.findAvailablePort(3000);

      // Start backend (if exists)
      let backendProcessId: string | undefined;
      if (backendExists) {
        const backendStartResult = await this.startBackend(backendPath, backendPort);
        backendProcessId = backendStartResult.processId;
      }

      // Start frontend (if exists)
      let frontendProcessId: string | undefined;
      if (frontendExists) {
        const frontendStartResult = await this.startFrontend(frontendPath, frontendPort);
        frontendProcessId = frontendStartResult.processId;
      }

      // Generate container ID (combination of process IDs or project ID)
      const containerId = backendProcessId || frontendProcessId || config.projectId;

      return {
        success: true,
        containerId,
        backendPort: backendExists ? backendPort : undefined,
        frontendPort: frontendExists ? frontendPort : undefined,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to start preview runtime',
      };
    }
  }

  /**
   * Stop preview runtime
   */
  static async stop(containerId: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Try to kill process by PID (if containerId is a PID)
      if (/^\d+$/.test(containerId)) {
        try {
          await execAsync(`kill ${containerId}`);
        } catch {
          // Process might not exist, ignore
        }
      }

      // Try to kill by project ID (find processes)
      try {
        await execAsync(`pkill -f "${containerId}"`);
      } catch {
        // No processes found, ignore
      }

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to stop preview runtime',
      };
    }
  }

  /**
   * Start backend server
   */
  private static async startBackend(backendPath: string, port: number): Promise<{ processId: string }> {
    // Check if dist exists (build completed)
    const distPath = path.join(backendPath, 'dist');
    const distExists = await this.pathExists(distPath);

    if (!distExists) {
      throw new Error('Backend dist directory not found. Build may not be completed.');
    }

    // Start backend with PORT env variable
    const command = `cd ${backendPath} && PORT=${port} pnpm start:prod || npm run start:prod || node dist/main.js`;
    const { stdout, stderr } = await execAsync(command, {
    });

    // Extract process ID from output or use a generated one
    const processId = Math.random().toString(36).substring(7);

    return { processId };
  }

  /**
   * Start frontend server
   */
  private static async startFrontend(frontendPath: string, port: number): Promise<{ processId: string }> {
    // Check if .next exists (build completed)
    const nextPath = path.join(frontendPath, '.next');
    const nextExists = await this.pathExists(nextPath);

    if (!nextExists) {
      throw new Error('Frontend .next directory not found. Build may not be completed.');
    }

    // Start frontend with PORT env variable
    const command = `cd ${frontendPath} && PORT=${port} pnpm start || npm run start || next start -p ${port}`;
    const { stdout, stderr } = await execAsync(command, {
    });

    // Extract process ID from output or use a generated one
    const processId = Math.random().toString(36).substring(7);

    return { processId };
  }

  /**
   * Find available port
   */
  private static async findAvailablePort(startPort: number): Promise<number> {
    // Simple port finder (in production, use a proper port scanner)
    for (let port = startPort; port < startPort + 100; port++) {
      try {
        await execAsync(`lsof -i :${port}`);
        // Port is in use, try next
      } catch {
        // Port is available
        return port;
      }
    }
    throw new Error('No available ports found');
  }

  /**
   * Check if path exists
   */
  private static async pathExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
}

