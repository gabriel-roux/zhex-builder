/* eslint-disable prettier/prettier */

export interface GenerateRootStructureRequestDto {
  projectId: string;
  codeRunId: string;
}

export interface GenerateRootStructureResponseDto {
  success: boolean;
  files?: Array<{
    id: string;
    path: string;
    size: number;
    linesOfCode: number;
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

