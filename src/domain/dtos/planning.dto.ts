/* eslint-disable prettier/prettier */

export interface GeneratePlanRequestDto {
  projectId: string;
  agentRunId?: string; // Opcional: se já existe um AgentRun do PLANNER
}

export interface GeneratePlanResponseDto {
  success: boolean;
  plan?: {
    requirements?: string;
    design?: string;
    tasks?: string;
    architecture?: string;
    summary?: string;
  };
  snapshot?: {
    id: string;
    version: string;
    name: string;
    createdAt: Date;
  };
  project?: {
    id: string;
    status: string;
    progress: number;
  };
  run?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    completedAt?: Date;
  };
  message?: string;
  error?: string;
}

