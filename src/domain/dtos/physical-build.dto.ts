/* eslint-disable prettier/prettier */

export interface PhysicalBuildRequestDto {
  projectId: string;
  deployType?: 'none' | 'local' | 'zhex-run' | 'vercel' | 'railway' | 'render';
  includeNodeModules?: boolean;
  includeGit?: boolean;
}

export interface PhysicalBuildResponseDto {
  success: boolean;
  artifactUrl?: string;
  filePath?: string;
  fileName?: string;
  fileSize?: number;
  logs?: Array<{
    timestamp: string;
    source: 'backend' | 'frontend' | 'install' | 'build' | 'system';
    level: 'info' | 'warn' | 'error' | 'success';
    message: string;
    file?: string;
    line?: number;
  }>;
  manifest?: {
    backend?: {
      buildSuccess: boolean;
      outputPath?: string;
      errors?: string[];
    };
    frontend?: {
      buildSuccess: boolean;
      outputPath?: string;
      errors?: string[];
    };
    dependencies?: {
      installed: boolean;
      count: number;
      missing?: string[];
    };
  };
  preview?: {
    dockerComposeUrl?: string;
    localPorts?: {
      backend?: number;
      frontend?: number;
      database?: number;
    };
    deployedUrl?: string;
  };
  errors?: Array<{
    type: 'build-error' | 'dependency-error' | 'syntax-error' | 'runtime-error';
    source: string;
    message: string;
    file?: string;
    line?: number;
    stack?: string;
  }>;
  message?: string;
  error?: string;
}

