# BUILDER PLATFORM - USE CASES DETALHADOS

## 4.1 PROJECT USE CASES

### CreateBuilderProjectUseCase
```typescript
interface CreateBuilderProjectInput {
  userId: string;
  companyId: string;
  name: string;
  description?: string;
  prompt: string; // Prompt inicial do usuário
  stackType: BuilderStackType;
  framework?: string;
  language?: string;
  integrations?: {
    zhexCheckout?: boolean;
    zhexPayments?: boolean;
    customAPIs?: string[];
  };
}

interface CreateBuilderProjectOutput {
  success: boolean;
  projectId: string;
  status: BuilderProjectStatus;
  estimatedTokens: number;
  estimatedCost: number;
  nextSteps: {
    plannerAgentScheduled: boolean;
    expectedCompletionTime: string;
  };
}

@Injectable()
export class CreateBuilderProjectUseCase {
  constructor(
    private readonly projectRepository: BuilderProjectRepository,
    private readonly contextRepository: BuilderContextRepository,
    private readonly agentOrchestrator: AgentOrchestrator,
    private readonly pricingCalculator: PricingCalculator,
  ) {}

  async execute(input: CreateBuilderProjectInput): Promise<CreateBuilderProjectOutput> {
    // 1. Validate user quotas and limits
    await this.validateUserQuotas(input.userId, input.companyId);
    
    // 2. Create project
    const project = await this.projectRepository.create({
      ...input,
      status: BuilderProjectStatus.PLANNING,
      progress: 0,
    });
    
    // 3. Initialize context
    await this.contextRepository.create({
      projectId: project.id,
      summary: `Project: ${input.name}\nPrompt: ${input.prompt}`,
    });
    
    // 4. Calculate initial estimates
    const estimates = await this.pricingCalculator.estimateProject(input);
    
    // 5. Schedule PlannerAgent
    const plannerRun = await this.agentOrchestrator.dispatch({
      projectId: project.id,
      agentType: BuilderAgentType.PLANNER,
      input: {
        prompt: input.prompt,
        stackType: input.stackType,
        framework: input.framework,
        integrations: input.integrations,
      },
      priority: 'HIGH',
    });
    
    return {
      success: true,
      projectId: project.id,
      status: project.status,
      estimatedTokens: estimates.tokens,
      estimatedCost: estimates.cost,
      nextSteps: {
        plannerAgentScheduled: true,
        expectedCompletionTime: estimates.timeEstimate,
      },
    };
  }
}
```

### GetProjectDetailsUseCase
```typescript
interface GetProjectDetailsInput {
  projectId: string;
  userId: string;
  includeFiles?: boolean;
  includeSnapshots?: boolean;
  includeConversations?: boolean;
}

interface GetProjectDetailsOutput {
  success: boolean;
  project: {
    id: string;
    name: string;
    description: string;
    status: BuilderProjectStatus;
    progress: number;
    createdAt: string;
    updatedAt: string;
  };
  context?: {
    requirements: string;
    design: string;
    tasks: string;
    summary: string;
    tokensUsed: number;
  };
  files?: BuilderFileDto[];
  snapshots?: BuilderSnapshotDto[];
  conversations?: BuilderConversationDto[];
  metrics: {
    totalFiles: number;
    linesOfCode: number;
    tokensUsed: number;
    costToDate: number;
    agentRuns: number;
    lastActivity: string;
  };
}
```

## 4.2 AGENT USE CASES

### DispatchAgentUseCase
```typescript
interface DispatchAgentInput {
  projectId: string;
  agentType: BuilderAgentType;
  input: Record<string, any>;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  triggeredBy?: string; // userId or agentRunId
  parentRunId?: string; // For agent chains
  options?: {
    maxTokens?: number;
    temperature?: number;
    timeout?: number; // milliseconds
    retryCount?: number;
  };
}

interface DispatchAgentOutput {
  success: boolean;
  runId: string;
  agentType: BuilderAgentType;
  status: BuilderAgentStatus;
  estimatedCompletion: string;
  queuePosition?: number;
}

@Injectable()
export class DispatchAgentUseCase {
  constructor(
    private readonly agentRunRepository: BuilderAgentRunRepository,
    private readonly agentRegistry: AgentRegistry,
    private readonly kafkaProducer: KafkaProducer,
    private readonly quotaService: QuotaService,
  ) {}

  async execute(input: DispatchAgentInput): Promise<DispatchAgentOutput> {
    // 1. Validate project access and agent availability
    await this.validateAgentDispatch(input);
    
    // 2. Check quotas
    await this.quotaService.checkAgentQuota(input.projectId, input.agentType);
    
    // 3. Create agent run record
    const agentRun = await this.agentRunRepository.create({
      projectId: input.projectId,
      agentType: input.agentType,
      runId: generateRunId(),
      input: input.input,
      status: BuilderAgentStatus.PENDING,
      triggeredBy: input.triggeredBy,
      parentRunId: input.parentRunId,
    });
    
    // 4. Send to Kafka queue
    await this.kafkaProducer.send({
      topic: `builder.agent.${input.agentType.toLowerCase()}`,
      key: agentRun.runId,
      value: {
        runId: agentRun.runId,
        projectId: input.projectId,
        agentType: input.agentType,
        input: input.input,
        options: input.options,
        priority: input.priority || 'MEDIUM',
      },
    });
    
    // 5. Estimate completion time
    const estimatedCompletion = await this.estimateCompletion(input.agentType, input.input);
    
    return {
      success: true,
      runId: agentRun.runId,
      agentType: input.agentType,
      status: BuilderAgentStatus.PENDING,
      estimatedCompletion,
    };
  }
}
```

### ProcessAgentOutputUseCase
```typescript
interface ProcessAgentOutputInput {
  runId: string;
  agentType: BuilderAgentType;
  output: Record<string, any>;
  tokensUsed: number;
  duration: number;
  status: BuilderAgentStatus;
  error?: string;
}

interface ProcessAgentOutputOutput {
  success: boolean;
  nextAgents?: BuilderAgentType[];
  snapshotCreated?: boolean;
  contextUpdated?: boolean;
  filesModified?: string[];
}

@Injectable()
export class ProcessAgentOutputUseCase {
  constructor(
    private readonly agentRunRepository: BuilderAgentRunRepository,
    private readonly contextRepository: BuilderContextRepository,
    private readonly fileRepository: BuilderFileRepository,
    private readonly snapshotRepository: BuilderSnapshotRepository,
    private readonly agentOrchestrator: AgentOrchestrator,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async execute(input: ProcessAgentOutputInput): Promise<ProcessAgentOutputOutput> {
    // 1. Update agent run record
    await this.agentRunRepository.update(input.runId, {
      output: input.output,
      tokensUsed: input.tokensUsed,
      duration: input.duration,
      status: input.status,
      error: input.error,
      finishedAt: new Date(),
    });
    
    if (input.status === BuilderAgentStatus.FAILED) {
      return { success: false };
    }
    
    const agentRun = await this.agentRunRepository.findByRunId(input.runId);
    const projectId = agentRun.projectId;
    
    // 2. Process output based on agent type
    const result = await this.processAgentSpecificOutput(
      input.agentType,
      input.output,
      projectId,
    );
    
    // 3. Update context with embeddings
    if (result.contextUpdated) {
      await this.updateContextEmbeddings(projectId);
    }
    
    // 4. Create snapshot if significant milestone
    let snapshotCreated = false;
    if (this.shouldCreateSnapshot(input.agentType, input.output)) {
      await this.createProjectSnapshot(projectId, input.agentType);
      snapshotCreated = true;
    }
    
    // 5. Determine next agents in pipeline
    const nextAgents = await this.determineNextAgents(
      input.agentType,
      input.output,
      projectId,
    );
    
    // 6. Schedule next agents
    for (const nextAgent of nextAgents) {
      await this.agentOrchestrator.dispatch({
        projectId,
        agentType: nextAgent,
        input: this.prepareNextAgentInput(nextAgent, input.output),
        parentRunId: input.runId,
      });
    }
    
    return {
      success: true,
      nextAgents,
      snapshotCreated,
      contextUpdated: result.contextUpdated,
      filesModified: result.filesModified,
    };
  }

  private async processAgentSpecificOutput(
    agentType: BuilderAgentType,
    output: Record<string, any>,
    projectId: string,
  ) {
    switch (agentType) {
      case BuilderAgentType.PLANNER:
        return this.processPlannerOutput(output, projectId);
      
      case BuilderAgentType.TASK:
        return this.processTaskOutput(output, projectId);
      
      case BuilderAgentType.CODE:
        return this.processCodeOutput(output, projectId);
      
      case BuilderAgentType.UX:
        return this.processUXOutput(output, projectId);
      
      // ... other agents
      
      default:
        return { contextUpdated: false, filesModified: [] };
    }
  }
}
```

## 4.3 FILE USE CASES

### CreateFileUseCase
```typescript
interface CreateFileInput {
  projectId: string;
  path: string;
  content: string;
  generatedBy: BuilderAgentType;
  metadata?: {
    language?: string;
    framework?: string;
    dependencies?: string[];
  };
}

interface CreateFileOutput {
  success: boolean;
  fileId: string;
  path: string;
  size: number;
  syntaxValid: boolean;
  warnings?: string[];
}
```

### UpdateFileContentUseCase
```typescript
interface UpdateFileContentInput {
  fileId: string;
  content: string;
  lastEditBy: BuilderAgentType;
  userId?: string; // If user-edited
  validateSyntax?: boolean;
  createSnapshot?: boolean;
}

interface UpdateFileContentOutput {
  success: boolean;
  size: number;
  syntaxValid: boolean;
  diff: {
    linesAdded: number;
    linesDeleted: number;
    linesModified: number;
  };
  snapshotId?: string;
}
```

## 4.4 SUGGESTION USE CASES

### GenerateCodeSuggestionUseCase
```typescript
interface GenerateCodeSuggestionInput {
  projectId: string;
  filePath: string;
  cursorPosition: {
    line: number;
    column: number;
  };
  context: {
    beforeCursor: string;
    afterCursor: string;
    selectedText?: string;
  };
  requestType: 'completion' | 'refactor' | 'explain' | 'fix';
  maxSuggestions?: number;
}

interface GenerateCodeSuggestionOutput {
  success: boolean;
  suggestions: Array<{
    id: string;
    text: string;
    type: 'completion' | 'replacement' | 'insertion';
    confidence: number; // 0-1
    explanation?: string;
    range?: {
      startLine: number;
      startColumn: number;
      endLine: number;
      endColumn: number;
    };
  }>;
  tokensUsed: number;
  responseTime: number;
}

@Injectable()
export class GenerateCodeSuggestionUseCase {
  constructor(
    private readonly contextRepository: BuilderContextRepository,
    private readonly fileRepository: BuilderFileRepository,
    private readonly suggestAgent: SuggestAgent,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async execute(input: GenerateCodeSuggestionInput): Promise<GenerateCodeSuggestionOutput> {
    const startTime = Date.now();
    
    // 1. Get project context
    const context = await this.contextRepository.findByProjectId(input.projectId);
    
    // 2. Get related files for context
    const relatedFiles = await this.getRelatedFiles(input.projectId, input.filePath);
    
    // 3. Get current file content
    const currentFile = await this.fileRepository.findByPath(input.projectId, input.filePath);
    
    // 4. Search for relevant context using embeddings
    const relevantContext = await this.embeddingService.searchSimilar({
      query: input.context.beforeCursor,
      projectId: input.projectId,
      maxResults: 5,
    });
    
    // 5. Prepare context for SuggestAgent
    const agentInput = {
      projectContext: context.summary,
      filePath: input.filePath,
      fileContent: currentFile?.content || '',
      cursorPosition: input.cursorPosition,
      context: input.context,
      requestType: input.requestType,
      relatedFiles: relatedFiles.slice(0, 3), // Limit context size
      relevantContext,
      maxSuggestions: input.maxSuggestions || 3,
    };
    
    // 6. Generate suggestions
    const result = await this.suggestAgent.generateSuggestions(agentInput);
    
    const responseTime = Date.now() - startTime;
    
    return {
      success: true,
      suggestions: result.suggestions,
      tokensUsed: result.tokensUsed,
      responseTime,
    };
  }
}
```

## 4.5 SNAPSHOT USE CASES

### CreateSnapshotUseCase
```typescript
interface CreateSnapshotInput {
  projectId: string;
  name: string;
  description?: string;
  createdBy: string; // userId or agentType
  includeContext?: boolean;
  includeConversations?: boolean;
}

interface CreateSnapshotOutput {
  success: boolean;
  snapshotId: string;
  version: string; // Auto-generated semver
  filesCount: number;
  linesOfCode: number;
  size: number; // bytes
}

@Injectable()
export class CreateSnapshotUseCase {
  constructor(
    private readonly snapshotRepository: BuilderSnapshotRepository,
    private readonly fileRepository: BuilderFileRepository,
    private readonly contextRepository: BuilderContextRepository,
    private readonly conversationRepository: BuilderConversationRepository,
    private readonly versionGenerator: VersionGenerator,
  ) {}

  async execute(input: CreateSnapshotInput): Promise<CreateSnapshotOutput> {
    // 1. Get all project files
    const files = await this.fileRepository.findByProjectId(input.projectId);
    
    // 2. Build file tree with contents
    const fileTree = this.buildFileTree(files);
    
    // 3. Get context if requested
    let context = null;
    if (input.includeContext) {
      context = await this.contextRepository.findByProjectId(input.projectId);
    }
    
    // 4. Get conversations if requested
    let conversations = null;
    if (input.includeConversations) {
      conversations = await this.conversationRepository.findByProjectId(input.projectId);
    }
    
    // 5. Calculate metrics
    const metrics = this.calculateMetrics(files);
    
    // 6. Generate version number
    const version = await this.versionGenerator.generateNext(input.projectId);
    
    // 7. Create snapshot
    const snapshot = await this.snapshotRepository.create({
      projectId: input.projectId,
      name: input.name,
      description: input.description,
      version,
      fileTree,
      context: context ? {
        requirements: context.requirements,
        design: context.design,
        tasks: context.tasks,
        summary: context.summary,
        architecture: context.architecture,
        dependencies: context.dependencies,
      } : null,
      conversations: conversations || null,
      filesCount: metrics.filesCount,
      linesOfCode: metrics.linesOfCode,
      createdBy: input.createdBy,
    });
    
    return {
      success: true,
      snapshotId: snapshot.id,
      version: snapshot.version,
      filesCount: snapshot.filesCount,
      linesOfCode: snapshot.linesOfCode,
      size: metrics.totalSize,
    };
  }
}
```

## 4.6 CONTEXT USE CASES

### UpdateContextUseCase
```typescript
interface UpdateContextInput {
  projectId: string;
  updates: {
    requirements?: string;
    design?: string;
    tasks?: string;
    summary?: string;
    architecture?: string;
    dependencies?: Record<string, string[]>;
  };
  lastUpdateBy: string;
  generateEmbeddings?: boolean;
}

interface UpdateContextOutput {
  success: boolean;
  tokensUsed: number;
  embeddingsGenerated?: boolean;
  contextSize: number; // in characters
}

@Injectable()
export class UpdateContextUseCase {
  constructor(
    private readonly contextRepository: BuilderContextRepository,
    private readonly embeddingService: EmbeddingService,
    private readonly tokenCounter: TokenCounter,
  ) {}

  async execute(input: UpdateContextInput): Promise<UpdateContextOutput> {
    // 1. Get current context
    const context = await this.contextRepository.findByProjectId(input.projectId);
    
    // 2. Apply updates
    const updatedContext = {
      ...context,
      ...input.updates,
      lastUpdateBy: input.lastUpdateBy,
      updatedAt: new Date(),
    };
    
    // 3. Count tokens for cost tracking
    const contextText = this.buildContextText(updatedContext);
    const tokensUsed = this.tokenCounter.count(contextText);
    
    // 4. Update in database
    await this.contextRepository.update(input.projectId, {
      ...input.updates,
      lastUpdateBy: input.lastUpdateBy,
      tokensUsed,
    });
    
    // 5. Generate embeddings if requested
    let embeddingsGenerated = false;
    if (input.generateEmbeddings) {
      await this.embeddingService.generateAndStore({
        projectId: input.projectId,
        text: contextText,
        type: 'context',
      });
      embeddingsGenerated = true;
    }
    
    return {
      success: true,
      tokensUsed,
      embeddingsGenerated,
      contextSize: contextText.length,
    };
  }
}
```
