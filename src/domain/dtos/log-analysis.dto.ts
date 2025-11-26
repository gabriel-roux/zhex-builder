/* eslint-disable prettier/prettier */

export interface LogAnalysisRequestDto {
  projectId: string;
  logs: Array<{
    timestamp: string;
    source: 'backend' | 'frontend' | 'install' | 'build' | 'system';
    level: 'info' | 'warn' | 'error' | 'success';
    message: string;
    file?: string;
    line?: number;
  }>;
  errors?: Array<{
    type: 'build-error' | 'dependency-error' | 'syntax-error' | 'runtime-error';
    source: string;
    message: string;
    file?: string;
    line?: number;
    stack?: string;
  }>;
}

export interface LogAnalysisResponseDto {
  success: boolean;
  errorsDetected?: number;
  errors?: Array<{
    id: string;
    type: string;
    source: string;
    message: string;
    filePath?: string;
    lineNumber?: number;
    explanation?: string;
  }>;
  autoFixPlans?: Array<{
    id: string;
    errorId: string;
    filePath: string;
    fixType: string;
    summary: string;
    diff: string;
  }>;
  summary?: string;
  snapshot?: {
    id: string;
    version: string;
  };
  message?: string;
  error?: string;
}

