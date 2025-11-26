/* eslint-disable prettier/prettier */

export interface GenerateUIRequestDto {
  projectId: string;
  codeRunId: string;
}

export interface GenerateUIResponseDto {
  success: boolean;
  tokens?: {
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  };
  primitives?: Array<{
    name: string;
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
  layouts?: Array<{
    name: string;
    files: Array<{
      id: string;
      path: string;
      size: number;
      linesOfCode: number;
    }>;
  }>;
  animations?: Array<{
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

