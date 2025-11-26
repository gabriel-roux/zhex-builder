/* eslint-disable prettier/prettier */

import * as fs from 'fs/promises';
import * as path from 'path';
import { mkdir, rm } from 'fs/promises';

/**
 * File System Utilities for Physical Build
 * Handles creation of physical directories and files from virtual BuilderFile entities
 */
export class FileSystemUtils {
  /**
   * Create directory structure recursively
   */
  static async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch {
      await mkdir(dirPath, { recursive: true });
    }
  }

  /**
   * Write file to disk with proper encoding and permissions
   */
  static async writeFile(filePath: string, content: string, encoding: BufferEncoding = 'utf-8'): Promise<void> {
    const dir = path.dirname(filePath);
    await this.ensureDirectoryExists(dir);

    await fs.writeFile(filePath, content, encoding);

    // Set appropriate permissions (644 for files, 755 for directories)
    await fs.chmod(filePath, 0o644);
  }

  /**
   * Read file from disk
   */
  static async readFile(filePath: string, encoding: BufferEncoding = 'utf-8'): Promise<string> {
    return await fs.readFile(filePath, encoding);
  }

  /**
   * Check if file exists
   */
  static async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get all files in a directory recursively
   */
  static async getAllFiles(dirPath: string): Promise<string[]> {
    const files: string[] = [];

    async function traverse(currentPath: string) {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);

        if (entry.isDirectory()) {
          await traverse(fullPath);
        } else {
          files.push(fullPath);
        }
      }
    }

    await traverse(dirPath);
    return files;
  }

  /**
   * Remove directory recursively
   */
  static async removeDirectory(dirPath: string): Promise<void> {
    try {
      await rm(dirPath, { recursive: true, force: true });
    } catch (error) {
      // Ignore if directory doesn't exist
    }
  }

  /**
   * Create project directory structure
   */
  static async createProjectStructure(basePath: string): Promise<void> {
    const directories = [
      path.join(basePath, 'backend'),
      path.join(basePath, 'frontend'),
      path.join(basePath, 'ui'),
      path.join(basePath, 'infra'),
      path.join(basePath, 'docs'),
      path.join(basePath, 'build-output'),
    ];

    for (const dir of directories) {
      await this.ensureDirectoryExists(dir);
    }
  }
}

