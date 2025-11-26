/* eslint-disable prettier/prettier */

export interface AutoFixRequestDto {
  projectId: string;
  fixIds?: string[]; // Optional: apply specific fixes, otherwise applies all pending
  maxAttempts?: number; // Max attempts per fix (default: 3)
  autoRebuild?: boolean; // Automatically trigger rebuild after fixes (default: true)
}

export interface AutoFixResponseDto {
  success: boolean;
  fixesApplied?: number;
  fixesFailed?: number;
  fixesSkipped?: number;
  appliedFixes?: Array<{
    id: string;
    filePath: string;
    fixType: string;
    summary: string;
  }>;
  failedFixes?: Array<{
    id: string;
    filePath: string;
    fixType: string;
    error: string;
  }>;
  snapshot?: {
    id: string;
    version: string;
  };
  rebuildTriggered?: boolean;
  message?: string;
  error?: string;
}

