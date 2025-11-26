/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIAdapter, AIGenerateTextRequest, AIGenerateTextResponse } from '../../../application/adapters/ai-adapter.abstract';
import OpenAI from 'openai';

/**
 * OpenAI AI Adapter
 * Implements AI text generation through OpenAI GPT API
 * 
 * - GPT-4.x: Uses chat.completions.create() with max_tokens
 * - GPT-5.x: Uses responses.create() with max_output_tokens and chunked generation
 * 
 * @see https://platform.openai.com/docs/api-reference/chat
 * @see https://platform.openai.com/docs/api-reference/responses
 */
@Injectable()
export class OpenAIAIAdapter extends AIAdapter {
  private readonly logger = new Logger(OpenAIAIAdapter.name);
  private readonly client: OpenAI;
  private readonly CHUNK_SIZE_MIN = 1500;
  private readonly CHUNK_SIZE_MAX = 6000; // Aumentado para permitir JSONs maiores
  private readonly CHUNK_SIZE_DEFAULT = 3000; // Aumentado para engineering plans

  constructor(private readonly configService: ConfigService) {
    super('gpt-4o'); // Default model for OpenAI
    
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    
    if (!apiKey) {
      this.logger.warn('OPENAI_API_KEY not found in environment variables');
    }

    this.client = new OpenAI({
      apiKey: apiKey || '',
    });

    this.logger.log('✅ OpenAI AI Adapter initialized');
  }

  /**
   * Generate text using OpenAI GPT API
   * Routes to appropriate API based on model version
   */
  async generateText(request: AIGenerateTextRequest): Promise<AIGenerateTextResponse> {
    this.validateRequest(request);

    try {
      const model = request.model || this.defaultModel;
      this.logger.log(`Generating text with model: ${model}`);

      // Executar com timeout e retry
      const timeoutMs = request.timeout || this.timeout;
      const result = await this.executeWithTimeout(
        this.executeWithRetry(() => this.callOpenAIAPI(request)),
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
   * Check if model is GPT-5.x
   */
  private isGPT5Model(model: string): boolean {
    return model.startsWith('gpt-5');
  }

  /**
   * Build messages array from request
   * Universal system prompt vem primeiro, depois phase-specific do conversationHistory
   */
  private buildMessages(request: AIGenerateTextRequest): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

    // Adicionar universal system prompt primeiro (system-only context fixo)
    if (request.systemPrompt) {
      messages.push({
        role: 'system',
        content: request.systemPrompt,
      });
    }

    // Adicionar histórico de conversa se fornecido
    // Mensagens de sistema do conversationHistory vêm depois do universal (phase-specific)
    if (request.conversationHistory && request.conversationHistory.length > 0) {
      for (const msg of request.conversationHistory) {
        if (msg.role === 'user' || msg.role === 'assistant' || msg.role === 'system') {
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

    return messages;
  }

  /**
   * Extract tokens from OpenAI usage object
   * Supports both GPT-4.x and GPT-5.x formats
   */
  private extractTokens(usage: any): number {
    if (!usage) {
      return 0;
    }

    // GPT-5.x format: total_tokens or (input_tokens + output_tokens)
    if ('total_tokens' in usage && typeof usage.total_tokens === 'number') {
      return usage.total_tokens;
    }

    if ('input_tokens' in usage && 'output_tokens' in usage) {
      const input = typeof usage.input_tokens === 'number' ? usage.input_tokens : 0;
      const output = typeof usage.output_tokens === 'number' ? usage.output_tokens : 0;
      const total = input + output;
      return isNaN(total) ? 0 : total;
    }

    // GPT-4.x format: prompt_tokens + completion_tokens
    const promptTokens = typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : 0;
    const completionTokens = typeof usage.completion_tokens === 'number' ? usage.completion_tokens : 0;
    const total = promptTokens + completionTokens;

    // Ensure we never return NaN
    return isNaN(total) ? 0 : total;
  }

  /**
   * Call OpenAI API - routes to appropriate endpoint based on model
   */
  private async callOpenAIAPI(request: AIGenerateTextRequest): Promise<AIGenerateTextResponse> {
    const model = request.model || this.defaultModel;
    const isGPT5 = this.isGPT5Model(model);

    // GPT-5.x: Use Responses API with chunked generation
    if (isGPT5) {
      return this.callOpenAIAPIChunked(request, model);
    }

    // GPT-4.x: Use Chat Completions API (standard)
    return this.callOpenAIAPIChatCompletions(request, model);
  }

  /**
   * Call OpenAI Chat Completions API for GPT-4.x models
   */
  private async callOpenAIAPIChatCompletions(
    request: AIGenerateTextRequest,
    model: string,
  ): Promise<AIGenerateTextResponse> {
    const messages = this.buildMessages(request);

    const response = await this.client.chat.completions.create({
      model,
      max_tokens: request.maxTokens || this.defaultMaxTokens,
      temperature: request.temperature ?? this.defaultTemperature,
      messages,
    });

    const content = response.choices[0]?.message?.content || '';
    const tokensUsed = this.extractTokens(response.usage);
    const finishReason = response.choices[0]?.finish_reason || undefined;

    return {
      content,
      tokensUsed,
      model: response.model,
      finishReason,
    };
  }

  /**
   * Call OpenAI Responses API for GPT-5.x models with chunked generation
   */
  private async callOpenAIAPIChunked(
    request: AIGenerateTextRequest,
    model: string,
  ): Promise<AIGenerateTextResponse> {
    const maxTotalTokens = request.maxTokens || this.defaultMaxTokens;
    const chunkSize = Math.min(
      Math.max(this.CHUNK_SIZE_DEFAULT, this.CHUNK_SIZE_MIN),
      this.CHUNK_SIZE_MAX,
    );

    // Combinar universal systemPrompt com mensagens de sistema do conversationHistory
    const combinedSystemPrompt = this.buildCombinedSystemPrompt(request);
    const userPrompt = request.prompt;

    this.logger.log(`Starting chunked generation for ${model} (chunk size: ${chunkSize}, max total: ${maxTotalTokens})`);

    const result = await this.generateInChunks(
      userPrompt,
      combinedSystemPrompt,
      model,
      chunkSize,
      maxTotalTokens,
    );

    return result;
  }

  /**
   * Build combined system prompt from request.systemPrompt and conversationHistory system messages
   * For GPT-5.x, we combine all system messages into a single instructions field
   */
  private buildCombinedSystemPrompt(request: AIGenerateTextRequest): string {
    const systemPrompts: string[] = [];
    
    // Universal system prompt primeiro
    if (request.systemPrompt) {
      systemPrompts.push(request.systemPrompt);
    }
    
    // Phase-specific system prompts do conversationHistory
    if (request.conversationHistory && request.conversationHistory.length > 0) {
      for (const msg of request.conversationHistory) {
        if (msg.role === 'system') {
          systemPrompts.push(msg.content);
        }
      }
    }
    
    return systemPrompts.length > 0 ? systemPrompts.join('\n\n') : '';
  }

  /**
   * Generate text in chunks using Responses API for GPT-5.x
   * Sends complete input array on each iteration
   */
  private async generateInChunks(
    prompt: string,
    systemPrompt: string,
    model: string,
    chunkSize: number,
    maxTotalTokens: number,
  ): Promise<AIGenerateTextResponse> {
    let generated = '';
    let totalTokensUsed = 0;
    let finishReason: string | undefined = 'length';
    let iterations = 0;
    const maxIterations = Math.ceil(maxTotalTokens / chunkSize) + 5; // Safety limit

    // Continue generating while finish_reason is "length" and we haven't exceeded limits
    while (finishReason === 'length' && iterations < maxIterations) {
      iterations++;
      const currentMaxTokens = Math.min(chunkSize, maxTotalTokens - totalTokensUsed);

      if (currentMaxTokens <= 0) {
        this.logger.warn('Reached max tokens limit, stopping chunked generation');
        break;
      }

      this.logger.log(`Chunk ${iterations}: requesting ${currentMaxTokens} tokens (generated so far: ${generated.length} chars)`);

      try {
        // Build input array for Responses API
        // Always use array format to include conversation history
        const inputItems: any[] = [];

        // Add initial user prompt (always include it)
        inputItems.push({
          type: 'message',
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: prompt,
            },
          ],
        });

        // Add previously generated content as assistant message (if any)
        if (generated) {
          // Include previous assistant output
          inputItems.push({
            type: 'message',
            role: 'assistant',
            content: [
              {
                type: 'output_text',
                text: generated,
              },
            ],
          });

          // Add continuation prompt
          inputItems.push({
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: 'Continue exatamente de onde parou.',
              },
            ],
          });
        }

        // Call Responses API for GPT-5.x
        const response = await this.client.responses.create({
          model,
          input: inputItems,
          instructions: systemPrompt || undefined, // Use instructions for system prompt
          max_output_tokens: currentMaxTokens,
          temperature: this.defaultTemperature,
        });

        // Extract output_text from response
        const chunkContent = this.extractOutputText(response);
        const chunkTokens = this.extractTokens(response.usage);
        finishReason = this.extractFinishReason(response);

        if (chunkContent && chunkContent.trim().length > 0) {
          generated += chunkContent;
          totalTokensUsed += chunkTokens;

          this.logger.log(
            `Chunk ${iterations} completed: ${chunkContent.length} chars, ${chunkTokens} tokens, finish_reason: ${finishReason}`,
          );
          
          // Verificar se excedemos o limite total de tokens
          if (totalTokensUsed >= maxTotalTokens) {
            this.logger.warn(`Reached max tokens limit (${maxTotalTokens}), stopping chunked generation`);
            break;
          }
        } else {
          this.logger.warn(`Chunk ${iterations} returned empty content, stopping`);
          break;
        }

        // Stop if we've reached a natural completion
        if (finishReason !== 'length') {
          this.logger.log(`Chunked generation completed naturally: ${finishReason}`);
          break;
        }
      } catch (error: any) {
        this.logger.error(`Error in chunk ${iterations}: ${error.message}`, error.stack);
        // If we have some content, return it; otherwise throw
        if (generated.length > 0) {
          this.logger.warn('Returning partial content due to error');
          break;
        }
        throw error;
      }
    }

    if (iterations >= maxIterations) {
      this.logger.warn(`Reached max iterations (${maxIterations}), stopping chunked generation`);
    }

    this.logger.log(
      `Chunked generation finished: ${iterations} chunks, ${generated.length} chars, ${totalTokensUsed} total tokens`,
    );

    return {
      content: generated,
      tokensUsed: totalTokensUsed,
      model,
      finishReason: finishReason !== 'length' ? finishReason : undefined,
    };
  }

  /**
   * Extract output_text from GPT-5.x Responses API response
   */
  private extractOutputText(response: any): string {
    // GPT-5.x Responses API format: response.output is an array of ResponseOutputItem
    // We need to find ResponseOutputMessage and extract text from ResponseOutputText items
    if (response.output && Array.isArray(response.output)) {
      for (const item of response.output) {
        // Look for message type
        if (item.type === 'message' && item.content && Array.isArray(item.content)) {
          // Extract text from all output_text items
          const texts: string[] = [];
          for (const contentItem of item.content) {
            if (contentItem.type === 'output_text' && contentItem.text) {
              texts.push(contentItem.text);
            }
          }
          if (texts.length > 0) {
            return texts.join('');
          }
        }
      }
    }

    // Fallback: try response.output_text (if SDK adds this helper)
    if (response.output_text && typeof response.output_text === 'string') {
      return response.output_text;
    }

    // Fallback: try response.output as string
    if (response.output && typeof response.output === 'string') {
      return response.output;
    }

    // Fallback: try response.text
    if (response.text && typeof response.text === 'string') {
      return response.text;
    }

    return '';
  }

  /**
   * Extract finish_reason from GPT-5.x Responses API response
   */
  private extractFinishReason(response: any): string | undefined {
    // GPT-5.x Responses API: check response.status
    // Status can be: 'completed', 'failed', 'in_progress', 'cancelled', 'queued', 'incomplete'
    if (response.status) {
      // If status is 'completed', check if we need more tokens (length)
      // If status is 'incomplete', it means we hit length limit
      if (response.status === 'incomplete') {
        return 'length';
      }
      if (response.status === 'completed') {
        return 'stop';
      }
      if (response.status === 'failed') {
        return 'error';
      }
    }

    // Try response.finish_reason (if SDK adds this)
    if (response.finish_reason) {
      return response.finish_reason;
    }

    // Default: assume "length" if we can't determine (for chunking continuation)
    return 'length';
  }

  /**
   * Health check - verify API key and connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      const apiKey = this.configService.get<string>('OPENAI_API_KEY');
      return !!apiKey && apiKey.length > 0;
    } catch (error) {
      return false;
    }
  }
}
