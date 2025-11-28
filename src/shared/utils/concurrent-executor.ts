/* eslint-disable prettier/prettier */

/**
 * Utility para executar múltiplas promises com controle de concorrência
 * Útil para paralelizar geração de arquivos sem sobrecarregar a API
 */

export interface ConcurrentExecutorOptions {
  /**
   * Número máximo de promises executadas simultaneamente
   * @default 5
   */
  concurrency?: number;
  /**
   * Se true, continua executando mesmo se algumas promises falharem
   * @default true
   */
  continueOnError?: boolean;
  /**
   * Callback opcional para progresso (chamado após cada item processado)
   */
  onProgress?: (completed: number, total: number) => void;
  /**
   * Número máximo de tentativas de retry para erros de API
   * @default 3
   */
  maxRetries?: number;
  /**
   * Delay inicial em ms para retry (backoff exponencial)
   * @default 1000
   */
  retryDelayMs?: number;
}

export interface ConcurrentResult<T, R> {
  item: T;
  result?: R;
  error?: Error;
  index: number;
}

/**
 * Retry logic for failed operations with exponential backoff
 * Handles API errors (429, 504, 529, 524) and timeouts
 */
async function executeWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000,
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      
      // Verificar se é erro de API que deve ser retryado
      const isRetryableError = 
        error?.statusCode === 429 || // Rate limit
        error?.statusCode === 504 || // Gateway timeout
        error?.statusCode === 529 || // Service overloaded
        error?.statusCode === 524 || // Timeout
        error?.message?.includes('rate limit') ||
        error?.message?.includes('timeout') ||
        error?.message?.includes('timed out') ||
        error?.message?.includes('AI operation timed out'); // ADICIONAR
      
      if (!isRetryableError || attempt === maxRetries) {
        throw error;
      }
      
      // Backoff exponencial
      const delay = delayMs * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

/**
 * Executa múltiplas promises com limite de concorrência
 * 
 * @param items Array de itens a serem processados
 * @param executor Função que processa cada item e retorna uma Promise
 * @param options Opções de execução (concurrency, continueOnError, onProgress)
 * @returns Array de resultados com item, result (se sucesso) ou error (se falhou)
 * 
 * @example
 * const results = await executeConcurrently(
 *   [1, 2, 3, 4, 5],
 *   async (num) => num * 2,
 *   { concurrency: 2 }
 * );
 */
export async function executeConcurrently<T, R>(
  items: T[],
  executor: (item: T, index: number) => Promise<R>,
  options: ConcurrentExecutorOptions = {},
): Promise<ConcurrentResult<T, R>[]> {
  const {
    concurrency = 5,
    continueOnError = true,
    onProgress,
    maxRetries = 3,
    retryDelayMs = 1000,
  } = options;

  if (items.length === 0) {
    return [];
  }

  const results: ConcurrentResult<T, R>[] = new Array(items.length);
  let completed = 0;
  let currentIndex = 0;

  // Função para processar próximo item
  const processNext = async (): Promise<void> => {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      const item = items[index];

      try {
        // Usar retry aqui para erros de API
        const result = await executeWithRetry(
          () => executor(item, index),
          maxRetries,
          retryDelayMs,
        );
        results[index] = { item, result, index };
      } catch (error: any) {
        results[index] = {
          item,
          error: error instanceof Error ? error : new Error(String(error)),
          index,
        };

        if (!continueOnError) {
          throw error;
        }
      }

      completed++;
      if (onProgress) {
        onProgress(completed, items.length);
      }
    }
  };

  // Criar pool de workers (limitado por concurrency)
  const workers: Promise<void>[] = [];
  const maxWorkers = Math.min(concurrency, items.length);

  for (let i = 0; i < maxWorkers; i++) {
    workers.push(processNext());
  }

  // Aguardar todos os workers terminarem
  await Promise.all(workers);

  return results;
}

/**
 * Agrupa itens por nível de dependência para processamento em lotes
 * Útil para processar arquivos que têm dependências entre si
 * 
 * @param items Array de itens
 * @param getDependencies Função que retorna as dependências de um item
 * @returns Array de lotes, onde cada lote pode ser processado em paralelo
 * 
 * @example
 * const batches = groupByDependencyLevel(
 *   files,
 *   (file) => file.dependencies || []
 * );
 * // Processa cada batch em paralelo, mas batches sequencialmente
 */
export function groupByDependencyLevel<T>(
  items: T[],
  getDependencies: (item: T) => string[],
): T[][] {
  const batches: T[][] = [];
  const processed = new Set<string>();

  // Criar mapa de itens para lookup rápido por path
  const itemMap = new Map<string, T>();
  items.forEach((item, index) => {
    const id = (item as any).path || (item as any).filePath || String(index);
    itemMap.set(id, item);
  });

  const remaining = [...items];

  while (remaining.length > 0) {
    const currentBatch: T[] = [];
    const nextRemaining: T[] = [];

    for (const item of remaining) {
      const deps = getDependencies(item);
      const allDepsProcessed = deps.length === 0 || deps.every(dep => processed.has(dep));

      if (allDepsProcessed) {
        currentBatch.push(item);
        const id = (item as any).path || (item as any).filePath || String(items.indexOf(item));
        processed.add(id);
      } else {
        nextRemaining.push(item);
      }
    }

    if (currentBatch.length === 0 && nextRemaining.length > 0) {
      // Circular dependency ou dependência faltando - adicionar todos restantes
      batches.push(nextRemaining);
      break;
    }

    if (currentBatch.length > 0) {
      batches.push(currentBatch);
    }

    remaining.length = 0;
    remaining.push(...nextRemaining);
  }

  return batches;
}

