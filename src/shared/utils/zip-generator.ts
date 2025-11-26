/* eslint-disable prettier/prettier */

import * as archiver from 'archiver';
import * as fs from 'fs';
import * as path from 'path';

/**
 * ZIP Generator
 * Creates ZIP archives from project directories
 */
export class ZipGenerator {
  /**
   * Create ZIP archive from directory
   */
  static async createZip(
    sourceDir: string,
    outputPath: string,
    excludePatterns: string[] = ['node_modules', '.git', '.next', 'dist', 'build', '.env'],
  ): Promise<{ success: boolean; filePath: string; size: number; error?: string }> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      const archive = archiver('zip', {
        zlib: { level: 9 }, // Maximum compression
      });

      output.on('close', () => {
        const stats = fs.statSync(outputPath);
        resolve({
          success: true,
          filePath: outputPath,
          size: stats.size,
        });
      });

      archive.on('error', (err) => {
        reject({
          success: false,
          filePath: outputPath,
          size: 0,
          error: err.message,
        });
      });

      archive.pipe(output);

      // Add directory to archive
      this.addDirectoryToArchive(archive, sourceDir, sourceDir, excludePatterns);

      archive.finalize();
    });
  }

  /**
   * Recursively add directory to archive
   */
  private static addDirectoryToArchive(
    archive: archiver.Archiver,
    sourceDir: string,
    baseDir: string,
    excludePatterns: string[],
  ): void {
    const files = fs.readdirSync(sourceDir);

    for (const file of files) {
      const filePath = path.join(sourceDir, file);
      const relativePath = path.relative(baseDir, filePath);
      const stats = fs.statSync(filePath);

      // Check if file/directory should be excluded
      if (excludePatterns.some(pattern => relativePath.includes(pattern) || file.includes(pattern))) {
        continue;
      }

      if (stats.isDirectory()) {
        this.addDirectoryToArchive(archive, filePath, baseDir, excludePatterns);
      } else {
        archive.file(filePath, { name: relativePath });
      }
    }
  }

  /**
   * Get file size in bytes
   */
  static getFileSize(filePath: string): number {
    try {
      const stats = fs.statSync(filePath);
      return stats.size;
    } catch {
      return 0;
    }
  }
}

