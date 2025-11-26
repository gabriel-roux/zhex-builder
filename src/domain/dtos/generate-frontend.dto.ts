/* eslint-disable prettier/prettier */

export interface GenerateFrontendRequestDto {
  projectId: string;
  codeRunId: string;
}

export interface GenerateFrontendResponseDto {
  success: boolean;
  pages?: Array<{
    path: string;
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  }>;
  components?: Array<{
    name: string;
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  }>;
  hooks?: Array<{
    name: string;
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  }>;
  providers?: Array<{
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

