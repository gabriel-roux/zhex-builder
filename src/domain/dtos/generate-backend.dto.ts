/* eslint-disable prettier/prettier */

export interface GenerateBackendRequestDto {
  projectId: string;
  codeRunId: string;
}

export interface GenerateBackendResponseDto {
  success: boolean;
  modules?: Array<{
    name: string;
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  }>;
  snapshot?: {
    id: string;
    version: string;
    filesCount: number;
    linesOfCode: number;
  };
  project?: {
    id: string;
    progress: number;
  };
  message?: string;
  error?: string;
}

