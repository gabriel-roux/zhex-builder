/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIAdapter, AIGenerateTextRequest, AIGenerateTextResponse } from '../../../application/adapters/ai-adapter.abstract';
import Anthropic from '@anthropic-ai/sdk';

/**
 * Anthropic AI Adapter
 * Implements AI text generation through Anthropic Claude API
 * 
 * @see https://docs.anthropic.com/claude/reference/messages_post
 */
@Injectable()
export class AnthropicAIAdapter extends AIAdapter {
  private readonly logger = new Logger(AnthropicAIAdapter.name);
  private readonly client: Anthropic;

  constructor(private readonly configService: ConfigService) {
    super('claude-sonnet-4-5-20250929');
    
    const apiKey = this.configService.get<string>('ANTHROPIC_API_KEY');
    
    if (!apiKey) {
      this.logger.warn('ANTHROPIC_API_KEY not found in environment variables');
    }

    this.client = new Anthropic({
      apiKey: apiKey || '',
    });

    this.logger.log('✅ Anthropic AI Adapter initialized');
  }

  /**
   * Generate text using Anthropic Claude API
   */
  async generateText(request: AIGenerateTextRequest): Promise<AIGenerateTextResponse> {
    this.validateRequest(request);

    try {
      this.logger.log(`Generating text with model: ${request.model || this.defaultModel}`);

      // Construir mensagens para a API
      const messages: Anthropic.MessageParam[] = [];
      
      // Combinar systemPrompt com mensagens de sistema do conversationHistory
      // Anthropic suporta apenas um campo 'system' (string), então combinamos todas as mensagens de sistema
      const systemPrompts: string[] = [];
      
      if (request.systemPrompt) {
        systemPrompts.push(request.systemPrompt);
      }

      // Adicionar histórico de conversa se fornecido
      if (request.conversationHistory && request.conversationHistory.length > 0) {
        for (const msg of request.conversationHistory) {
          if (msg.role === 'system') {
            // Mensagens de sistema: combinar com systemPrompt (Anthropic suporta apenas um system)
            systemPrompts.push(msg.content);
          } else if (msg.role === 'user' || msg.role === 'assistant') {
            // Mensagens de user/assistant: adicionar ao array de mensagens
            messages.push({
              role: msg.role,
              content: msg.content,
            });
          }
        }
      }

      // Adicionar prompt atual se não estiver no histórico
      if (!messages.some(m => m.role === 'user' && m.content === request.prompt)) {
        messages.push({
          role: 'user',
          content: request.prompt,
        });
      }

      // Combinar todos os system prompts em um único string
      const combinedSystemPrompt = systemPrompts.length > 0 
        ? systemPrompts.join('\n\n') 
        : undefined;

      // Executar com timeout e retry
      // Usar timeout customizado se fornecido, senão usar o padrão
      const timeoutMs = request.timeout || this.timeout;
      const result = await this.executeWithTimeout(
        this.executeWithRetry(() => this.callAnthropicAPI(request, messages, combinedSystemPrompt)),
        timeoutMs,
      );

      this.logger.log(`Text generated successfully. Tokens used: ${result.tokensUsed}`);

      return result;
    } catch (error) {
      this.logger.error(`Error generating text: ${error.message}`, error.stack);
      throw new Error(`Failed to generate text: ${error.message}`);
    }
  }

  /**
   * Call Anthropic API
   */
  private async callAnthropicAPI(
    request: AIGenerateTextRequest,
    messages: Anthropic.MessageParam[],
    combinedSystemPrompt?: string,
  ): Promise<AIGenerateTextResponse> {
    const response = await this.client.messages.create({
      model: request.model || this.defaultModel,
      max_tokens: request.maxTokens || this.defaultMaxTokens,
      temperature: request.temperature ?? this.defaultTemperature,
      system: combinedSystemPrompt || request.systemPrompt, // Usar combinedSystemPrompt se fornecido
      messages: messages,
    });

    const content = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';

    const tokensUsed = (response.usage.input_tokens || 0) + (response.usage.output_tokens || 0);

    return {
      content,
      tokensUsed,
      model: response.model,
      finishReason: response.stop_reason || undefined,
    };
  }

  /**
   * Health check - verify API key and connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      const apiKey = this.configService.get<string>('ANTHROPIC_API_KEY');
      return !!apiKey && apiKey.length > 0;
    } catch (error) {
      return false;
    }
  }
}

