/* eslint-disable prettier/prettier */

export interface GetProjectStatusRequestDto {
  projectId: string;
}

export interface GetProjectStatusResponseDto {
  success: boolean;
  status?: {
    projectId: string;
    phase: string;
    progress: number;
    currentAgent?: {
      id: string;
      runId: string;
      agentType: string;
      status: string;
    };
    preview?: {
      status: string;
      backendPort?: number;
      frontendPort?: number;
      previewUrl?: string;
    };
    errors?: {
      total: number;
      unsolved: number;
    };
    autofix?: {
      total: number;
      pending: number;
      applied: number;
    };
    snapshot?: {
      id: string;
      version: string;
      name: string;
    };
  };
  error?: string;
}

