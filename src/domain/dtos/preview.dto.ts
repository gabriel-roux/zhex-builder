/* eslint-disable prettier/prettier */

export interface StartPreviewRequestDto {
  projectId: string;
  backendPort?: number;
  frontendPort?: number;
}

export interface StartPreviewResponseDto {
  success: boolean;
  previewUrl?: string;
  backendPort?: number;
  frontendPort?: number;
  status?: string;
  containerId?: string;
  message?: string;
  error?: string;
}

export interface GetPreviewFrameRequestDto {
  projectId: string;
}

export interface GetPreviewFrameResponseDto {
  success: boolean;
  previewUrl?: string;
  iframeUrl?: string;
  status?: string;
  message?: string;
  error?: string;
}

export interface StopPreviewRequestDto {
  projectId: string;
}

export interface StopPreviewResponseDto {
  success: boolean;
  message?: string;
  error?: string;
}

export interface GetPreviewLogsRequestDto {
  projectId: string;
  limit?: number;
}

export interface GetPreviewLogsResponseDto {
  success: boolean;
  logs?: Array<{
    timestamp: string;
    source: 'backend' | 'frontend' | 'system';
    level: 'info' | 'warn' | 'error';
    message: string;
  }>;
  message?: string;
  error?: string;
}

