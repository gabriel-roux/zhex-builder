/* eslint-disable prettier/prettier */

export interface StartBuildRequestDto {
  projectId: string;
  userId: string;
  comment?: string; // Opcional: comentário do usuário ("pode startar", "top", "iniciar build", etc.)
  forceRebuild?: boolean; // Opcional: forçar rebuild mesmo se já existe um build anterior
}

export interface StartBuildResponseDto {
  success: boolean;
  run?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    createdAt: Date;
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
  message?: string;
  error?: string;
}

