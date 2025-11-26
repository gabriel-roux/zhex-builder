/* eslint-disable prettier/prettier */

export interface GenerateIntegrationRequestDto {
  projectId: string;
  codeRunId: string;
}

export interface GenerateIntegrationResponseDto {
  success: boolean;
  infrastructure?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  middlewares?: {
    backend: Array<{
      name: string;
      files: Array<{
        id: string;
        path: string;
        size: number;
        linesOfCode: number;
      }>;
    }>;
    frontend: Array<{
      name: string;
      files: Array<{
        id: string;
        path: string;
        size: number;
        linesOfCode: number;
      }>;
    }>;
  };
  apiClient?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  mockRuntime?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  tests?: {
    backend: Array<{
      name: string;
      files: Array<{
        id: string;
        path: string;
        size: number;
        linesOfCode: number;
      }>;
    }>;
    frontend: Array<{
      name: string;
      files: Array<{
        id: string;
        path: string;
        size: number;
        linesOfCode: number;
      }>;
    }>;
  };
  cli?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  documentation?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  snapshot?: {
    id: string;
    version: string;
    filesCount: number;
    linesOfCode: number;
  };
  project?: {
    id: string;
    progress: number;
    status: string;
  };
  message?: string;
  error?: string;
}

