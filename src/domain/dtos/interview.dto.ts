/* eslint-disable prettier/prettier */

export interface StartInterviewRequestDto {
  projectId: string;
  agentRunId?: string; // Opcional: se não fornecido, busca o primeiro PENDING
}

export interface StartInterviewResponseDto {
  success: boolean;
  question?: {
    id: string;
    content: string;    
    agentType: string;
    createdAt: Date;
    stepTitle?: string; // Título do step (ex: "Step 1 - Solicitação")
    introText?: string; // Texto introdutório (ex: "Para desenvolver uma Landing Page...")
  };
  run?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    startedAt: Date;
  };
  interviewState?: {
    projectId: string;
    totalQuestions: number;
    currentQuestion: number;
    isComplete: boolean;
  };
  message?: string;
  error?: string;
}

export interface ContinueInterviewRequestDto {
  projectId: string;
  agentRunId: string;
  answer: string;
}

export interface ContinueInterviewResponseDto {
  success: boolean;
  question?: {
    id: string;
    content: string;
    agentType: string;
    createdAt: Date;
  };
  answer?: {
    id: string;
    content: string;
    createdAt: Date;
  };
  interviewState?: {
    projectId: string;
    totalQuestions: number;
    currentQuestion: number;
    isComplete: boolean;
  };
  nextAction?: 'question' | 'complete' | 'plan' | 'details_needed' | 'confirmation';
  message?: string;
  plan?: {
    requirements?: string;
    design?: string;
    tasks?: string;
    architecture?: string;
    summary?: string;
  };
  error?: string;
}

