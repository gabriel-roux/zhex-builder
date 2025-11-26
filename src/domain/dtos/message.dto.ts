/* eslint-disable prettier/prettier */

export interface ProcessMessageRequestDto {
  content: string;
  userAction?: string;
}

export interface ProcessMessageResponseDto {
  success: boolean;
  message?: {
    id: string;
    content: string;
    role: 'user' | 'agent' | 'system';
    agentType?: string;
    createdAt: Date;
  };
  agentRun?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
  };
  nextPhase?: string;
  responseMessage?: string;
  question?: {
    id: string;
    content: string;
    agentType: string;
    createdAt: Date;
    stepTitle?: string; // Título do step (ex: "Step 1 - Solicitação")
    introText?: string; // Texto introdutório
  };
  plan?: {
    requirements?: string;
    design?: string;
    tasks?: string;
    architecture?: string;
    summary?: string;
  };
  error?: string;
}

export interface GetMessagesRequestDto {
  projectId: string;
}

export interface GetMessagesResponseDto {
  success: boolean;
  messages?: Array<{
    id: string;
    content: string;
    role: 'user' | 'agent' | 'system';
    agentType?: string;
    createdAt: Date;
  }>;
  error?: string;
}

