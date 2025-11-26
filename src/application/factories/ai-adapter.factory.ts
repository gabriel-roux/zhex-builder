/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIAdapter } from '../adapters/ai-adapter.abstract';
import { AnthropicAIAdapter } from '../../infra/adapters/ai/anthropic-ai-adapter';
import { OpenAIAIAdapter } from '../../infra/adapters/ai/openai-ai-adapter';

export type AIProvider = 'anthropic' | 'openai' | 'google';

/**
 * Model configuration for different agent types
 */
export const AGENT_MODELS = {
  // Interview: GPT-4o (OpenAI) - melhor para conversação
  INTERVIEW: {
    provider: 'openai' as AIProvider,
    model: 'gpt-4.1',
  },
  // Planning: GPT-5.1 (OpenAI) - melhor para planejamento estratégico
  PLANNING: {
    provider: 'openai' as AIProvider,
    model: 'gpt-5.1',
  },
  // Engineering: GPT-5.1 (OpenAI) - melhor para arquitetura
  ENGINEERING: {
    provider: 'anthropic' as AIProvider,
    model: 'claude-sonnet-4-5-20250929',
  },
  // Coding: Claude Sonnet 4.5 (Anthropic) - mais rápido e eficiente para código
  CODING: {
    provider: 'anthropic' as AIProvider,
    model: 'claude-sonnet-4-5-20250929',
  },
  // Log Analysis: Claude Sonnet 4.5 (Anthropic) - análise rápida
  LOG_ANALYSIS: {
    provider: 'anthropic' as AIProvider,
    model: 'claude-sonnet-4-5-20250929',
  },
  // AutoFix: Claude Sonnet 4.5 (Anthropic) - correções rápidas
  AUTOFIX: {
    provider: 'anthropic' as AIProvider,
    model: 'claude-sonnet-4-5-20250929',
  },
} as const;

/**
 * Factory for creating AI adapters based on provider configuration
 */
@Injectable()
export class AIAdapterFactory {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Create an AI adapter instance for the given provider
   */
  createAdapter(provider: AIProvider = 'anthropic'): AIAdapter {
    switch (provider.toLowerCase()) {
      case 'anthropic':
        return new AnthropicAIAdapter(this.configService);
      case 'openai':
        return new OpenAIAIAdapter(this.configService);
      case 'google':
        // TODO: Implement Google adapter when needed
        throw new Error('Google adapter not yet implemented');
      default:
        throw new Error(`Unsupported AI provider: ${provider}`);
    }
  }

  /**
   * Get default AI adapter based on environment configuration
   */
  createDefaultAdapter(): AIAdapter {
    const provider = this.configService.get<AIProvider>('AI_PROVIDER', 'anthropic');
    return this.createAdapter(provider);
  }

  /**
   * Create adapter for Interview agent (GPT-4o)
   */
  createInterviewAdapter(): AIAdapter {
    const config = AGENT_MODELS.INTERVIEW;
    return this.createAdapter(config.provider);
  }

  /**
   * Create adapter for Planning agent (Claude Opus 4.1)
   */
  createPlanningAdapter(): AIAdapter {
    const config = AGENT_MODELS.PLANNING;
    return this.createAdapter(config.provider);
  }

  /**
   * Create adapter for Engineering agent (Claude Opus 4.1)
   */
  createEngineeringAdapter(): AIAdapter {
    const config = AGENT_MODELS.ENGINEERING;
    return this.createAdapter(config.provider);
  }

  /**
   * Create adapter for Coding agent (Claude Sonnet 4.5)
   */
  createCodingAdapter(): AIAdapter {
    const config = AGENT_MODELS.CODING;
    return this.createAdapter(config.provider);
  }

  /**
   * Create adapter for Log Analysis agent (Claude Sonnet 4.5)
   */
  createLogAnalysisAdapter(): AIAdapter {
    const config = AGENT_MODELS.LOG_ANALYSIS;
    return this.createAdapter(config.provider);
  }

  /**
   * Create adapter for AutoFix agent (Claude Sonnet 4.5)
   */
  createAutoFixAdapter(): AIAdapter {
    const config = AGENT_MODELS.AUTOFIX;
    return this.createAdapter(config.provider);
  }

  /**
   * Get model for specific agent type
   */
  getModelForAgent(agentType: keyof typeof AGENT_MODELS): string {
    return AGENT_MODELS[agentType].model;
  }

  /**
   * Get list of supported AI providers
   */
  getSupportedProviders(): AIProvider[] {
    return ['anthropic', 'openai'];
  }

  /**
   * Check if a provider is supported
   */
  isProviderSupported(provider: string): boolean {
    return this.getSupportedProviders().includes(provider.toLowerCase() as AIProvider);
  }
}

