# BUILDER PLATFORM - INTEGRAÇÃO KAFKA + REDIS + LLM

## 5.1 KAFKA - MENSAGERIA ENTRE AGENTES

### Tópicos Kafka Structure
```
builder.agent.planner     # PlannerAgent jobs
builder.agent.task        # TaskAgent jobs  
builder.agent.code        # CodeAgent jobs
builder.agent.ux          # UXAgent jobs
builder.agent.infra       # InfraAgent jobs
builder.agent.suggest     # SuggestAgent jobs (high priority)
builder.agent.test        # TestAgent jobs
builder.agent.doc         # DocAgent jobs
builder.agent.review      # ReviewAgent jobs
builder.agent.memory      # MemoryAgent jobs

builder.events.project    # Project lifecycle events
builder.events.snapshot   # Snapshot created/restored
builder.events.file       # File operations
builder.events.error      # Error handling & recovery

builder.pipeline.status   # Pipeline orchestration
builder.pipeline.priority # High priority overrides
```

### KafkaProducer Service
```typescript
@Injectable()
export class KafkaProducer {
  private kafka: Kafka;
  private producer: Producer;
  
  constructor(private readonly configService: ConfigService) {
    this.kafka = new Kafka({
      clientId: 'builder-platform',
      brokers: this.configService.get('KAFKA_BROKERS').split(','),
      ssl: this.configService.get('KAFKA_SSL') === 'true',
      sasl: {
        mechanism: 'plain',
        username: this.configService.get('KAFKA_USERNAME'),
        password: this.configService.get('KAFKA_PASSWORD'),
      },
    });
    
    this.producer = this.kafka.producer({
      maxInFlightRequests: 1,
      idempotent: true,
      transactionTimeout: 30000,
    });
  }
  
  async send(message: {
    topic: string;
    key: string;
    value: Record<string, any>;
    headers?: Record<string, string>;
    partition?: number;
  }): Promise<void> {
    await this.producer.send({
      topic: message.topic,
      messages: [{
        key: message.key,
        value: JSON.stringify(message.value),
        headers: {
          timestamp: Date.now().toString(),
          source: 'builder-api',
          ...message.headers,
        },
        partition: message.partition,
      }],
    });
  }
  
  async sendBatch(messages: Array<{
    topic: string;
    key: string;
    value: Record<string, any>;
  }>): Promise<void> {
    const topicMessages = messages.reduce((acc, msg) => {
      if (!acc[msg.topic]) acc[msg.topic] = [];
      acc[msg.topic].push({
        key: msg.key,
        value: JSON.stringify(msg.value),
        headers: { timestamp: Date.now().toString() },
      });
      return acc;
    }, {} as Record<string, any[]>);
    
    await this.producer.sendBatch({
      topicMessages: Object.entries(topicMessages).map(([topic, messages]) => ({
        topic,
        messages,
      })),
    });
  }
}
```

### Agent Consumer Base Class
```typescript
@Injectable()
export abstract class BaseAgentConsumer {
  protected kafka: Kafka;
  protected consumer: Consumer;
  protected abstract agentType: BuilderAgentType;
  
  constructor(
    protected readonly configService: ConfigService,
    protected readonly agentRunRepository: BuilderAgentRunRepository,
    protected readonly logService: BuilderLogService,
  ) {
    this.kafka = new Kafka({
      clientId: `builder-${this.agentType.toLowerCase()}`,
      brokers: this.configService.get('KAFKA_BROKERS').split(','),
    });
    
    this.consumer = this.kafka.consumer({
      groupId: `builder-agent-${this.agentType.toLowerCase()}`,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
      maxWaitTimeInMs: 5000,
    });
  }
  
  async startConsuming(): Promise<void> {
    await this.consumer.subscribe({
      topic: `builder.agent.${this.agentType.toLowerCase()}`,
      fromBeginning: false,
    });
    
    await this.consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const payload = JSON.parse(message.value?.toString() || '{}');
          await this.processMessage(payload);
        } catch (error) {
          await this.handleError(error, message);
        }
      },
    });
  }
  
  protected async processMessage(payload: AgentJobPayload): Promise<void> {
    // 1. Update agent run status
    await this.agentRunRepository.update(payload.runId, {
      status: BuilderAgentStatus.RUNNING,
      startedAt: new Date(),
    });
    
    // 2. Log start
    await this.logService.log({
      projectId: payload.projectId,
      level: BuilderLogLevel.INFO,
      message: `${this.agentType} started processing`,
      source: this.agentType,
      agentRunId: payload.runId,
    });
    
    try {
      // 3. Execute agent logic
      const result = await this.executeAgent(payload);
      
      // 4. Update with success
      await this.agentRunRepository.update(payload.runId, {
        status: BuilderAgentStatus.COMPLETED,
        output: result.output,
        tokensUsed: result.tokensUsed,
        finishedAt: new Date(),
        duration: Date.now() - payload.startTime,
      });
      
      // 5. Publish completion event
      await this.publishCompletionEvent(payload, result);
      
    } catch (error) {
      // 6. Handle failure
      await this.handleAgentFailure(payload, error);
    }
  }
  
  protected abstract executeAgent(payload: AgentJobPayload): Promise<AgentExecutionResult>;
}
```

## 5.2 REDIS - CACHE + EMBEDDINGS + SESSIONS

### Redis Configuration
```typescript
@Injectable()
export class RedisService {
  private redis: Redis;
  private subscriber: Redis;
  private publisher: Redis;
  
  constructor(private readonly configService: ConfigService) {
    const redisConfig = {
      host: this.configService.get('REDIS_HOST'),
      port: this.configService.get('REDIS_PORT'),
      password: this.configService.get('REDIS_PASSWORD'),
      db: 0,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
    };
    
    this.redis = new Redis(redisConfig);
    this.subscriber = new Redis(redisConfig);
    this.publisher = new Redis(redisConfig);
  }
  
  // Cache Operations
  async set(key: string, value: any, ttl?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttl) {
      await this.redis.setex(key, ttl, serialized);
    } else {
      await this.redis.set(key, serialized);
    }
  }
  
  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.get(key);
    return value ? JSON.parse(value) : null;
  }
  
  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }
  
  async exists(key: string): Promise<boolean> {
    return (await this.redis.exists(key)) === 1;
  }
  
  // Vector Operations for Embeddings
  async setVector(key: string, vector: number[], metadata: Record<string, any>): Promise<void> {
    await this.redis.hset(key, {
      vector: JSON.stringify(vector),
      metadata: JSON.stringify(metadata),
      timestamp: Date.now(),
    });
  }
  
  async getVector(key: string): Promise<{ vector: number[]; metadata: Record<string, any> } | null> {
    const data = await this.redis.hmget(key, 'vector', 'metadata');
    if (!data[0] || !data[1]) return null;
    
    return {
      vector: JSON.parse(data[0]),
      metadata: JSON.parse(data[1]),
    };
  }
  
  // Session Management
  async setSession(sessionId: string, data: any, ttl: number = 3600): Promise<void> {
    await this.set(`session:${sessionId}`, data, ttl);
  }
  
  async getSession(sessionId: string): Promise<any> {
    return this.get(`session:${sessionId}`);
  }
  
  // Rate Limiting
  async incrementRateLimit(key: string, window: number, limit: number): Promise<{
    count: number;
    remaining: number;
    resetTime: number;
  }> {
    const pipeline = this.redis.pipeline();
    const now = Date.now();
    const windowStart = now - window * 1000;
    
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zadd(key, now, `${now}-${Math.random()}`);
    pipeline.zcard(key);
    pipeline.expire(key, window);
    
    const results = await pipeline.exec();
    const count = results?.[2]?.[1] as number || 0;
    
    return {
      count,
      remaining: Math.max(0, limit - count),
      resetTime: now + window * 1000,
    };
  }
  
  // Pub/Sub for Real-time Events
  async publish(channel: string, message: any): Promise<void> {
    await this.publisher.publish(channel, JSON.stringify(message));
  }
  
  async subscribe(channel: string, callback: (message: any) => void): Promise<void> {
    await this.subscriber.subscribe(channel);
    this.subscriber.on('message', (ch, msg) => {
      if (ch === channel) {
        callback(JSON.parse(msg));
      }
    });
  }
}
```

### Embedding Service (Vector Store)
```typescript
@Injectable()
export class EmbeddingService {
  constructor(
    private readonly redisService: RedisService,
    private readonly anthropicAdapter: AnthropicAdapter,
  ) {}
  
  async generateAndStore(input: {
    projectId: string;
    text: string;
    type: 'context' | 'file' | 'conversation' | 'requirement';
    metadata?: Record<string, any>;
  }): Promise<string> {
    // 1. Generate embedding using Anthropic
    const embedding = await this.anthropicAdapter.generateEmbedding(input.text);
    
    // 2. Create storage key
    const key = `embedding:${input.projectId}:${input.type}:${Date.now()}`;
    
    // 3. Store in Redis
    await this.redisService.setVector(key, embedding, {
      projectId: input.projectId,
      type: input.type,
      textLength: input.text.length,
      createdAt: new Date().toISOString(),
      ...input.metadata,
    });
    
    // 4. Add to project index
    await this.redisService.redis.sadd(`project:${input.projectId}:embeddings`, key);
    
    return key;
  }
  
  async searchSimilar(input: {
    query: string;
    projectId: string;
    type?: string;
    maxResults?: number;
    threshold?: number;
  }): Promise<Array<{
    key: string;
    similarity: number;
    metadata: Record<string, any>;
  }>> {
    // 1. Generate query embedding
    const queryEmbedding = await this.anthropicAdapter.generateEmbedding(input.query);
    
    // 2. Get all embeddings for project
    const embeddingKeys = await this.redisService.redis.smembers(
      `project:${input.projectId}:embeddings`
    );
    
    // 3. Calculate similarities
    const similarities: Array<{
      key: string;
      similarity: number;
      metadata: Record<string, any>;
    }> = [];
    
    for (const key of embeddingKeys) {
      const stored = await this.redisService.getVector(key);
      if (!stored) continue;
      
      // Filter by type if specified
      if (input.type && stored.metadata.type !== input.type) continue;
      
      // Calculate cosine similarity
      const similarity = this.cosineSimilarity(queryEmbedding, stored.vector);
      
      // Apply threshold
      if (similarity >= (input.threshold || 0.7)) {
        similarities.push({
          key,
          similarity,
          metadata: stored.metadata,
        });
      }
    }
    
    // 4. Sort by similarity and limit results
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, input.maxResults || 10);
  }
  
  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magnitudeA * magnitudeB);
  }
}
```

## 5.3 LLM INTEGRATION - ANTHROPIC VIA MCP

### Anthropic Adapter
```typescript
@Injectable()
export class AnthropicAdapter {
  private client: Anthropic;
  
  constructor(private readonly configService: ConfigService) {
    this.client = new Anthropic({
      apiKey: this.configService.get('ANTHROPIC_API_KEY'),
    });
  }
  
  async sendMessage(input: {
    prompt: string;
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
    model?: string;
  }): Promise<{
    content: string;
    tokensUsed: number;
    model: string;
    finishReason: string;
  }> {
    const response = await this.client.messages.create({
      model: input.model || 'claude-3-opus-20240229',
      max_tokens: input.maxTokens || 4000,
      temperature: input.temperature || 0.7,
      system: input.systemPrompt,
      messages: [{
        role: 'user',
        content: input.prompt,
      }],
    });
    
    return {
      content: response.content[0].type === 'text' ? response.content[0].text : '',
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
      model: response.model,
      finishReason: response.stop_reason || 'unknown',
    };
  }
  
  async generateEmbedding(text: string): Promise<number[]> {
    // Note: Anthropic doesn't have direct embeddings API
    // This would use a dedicated embedding service or model
    // For now, using a mock implementation
    
    // In production, use OpenAI embeddings or similar
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.configService.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-ada-002',
        input: text,
      }),
    });
    
    const data = await response.json();
    return data.data[0].embedding;
  }
  
  async streamMessage(input: {
    prompt: string;
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
    onChunk?: (chunk: string) => void;
  }): Promise<{
    content: string;
    tokensUsed: number;
  }> {
    let fullContent = '';
    let tokensUsed = 0;
    
    const stream = await this.client.messages.create({
      model: 'claude-3-opus-20240229',
      max_tokens: input.maxTokens || 4000,
      temperature: input.temperature || 0.7,
      system: input.systemPrompt,
      messages: [{
        role: 'user',
        content: input.prompt,
      }],
      stream: true,
    });
    
    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        const text = chunk.delta.text;
        fullContent += text;
        input.onChunk?.(text);
      }
      
      if (chunk.type === 'message_delta' && chunk.usage) {
        tokensUsed = chunk.usage.output_tokens;
      }
    }
    
    return {
      content: fullContent,
      tokensUsed,
    };
  }
}
```

### MCP Client Integration
```typescript
@Injectable()
export class MCPClient {
  private clients: Map<string, MCPClientConnection> = new Map();
  
  constructor(private readonly configService: ConfigService) {}
  
  async createConnection(serverId: string, config: {
    command: string;
    args: string[];
    env?: Record<string, string>;
  }): Promise<void> {
    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      env: { ...process.env, ...config.env },
    });
    
    const client = new Client({
      name: `builder-${serverId}`,
      version: '1.0.0',
    }, {
      capabilities: {
        tools: {},
        resources: {},
      },
    });
    
    await client.connect(transport);
    this.clients.set(serverId, client);
  }
  
  async executeTool(serverId: string, toolName: string, args: Record<string, any>): Promise<any> {
    const client = this.clients.get(serverId);
    if (!client) {
      throw new Error(`MCP client ${serverId} not found`);
    }
    
    const result = await client.callTool({
      name: toolName,
      arguments: args,
    });
    
    return result;
  }
  
  async getResource(serverId: string, uri: string): Promise<any> {
    const client = this.clients.get(serverId);
    if (!client) {
      throw new Error(`MCP client ${serverId} not found`);
    }
    
    const result = await client.readResource({ uri });
    return result;
  }
  
  async initializeAgentTools(): Promise<void> {
    // Initialize MCP connections for different tools
    
    // File system operations
    await this.createConnection('filesystem', {
      command: 'npx',
      args: ['@modelcontextprotocol/server-filesystem', '/tmp/builder-sandbox'],
    });
    
    // Git operations
    await this.createConnection('git', {
      command: 'npx',
      args: ['@modelcontextprotocol/server-git'],
    });
    
    // Docker operations
    await this.createConnection('docker', {
      command: 'npx',
      args: ['@modelcontextprotocol/server-docker'],
    });
    
    // Custom builder tools
    await this.createConnection('builder', {
      command: 'node',
      args: ['./builder-mcp-server.js'],
      env: {
        BUILDER_API_URL: this.configService.get('BUILDER_API_URL'),
        BUILDER_API_KEY: this.configService.get('BUILDER_API_KEY'),
      },
    });
  }
}
```

## 5.4 AGENT ORCHESTRATOR

### Agent Orchestrator Core
```typescript
@Injectable()
export class AgentOrchestrator {
  constructor(
    private readonly kafkaProducer: KafkaProducer,
    private readonly redisService: RedisService,
    private readonly agentRunRepository: BuilderAgentRunRepository,
    private readonly contextRepository: BuilderContextRepository,
    private readonly quotaService: QuotaService,
  ) {}
  
  async dispatch(input: {
    projectId: string;
    agentType: BuilderAgentType;
    input: Record<string, any>;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    triggeredBy?: string;
    parentRunId?: string;
    options?: AgentOptions;
  }): Promise<string> {
    // 1. Validate quotas
    await this.quotaService.checkAgentQuota(input.projectId, input.agentType);
    
    // 2. Generate run ID
    const runId = `${input.agentType.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // 3. Create agent run record
    await this.agentRunRepository.create({
      projectId: input.projectId,
      agentType: input.agentType,
      runId,
      input: input.input,
      status: BuilderAgentStatus.PENDING,
      triggeredBy: input.triggeredBy,
      parentRunId: input.parentRunId,
    });
    
    // 4. Determine topic based on priority and agent type
    const topic = this.getTopicForAgent(input.agentType, input.priority);
    
    // 5. Send to Kafka
    await this.kafkaProducer.send({
      topic,
      key: runId,
      value: {
        runId,
        projectId: input.projectId,
        agentType: input.agentType,
        input: input.input,
        options: input.options || {},
        priority: input.priority || 'MEDIUM',
        triggeredBy: input.triggeredBy,
        parentRunId: input.parentRunId,
        timestamp: Date.now(),
      },
      headers: {
        priority: input.priority || 'MEDIUM',
        agentType: input.agentType,
        projectId: input.projectId,
      },
    });
    
    // 6. Cache agent run for quick access
    await this.redisService.set(`agent:${runId}`, {
      projectId: input.projectId,
      agentType: input.agentType,
      status: BuilderAgentStatus.PENDING,
      createdAt: new Date().toISOString(),
    }, 3600); // 1 hour TTL
    
    return runId;
  }
  
  async getPipeline(projectId: string): Promise<AgentPipeline> {
    const context = await this.contextRepository.findByProjectId(projectId);
    const activeRuns = await this.getActiveAgentRuns(projectId);
    
    return {
      projectId,
      status: this.calculatePipelineStatus(activeRuns),
      currentPhase: this.detectCurrentPhase(context, activeRuns),
      nextAgents: this.determineNextAgents(context, activeRuns),
      activeRuns: activeRuns.map(run => ({
        runId: run.runId,
        agentType: run.agentType,
        status: run.status,
        startedAt: run.startedAt,
        estimatedCompletion: this.estimateCompletion(run),
      })),
      completedPhases: this.getCompletedPhases(context),
      overallProgress: this.calculateOverallProgress(context, activeRuns),
    };
  }
  
  private getTopicForAgent(agentType: BuilderAgentType, priority?: string): string {
    if (priority === 'CRITICAL') {
      return 'builder.pipeline.priority';
    }
    
    if (agentType === BuilderAgentType.SUGGEST) {
      return 'builder.agent.suggest'; // High-priority queue for real-time suggestions
    }
    
    return `builder.agent.${agentType.toLowerCase()}`;
  }
}
```
