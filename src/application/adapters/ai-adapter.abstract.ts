/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';

export interface AIGenerateTextRequest {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
  model?: string;
  timeout?: number; // Custom timeout in milliseconds (overrides default)
  conversationHistory?: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }>;
}

export interface AIGenerateTextResponse {
  content: string;
  tokensUsed: number;
  model: string;
  finishReason?: string;
}

/**
 * Abstract base class for AI adapters
 * Implements common functionality and defines abstract methods for specific AI provider implementations
 */
@Injectable()
export abstract class AIAdapter {
  protected readonly timeout: number = 120000; // 120s para código (era 60s)
  protected readonly maxRetries: number = 3;
  protected readonly defaultModel: string;
  protected readonly defaultMaxTokens: number = 4000;
  protected readonly defaultTemperature: number = 0.7;

  constructor(
    defaultModel: string = 'claude-sonnet-4-5-20250929',
  ) {
    this.defaultModel = defaultModel;
  }

  /**
   * Generate text - must be implemented by each adapter
   */
  abstract generateText(request: AIGenerateTextRequest): Promise<AIGenerateTextResponse>;

  /**
   * Get adapter configuration
   */
  getConfiguration(): Record<string, any> {
    return {
      timeout: this.timeout,
      maxRetries: this.maxRetries,
      defaultModel: this.defaultModel,
      defaultMaxTokens: this.defaultMaxTokens,
      defaultTemperature: this.defaultTemperature,
    };
  }

  /**
   * Health check - can be overridden for specific health checks
   */
  async healthCheck(): Promise<boolean> {
    try {
      // Basic health check - can be overridden for specific adapter checks
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Validate request - common validation logic
   */
  protected validateRequest(request: AIGenerateTextRequest): void {
    if (!request.prompt || request.prompt.trim().length === 0) {
      throw new Error('Prompt is required');
    }

    if (request.maxTokens && request.maxTokens <= 0) {
      throw new Error('Max tokens must be greater than 0');
    }

    if (request.temperature !== undefined && (request.temperature < 0 || request.temperature > 2)) {
      throw new Error('Temperature must be between 0 and 2');
    }
  }

  /**
   * Execute with timeout - utility method for API calls
   */
  protected async executeWithTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number = this.timeout,
  ): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`AI operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    return Promise.race([promise, timeoutPromise]);
  }

  /**
   * Retry logic for failed operations
   */
  protected async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = this.maxRetries,
    delayMs: number = 1000,
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxRetries) {
          throw lastError;
        }

        // Wait before retry with exponential backoff
        const delay = delayMs * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }
}

