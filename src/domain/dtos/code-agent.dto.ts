/* eslint-disable prettier/prettier */

export interface CodeAgentStartRequestDto {
  projectId: string;
  engineerRunId?: string; // Opcional: ID do AgentRun do ENGINEER que gerou o plano
}

export interface CodeAgentStartResponseDto {
  success: boolean;
  run?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    startedAt: Date;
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
  engineeringPlan?: {
    buildPhases: number;
    totalTasks: number;
  };
  message?: string;
  error?: string;
}

