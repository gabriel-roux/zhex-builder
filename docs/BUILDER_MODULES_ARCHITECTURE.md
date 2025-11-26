# BUILDER PLATFORM - MÓDULOS NESTJS

## 3.1 ESTRUTURA DE DIRETÓRIOS

```
src/
├── domain/
│   ├── entities/
│   │   ├── builder-project.entity.ts
│   │   ├── builder-context.entity.ts
│   │   ├── builder-snapshot.entity.ts
│   │   ├── builder-conversation.entity.ts
│   │   ├── builder-file.entity.ts
│   │   ├── builder-agent-run.entity.ts
│   │   └── builder-log.entity.ts
│   ├── dtos/
│   │   ├── create-project.dto.ts
│   │   ├── update-context.dto.ts
│   │   ├── agent-input.dto.ts
│   │   ├── file-operation.dto.ts
│   │   └── suggestion-request.dto.ts
│   └── value-objects/
│       ├── project-config.vo.ts
│       ├── agent-state.vo.ts
│       └── embedding-vector.vo.ts
├── application/
│   ├── use-cases/
│   │   ├── project/
│   │   │   ├── create-builder-project.use-case.ts
│   │   │   ├── get-project-details.use-case.ts
│   │   │   ├── update-project-status.use-case.ts
│   │   │   └── archive-project.use-case.ts
│   │   ├── agent/
│   │   │   ├── dispatch-agent.use-case.ts
│   │   │   ├── get-agent-status.use-case.ts
│   │   │   ├── cancel-agent-run.use-case.ts
│   │   │   └── process-agent-output.use-case.ts
│   │   ├── file/
│   │   │   ├── create-file.use-case.ts
│   │   │   ├── update-file-content.use-case.ts
│   │   │   ├── get-file-tree.use-case.ts
│   │   │   └── validate-file-syntax.use-case.ts
│   │   ├── suggestion/
│   │   │   ├── generate-code-suggestion.use-case.ts
│   │   │   ├── auto-complete.use-case.ts
│   │   │   └── refactor-suggestion.use-case.ts
│   │   ├── snapshot/
│   │   │   ├── create-snapshot.use-case.ts
│   │   │   ├── restore-snapshot.use-case.ts
│   │   │   └── compare-snapshots.use-case.ts
│   │   └── context/
│   │       ├── update-context.use-case.ts
│   │       ├── generate-embeddings.use-case.ts
│   │       └── search-context.use-case.ts
│   └── repositories/
│       ├── builder-project.repository.ts
│       ├── builder-context.repository.ts
│       ├── builder-snapshot.repository.ts
│       ├── builder-conversation.repository.ts
│       ├── builder-file.repository.ts
│       ├── builder-agent-run.repository.ts
│       └── builder-log.repository.ts
├── infra/
│   ├── modules/
│   │   ├── builder-project.module.ts
│   │   ├── builder-agent.module.ts
│   │   ├── builder-file.module.ts
│   │   ├── builder-suggestion.module.ts
│   │   └── builder-orchestration.module.ts
│   ├── controllers/
│   │   ├── builder-project.controller.ts
│   │   ├── builder-agent.controller.ts
│   │   ├── builder-file.controller.ts
│   │   └── builder-suggestion.controller.ts
│   ├── agents/
│   │   ├── base/
│   │   │   ├── base-agent.ts
│   │   │   ├── agent-registry.ts
│   │   │   └── agent-orchestrator.ts
│   │   ├── implementations/
│   │   │   ├── planner-agent.ts
│   │   │   ├── task-agent.ts
│   │   │   ├── code-agent.ts
│   │   │   ├── ux-agent.ts
│   │   │   ├── infra-agent.ts
│   │   │   ├── suggest-agent.ts
│   │   │   ├── test-agent.ts
│   │   │   ├── doc-agent.ts
│   │   │   ├── review-agent.ts
│   │   │   └── memory-agent.ts
│   │   └── strategies/
│   │       ├── prompt-strategy.ts
│   │       ├── context-strategy.ts
│   │       └── output-validation.ts
│   ├── adapters/
│   │   ├── llm/
│   │   │   ├── anthropic-adapter.ts
│   │   │   ├── mcp-client.ts
│   │   │   └── prompt-builder.ts
│   │   ├── messaging/
│   │   │   ├── kafka-producer.ts
│   │   │   ├── kafka-consumer.ts
│   │   │   └── redis-pubsub.ts
│   │   ├── embeddings/
│   │   │   ├── redis-vector-store.ts
│   │   │   ├── embedding-generator.ts
│   │   │   └── similarity-search.ts
│   │   └── docker/
│   │       ├── code-executor.ts
│   │       ├── container-manager.ts
│   │       └── security-sandbox.ts
│   ├── database/
│   │   ├── repositories/
│   │   │   ├── prisma-builder-project.repository.ts
│   │   │   ├── prisma-builder-context.repository.ts
│   │   │   ├── prisma-builder-snapshot.repository.ts
│   │   │   ├── prisma-builder-conversation.repository.ts
│   │   │   ├── prisma-builder-file.repository.ts
│   │   │   ├── prisma-builder-agent-run.repository.ts
│   │   │   └── prisma-builder-log.repository.ts
│   │   └── migrations/
│   │       └── builder-initial.sql
│   ├── websockets/
│   │   ├── builder-suggestion.gateway.ts
│   │   ├── builder-progress.gateway.ts
│   │   └── real-time-events.ts
│   └── config/
│       ├── builder.config.ts
│       ├── agent.config.ts
│       └── pricing.config.ts
└── shared/
    ├── utils/
    │   ├── token-counter.ts
    │   ├── code-parser.ts
    │   ├── file-tree-builder.ts
    │   └── security-validator.ts
    └── constants/
        ├── agent-types.ts
        ├── file-extensions.ts
        └── pricing-tiers.ts
```

## 3.2 MÓDULOS PRINCIPAIS

### BuilderProjectModule
```typescript
@Module({
  imports: [
    PrismaModule,
    RedisModule,
    KafkaModule,
    BuilderAgentModule,
  ],
  controllers: [BuilderProjectController],
  providers: [
    CreateBuilderProjectUseCase,
    GetProjectDetailsUseCase,
    UpdateProjectStatusUseCase,
    ArchiveProjectUseCase,
    PrismaBuilderProjectRepository,
    {
      provide: 'BuilderProjectRepository',
      useClass: PrismaBuilderProjectRepository,
    },
  ],
  exports: ['BuilderProjectRepository'],
})
export class BuilderProjectModule {}
```

### BuilderAgentModule
```typescript
@Module({
  imports: [
    KafkaModule,
    RedisModule,
    LLMModule,
    DockerModule,
  ],
  controllers: [BuilderAgentController],
  providers: [
    // Base Infrastructure
    AgentOrchestrator,
    AgentRegistry,
    
    // Agent Implementations
    PlannerAgent,
    TaskAgent,
    CodeAgent,
    UXAgent,
    InfraAgent,
    SuggestAgent,
    TestAgent,
    DocAgent,
    ReviewAgent,
    MemoryAgent,
    
    // Use Cases
    DispatchAgentUseCase,
    GetAgentStatusUseCase,
    CancelAgentRunUseCase,
    ProcessAgentOutputUseCase,
    
    // Strategies
    PromptStrategy,
    ContextStrategy,
    OutputValidationStrategy,
  ],
  exports: [AgentOrchestrator, AgentRegistry],
})
export class BuilderAgentModule {}
```

### BuilderFileModule
```typescript
@Module({
  imports: [
    PrismaModule,
    RedisModule,
    DockerModule, // For syntax validation
  ],
  controllers: [BuilderFileController],
  providers: [
    CreateFileUseCase,
    UpdateFileContentUseCase,
    GetFileTreeUseCase,
    ValidateFileSyntaxUseCase,
    PrismaBuilderFileRepository,
    {
      provide: 'BuilderFileRepository',
      useClass: PrismaBuilderFileRepository,
    },
    CodeParser,
    FileTreeBuilder,
    SecurityValidator,
  ],
  exports: ['BuilderFileRepository'],
})
export class BuilderFileModule {}
```

### BuilderSuggestionModule
```typescript
@Module({
  imports: [
    RedisModule,
    LLMModule,
    BuilderFileModule,
    BuilderContextModule,
  ],
  controllers: [BuilderSuggestionController],
  providers: [
    GenerateCodeSuggestionUseCase,
    AutoCompleteUseCase,
    RefactorSuggestionUseCase,
    SuggestAgent,
    EmbeddingGenerator,
    SimilaritySearch,
  ],
  exports: [SuggestAgent],
})
export class BuilderSuggestionModule {}
```

### BuilderOrchestrationModule (Core Coordination)
```typescript
@Module({
  imports: [
    BuilderProjectModule,
    BuilderAgentModule,
    BuilderFileModule,
    BuilderContextModule,
    KafkaModule,
    RedisModule,
  ],
  providers: [
    ProjectOrchestrator,
    PipelineController,
    ContextManager,
    SnapshotManager,
    EventDispatcher,
  ],
  exports: [
    ProjectOrchestrator,
    PipelineController,
  ],
})
export class BuilderOrchestrationModule {}
```

## 3.3 CONFIGURAÇÃO PRINCIPAL

### app.module.ts
```typescript
@Module({
  imports: [
    ConfigModule.forRoot(),
    PrismaModule,
    RedisModule,
    KafkaModule,
    LLMModule,
    DockerModule,
    
    // Core Modules
    AuthModule,
    UserModule,
    CompanyModule,
    
    // Builder Modules
    BuilderProjectModule,
    BuilderAgentModule,
    BuilderFileModule,
    BuilderSuggestionModule,
    BuilderOrchestrationModule,
    
    // WebSocket for real-time
    BuilderWebSocketModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    GlobalExceptionFilter,
    RateLimitGuard,
    TokenUsageInterceptor,
  ],
})
export class AppModule {}
```

## 3.4 INTERCEPTORS E GUARDS

### TokenUsageInterceptor
```typescript
@Injectable()
export class TokenUsageInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const startTime = Date.now();
    
    return next.handle().pipe(
      tap((response) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        
        // Log usage metrics
        this.logTokenUsage(context, response, duration);
      }),
    );
  }
  
  private logTokenUsage(context: ExecutionContext, response: any, duration: number) {
    // Implementation for tracking token usage, costs, etc.
  }
}
```

### BuilderRateLimitGuard
```typescript
@Injectable()
export class BuilderRateLimitGuard implements CanActivate {
  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}
  
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.id;
    const companyId = request.user?.companyId;
    
    // Check rate limits based on user tier
    const tierLimits = await this.getTierLimits(companyId);
    const currentUsage = await this.getCurrentUsage(userId);
    
    return currentUsage < tierLimits.requestsPerHour;
  }
}
```

## 3.5 WEBSOCKET GATEWAYS

### BuilderSuggestionGateway
```typescript
@WebSocketGateway({
  namespace: '/builder-suggestions',
  cors: { origin: '*' },
})
export class BuilderSuggestionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;
  
  constructor(
    private readonly generateCodeSuggestionUseCase: GenerateCodeSuggestionUseCase,
    private readonly autoCompleteUseCase: AutoCompleteUseCase,
  ) {}
  
  @SubscribeMessage('request-suggestion')
  async handleSuggestionRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SuggestionRequestDto,
  ) {
    try {
      const suggestion = await this.generateCodeSuggestionUseCase.execute(data);
      client.emit('suggestion-response', suggestion);
    } catch (error) {
      client.emit('suggestion-error', { error: error.message });
    }
  }
  
  @SubscribeMessage('auto-complete')
  async handleAutoComplete(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AutoCompleteRequestDto,
  ) {
    const completions = await this.autoCompleteUseCase.execute(data);
    client.emit('auto-complete-response', completions);
  }
}
```
