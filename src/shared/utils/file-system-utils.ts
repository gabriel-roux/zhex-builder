/* eslint-disable prettier/prettier */

import * as fs from 'fs/promises';
import * as path from 'path';
import { mkdir, rm } from 'fs/promises';
import { Logger } from '@nestjs/common';

/**
 * File System Utilities for Physical Build
 * Handles creation of physical directories and files from virtual BuilderFile entities
 */
export class FileSystemUtils {
  private static readonly logger = new Logger(FileSystemUtils.name);
  /**
   * Create directory structure recursively
   * Handles conflicts where a file exists with the same name as the directory
   * Verifica e cria cada componente do caminho para garantir que não há conflitos
   */
  static async ensureDirectoryExists(dirPath: string): Promise<void> {
    // Normalizar o caminho
    const normalizedPath = path.normalize(dirPath);
    
    // Dividir o caminho em componentes
    const parts = normalizedPath.split(path.sep).filter(part => part.length > 0);
    
    // Construir o caminho incrementalmente, verificando cada componente
    let currentPath = normalizedPath.startsWith(path.sep) ? path.sep : '';
    
    for (let i = 0; i < parts.length; i++) {
      currentPath = path.join(currentPath, parts[i]);
      
      try {
        const stats = await fs.stat(currentPath);
        
        // Se já é um diretório, continuar para o próximo componente
        if (stats.isDirectory()) {
          continue;
        }
        
        // Se é um arquivo, remover antes de criar o diretório
        if (stats.isFile()) {
          FileSystemUtils.logger.warn(`Conflict: file ${currentPath} exists where directory should be. Removing file...`);
          await fs.unlink(currentPath);
        }
      } catch (error: any) {
        // Se não existe (ENOENT), vamos criar
        if (error.code !== 'ENOENT') {
          // Se o erro é ENOTDIR, significa que algum componente anterior é um arquivo
          // Isso não deveria acontecer se estamos processando incrementalmente, mas vamos tratar
          if (error.code === 'ENOTDIR') {
            FileSystemUtils.logger.warn(`ENOTDIR error for ${currentPath}. Attempting to fix parent components...`);
            // Tentar corrigir componentes anteriores
            await this.fixPathComponents(currentPath);
          } else {
            throw error;
          }
        }
      }
      
      // Criar o diretório atual (se não existir)
      try {
        await mkdir(currentPath, { recursive: false });
      } catch (mkdirError: any) {
        // Se já existe como diretório, ignorar o erro
        if (mkdirError.code !== 'EEXIST') {
          throw mkdirError;
        }
      }
    }
  }

  /**
   * Write file to disk with proper encoding and permissions
   * Handles conflicts where a directory exists with the same name as the file
   * Garante que todos os componentes do caminho existam como diretórios
   */
  static async writeFile(filePath: string, content: string, encoding: BufferEncoding = 'utf-8'): Promise<void> {
    const normalizedPath = path.normalize(filePath);
    
    // PRIMEIRO: Garantir que todos os componentes do caminho existam como diretórios
    // Isso resolve o problema quando /var não existe ou quando algum componente é um arquivo
    const dir = path.dirname(normalizedPath);
    await this.ensureDirectoryExists(dir);
    
    // SEGUNDO: Verificar se o arquivo final já existe como diretório
    try {
      const stats = await fs.stat(normalizedPath);
      if (stats.isDirectory()) {
        // Se existe como diretório, remover o diretório antes de criar o arquivo
        FileSystemUtils.logger.warn(`Conflict: directory ${normalizedPath} exists where file should be. Removing directory...`);
        await rm(normalizedPath, { recursive: true, force: true });
      }
    } catch (error: any) {
      // Se não existe (ENOENT), tudo certo, vamos criar o arquivo
      if (error.code !== 'ENOENT') {
        // Se o erro é ENOTDIR, significa que algum componente do caminho ainda é um arquivo
        // Isso não deveria acontecer se ensureDirectoryExists funcionou, mas vamos tratar
        if (error.code === 'ENOTDIR') {
          FileSystemUtils.logger.warn(`ENOTDIR error still detected for ${normalizedPath} after ensureDirectoryExists. Fixing path components...`);
          await this.fixPathComponents(normalizedPath);
          // Tentar novamente garantir o diretório
          await this.ensureDirectoryExists(dir);
        } else {
          throw error;
        }
      }
    }

    // TERCEIRO: Escrever o arquivo
    await fs.writeFile(normalizedPath, content, encoding);

    // Set appropriate permissions (644 for files, 755 for directories)
    await fs.chmod(normalizedPath, 0o644);
  }

  /**
   * Fix path components by checking each part and removing files that conflict with directories
   * Usado como fallback quando ensureDirectoryExists não resolveu todos os conflitos
   */
  private static async fixPathComponents(filePath: string): Promise<void> {
    const normalizedPath = path.normalize(filePath);
    const parts = normalizedPath.split(path.sep).filter(part => part.length > 0);
    
    let currentPath = normalizedPath.startsWith(path.sep) ? path.sep : '';
    
    for (let i = 0; i < parts.length - 1; i++) { // -1 porque o último é o arquivo
      currentPath = path.join(currentPath, parts[i]);
      
      try {
        const stats = await fs.stat(currentPath);
        if (stats.isFile()) {
          // Se é um arquivo onde deveria ser diretório, remover
          FileSystemUtils.logger.warn(`Conflict: file ${currentPath} exists where directory should be. Removing file...`);
          await fs.unlink(currentPath);
        }
        // Se é diretório, tudo certo, continuar
        if (!stats.isDirectory()) {
          // Criar como diretório
          await mkdir(currentPath, { recursive: true });
        }
      } catch (error: any) {
        if (error.code === 'ENOENT') {
          // Não existe, criar como diretório
          await mkdir(currentPath, { recursive: true });
        } else if (error.code === 'ENOTDIR') {
          // Ainda tem conflito, tentar remover e recriar
          try {
            await fs.unlink(currentPath);
          } catch {
            // Ignorar se não conseguir remover
          }
          await mkdir(currentPath, { recursive: true });
        } else {
          throw error;
        }
      }
    }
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
      // Removido: 'ui', 'infra', 'docs' - essas pastas só devem existir DENTRO de frontend/ ou backend/
      // Elas serão criadas automaticamente quando arquivos forem salvos dentro delas
      path.join(basePath, 'build-output'),
    ];

    for (const dir of directories) {
      await this.ensureDirectoryExists(dir);
    }
  }
}

