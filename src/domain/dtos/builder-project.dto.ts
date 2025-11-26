/* eslint-disable prettier/prettier */

export interface CreateProjectRequestDto {
  prompt: string;
}

export interface CreateProjectResponseDto {
  success: boolean;
  project?: {
    id: string;
    name: string;
    description?: string;
    prompt: string;
    companyId: string;
    stackType: string;
    framework: string;
    language: string;
    status: string;
    progress: number;
    createdAt: Date;
    updatedAt: Date;
  };
  context?: {
    id: string;
    projectId: string;
  };
  initialRun?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    startedAt: Date;
  };
  message?: string;
  error?: string;
}

