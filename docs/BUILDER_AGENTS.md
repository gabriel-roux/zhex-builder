# BUILDER PLATFORM - SISTEMA DE AGENTES ESPECIALIZADOS

## 6.1 BASE AGENT ARCHITECTURE

### BaseAgent (Abstract Class)
```typescript
export abstract class BaseAgent {
  protected abstract agentType: BuilderAgentType;
  protected abstract systemPrompt: string;
  
  constructor(
    protected readonly anthropicAdapter: AnthropicAdapter,
    protected readonly mcpClient: MCPClient,
    protected readonly contextRepository: BuilderContextRepository,
    protected readonly fileRepository: BuilderFileRepository,
    protected readonly logService: BuilderLogService,
  ) {}
  
  abstract execute(input: AgentInput): Promise<AgentOutput>;
  
  protected async getProjectContext(projectId: string): Promise<BuilderContext> {
    return this.contextRepository.findByProjectId(projectId);
  }
  
  protected async log(projectId: string, message: string, level: BuilderLogLevel = BuilderLogLevel.INFO): Promise<void> {
    await this.logService.log({
      projectId,
      level,
      message,
      source: this.agentType,
    });
  }
  
  protected async generateWithContext(
    prompt: string,
    projectId: string,
    options: {
      maxTokens?: number;
      temperature?: number;
      includeFiles?: string[];
    } = {}
  ): Promise<{
    content: string;
    tokensUsed: number;
  }> {
    // 1. Get project context
    const context = await this.getProjectContext(projectId);
    
    // 2. Include relevant files if specified
    let fileContext = '';
    if (options.includeFiles) {
      const files = await Promise.all(
        options.includeFiles.map(path => 
          this.fileRepository.findByPath(projectId, path)
        )
      );
      fileContext = files
        .filter(Boolean)
        .map(file => `\n\n--- ${file.path} ---\n${file.content}`)
        .join('');
    }
    
    // 3. Build full prompt
    const fullPrompt = this.buildPrompt({
      systemPrompt: this.systemPrompt,
      context: context.summary || '',
      requirements: context.requirements || '',
      design: context.design || '',
      tasks: context.tasks || '',
      fileContext,
      userPrompt: prompt,
    });
    
    // 4. Generate response
    return this.anthropicAdapter.sendMessage({
      prompt: fullPrompt,
      systemPrompt: this.systemPrompt,
      maxTokens: options.maxTokens || 4000,
      temperature: options.temperature || 0.7,
    });
  }
  
  protected buildPrompt(parts: {
    systemPrompt: string;
    context: string;
    requirements: string;
    design: string;
    tasks: string;
    fileContext: string;
    userPrompt: string;
  }): string {
    return `
${parts.systemPrompt}

# PROJECT CONTEXT
${parts.context}

# REQUIREMENTS
${parts.requirements}

# DESIGN
${parts.design}

# TASKS
${parts.tasks}

# RELEVANT FILES
${parts.fileContext}

# CURRENT REQUEST
${parts.userPrompt}
    `.trim();
  }
}
```

## 6.2 PLANNER AGENT

```typescript
@Injectable()
export class PlannerAgent extends BaseAgent {
  protected agentType = BuilderAgentType.PLANNER;
  protected systemPrompt = `
You are a Senior Software Architect specialized in planning and requirements gathering.
Your job is to analyze user prompts and create comprehensive project documentation.

You MUST create exactly 3 files:
1. requirements.md - Detailed functional and technical requirements
2. design.md - System architecture and technical design
3. tasks.md - Breakdown of implementation tasks

Focus on:
- Clean Architecture patterns
- Modern tech stack best practices
- Security and scalability considerations
- Clear acceptance criteria
- Realistic time estimates
- Integration with Zhex payment platform when relevant

Always consider:
- User experience and accessibility
- Performance requirements
- Security implications
- Deployment strategy
- Testing strategy
`;

  async execute(input: PlannerAgentInput): Promise<PlannerAgentOutput> {
    await this.log(input.projectId, 'PlannerAgent: Starting project analysis');
    
    // 1. Analyze project prompt
    const analysisPrompt = `
Analyze this project request and create comprehensive planning documents:

PROMPT: ${input.prompt}
STACK: ${input.stackType}
FRAMEWORK: ${input.framework}
LANGUAGE: ${input.language}
INTEGRATIONS: ${JSON.stringify(input.integrations || {})}

Create three detailed markdown files:
1. requirements.md - Functional and technical requirements
2. design.md - Architecture and technical design  
3. tasks.md - Implementation breakdown with estimates

Be thorough and specific. Consider all aspects of a production-ready application.
`;

    const response = await this.generateWithContext(analysisPrompt, input.projectId, {
      maxTokens: 8000,
      temperature: 0.3,
    });

    // 2. Parse response to extract the three files
    const { requirements, design, tasks } = this.parseResponse(response.content);

    // 3. Update context
    await this.contextRepository.update(input.projectId, {
      requirements,
      design,
      tasks,
      summary: this.generateSummary(requirements, design, tasks),
      lastUpdateBy: this.agentType,
    });

    // 4. Estimate project metrics
    const estimates = this.estimateProject({ requirements, design, tasks });

    await this.log(input.projectId, `PlannerAgent: Completed analysis. Estimated ${estimates.files} files, ${estimates.features} features`);

    return {
      success: true,
      requirements,
      design,
      tasks,
      estimates,
      tokensUsed: response.tokensUsed,
    };
  }

  private parseResponse(content: string): {
    requirements: string;
    design: string;
    tasks: string;
  } {
    // Extract content between markdown file markers
    const requirementsMatch = content.match(/# requirements\.md\n(.*?)(?=\n# |$)/s);
    const designMatch = content.match(/# design\.md\n(.*?)(?=\n# |$)/s);
    const tasksMatch = content.match(/# tasks\.md\n(.*?)(?=\n# |$)/s);

    return {
      requirements: requirementsMatch?.[1]?.trim() || '',
      design: designMatch?.[1]?.trim() || '',
      tasks: tasksMatch?.[1]?.trim() || '',
    };
  }

  private estimateProject(docs: {
    requirements: string;
    design: string;
    tasks: string;
  }): ProjectEstimates {
    // Basic estimation based on content analysis
    const taskLines = docs.tasks.split('\n').filter(line => line.includes('- [ ]'));
    const features = docs.requirements.split('\n').filter(line => line.includes('##')).length;
    
    return {
      files: taskLines.length * 2, // Rough estimate
      features,
      components: Math.ceil(features * 1.5),
      estimatedHours: taskLines.length * 2,
      complexity: features > 10 ? 'HIGH' : features > 5 ? 'MEDIUM' : 'LOW',
    };
  }
}
```

## 6.3 TASK AGENT

```typescript
@Injectable()
export class TaskAgent extends BaseAgent {
  protected agentType = BuilderAgentType.TASK;
  protected systemPrompt = `
You are a Technical Lead specialized in breaking down projects into actionable tasks.
Your job is to take requirements and design documents and create detailed implementation tasks.

Focus on:
- Atomic, implementable tasks
- Clear dependencies between tasks
- Proper prioritization
- Time estimates
- Acceptance criteria for each task
- Technical specifications

Output format should be structured markdown with clear task hierarchy.
`;

  async execute(input: TaskAgentInput): Promise<TaskAgentOutput> {
    await this.log(input.projectId, 'TaskAgent: Breaking down project into tasks');
    
    const context = await this.getProjectContext(input.projectId);
    
    const taskBreakdownPrompt = `
Based on the requirements and design, create a detailed task breakdown:

REQUIREMENTS:
${context.requirements}

DESIGN:
${context.design}

Create a comprehensive tasks.md with:
1. Task hierarchy (Epics > Stories > Tasks)
2. Clear dependencies
3. Time estimates (in hours)
4. Priority levels
5. Acceptance criteria
6. Technical notes

Focus on implementation order and dependencies.
`;

    const response = await this.generateWithContext(taskBreakdownPrompt, input.projectId, {
      maxTokens: 6000,
      temperature: 0.2,
    });

    // Parse tasks and create structured format
    const tasks = this.parseTasksFromResponse(response.content);
    
    // Update context with refined tasks
    await this.contextRepository.update(input.projectId, {
      tasks: response.content,
      lastUpdateBy: this.agentType,
    });

    await this.log(input.projectId, `TaskAgent: Created ${tasks.length} implementable tasks`);

    return {
      success: true,
      tasks: response.content,
      structuredTasks: tasks,
      tokensUsed: response.tokensUsed,
    };
  }

  private parseTasksFromResponse(content: string): StructuredTask[] {
    const tasks: StructuredTask[] = [];
    const lines = content.split('\n');
    
    let currentEpic = '';
    let currentStory = '';
    
    for (const line of lines) {
      if (line.startsWith('# ')) {
        currentEpic = line.substring(2).trim();
      } else if (line.startsWith('## ')) {
        currentStory = line.substring(3).trim();
      } else if (line.match(/^- \[ \]/)) {
        const taskMatch = line.match(/^- \[ \] (.+?)(?:\s*\((\d+)h\))?(?:\s*\[(.+?)\])?$/);
        if (taskMatch) {
          tasks.push({
            id: `task_${tasks.length + 1}`,
            title: taskMatch[1],
            epic: currentEpic,
            story: currentStory,
            estimateHours: parseInt(taskMatch[2] || '2'),
            priority: this.parsePriority(taskMatch[3] || 'medium'),
            status: 'pending',
            dependencies: [],
          });
        }
      }
    }
    
    return tasks;
  }
}
```

## 6.4 CODE AGENT

```typescript
@Injectable()
export class CodeAgent extends BaseAgent {
  protected agentType = BuilderAgentType.CODE;
  protected systemPrompt = `
You are a Senior Full-Stack Developer specialized in code generation.
Your job is to implement features based on requirements, design, and tasks.

You MUST follow these patterns:
- Clean Architecture (domain/application/infra)
- TypeScript strict mode
- Proper error handling
- Security best practices
- Performance optimization
- Comprehensive testing

Tech Stack:
- Backend: NestJS + Prisma + PostgreSQL
- Frontend: Next.js 15 + App Router + TypeScript
- UI: Modern React patterns with accessibility

Always:
- Generate complete, runnable code
- Include proper imports and exports
- Add JSDoc comments
- Follow naming conventions
- Include error handling
`;

  async execute(input: CodeAgentInput): Promise<CodeAgentOutput> {
    await this.log(input.projectId, `CodeAgent: Implementing ${input.taskId || 'next features'}`);
    
    const context = await this.getProjectContext(input.projectId);
    const existingFiles = await this.fileRepository.findByProjectId(input.projectId);
    
    // 1. Analyze what needs to be implemented
    const analysisPrompt = `
Based on the project context and current task, implement the required code:

TASK: ${input.task || 'Implement next features from task list'}
CONTEXT: ${context.summary}
REQUIREMENTS: ${context.requirements}
DESIGN: ${context.design}

EXISTING FILES:
${existingFiles.map(f => `${f.path}: ${f.content.substring(0, 200)}...`).join('\n')}

Generate complete implementation including:
1. New files needed
2. Updates to existing files
3. Database schema updates
4. API endpoints
5. Frontend components
6. Tests

Return response in this JSON format:
{
  "files": [
    {
      "path": "src/path/to/file.ts",
      "content": "// Complete file content",
      "action": "create|update",
      "description": "What this file does"
    }
  ],
  "summary": "What was implemented",
  "nextSteps": ["What should be done next"]
}
`;

    const response = await this.generateWithContext(analysisPrompt, input.projectId, {
      maxTokens: 12000,
      temperature: 0.1,
      includeFiles: input.relatedFiles,
    });

    // 2. Parse response and create/update files
    const implementation = this.parseCodeResponse(response.content);
    const createdFiles: string[] = [];
    const updatedFiles: string[] = [];

    for (const file of implementation.files) {
      if (file.action === 'create') {
        await this.fileRepository.create({
          projectId: input.projectId,
          path: file.path,
          name: this.extractFileName(file.path),
          extension: this.extractExtension(file.path),
          content: file.content,
          generatedBy: this.agentType,
          status: BuilderFileStatus.DRAFT,
        });
        createdFiles.push(file.path);
      } else if (file.action === 'update') {
        const existing = await this.fileRepository.findByPath(input.projectId, file.path);
        if (existing) {
          await this.fileRepository.update(existing.id, {
            content: file.content,
            lastEditBy: this.agentType,
          });
          updatedFiles.push(file.path);
        }
      }
    }

    await this.log(input.projectId, 
      `CodeAgent: Created ${createdFiles.length} files, updated ${updatedFiles.length} files`
    );

    return {
      success: true,
      filesCreated: createdFiles,
      filesUpdated: updatedFiles,
      implementation: implementation.summary,
      nextSteps: implementation.nextSteps,
      tokensUsed: response.tokensUsed,
    };
  }

  private parseCodeResponse(content: string): {
    files: Array<{
      path: string;
      content: string;
      action: 'create' | 'update';
      description: string;
    }>;
    summary: string;
    nextSteps: string[];
  } {
    try {
      // Try to parse as JSON
      const jsonMatch = content.match(/```json\n(.*?)\n```/s);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[1]);
      }
      
      // Fallback to text parsing
      return this.parseCodeFromText(content);
    } catch (error) {
      // Emergency fallback
      return {
        files: [],
        summary: 'Failed to parse code response',
        nextSteps: ['Review and fix parsing error'],
      };
    }
  }
}
```

## 6.5 UX AGENT

```typescript
@Injectable()
export class UXAgent extends BaseAgent {
  protected agentType = BuilderAgentType.UX;
  protected systemPrompt = `
You are a Senior UX/UI Designer specialized in modern web applications.
Your job is to create beautiful, accessible, and user-friendly interfaces.

Focus on:
- Modern design systems (Tailwind CSS)
- Accessibility (WCAG 2.1 AA)
- Mobile-first responsive design
- User experience patterns
- Design tokens and consistency
- Performance optimization

Always consider:
- User personas and journeys
- Information architecture
- Visual hierarchy
- Color theory and contrast
- Typography and spacing
- Interaction design
`;

  async execute(input: UXAgentInput): Promise<UXAgentOutput> {
    await this.log(input.projectId, 'UXAgent: Creating UI/UX design');
    
    const context = await this.getProjectContext(input.projectId);
    
    const designPrompt = `
Create comprehensive UI/UX design for this project:

REQUIREMENTS: ${context.requirements}
TARGET FEATURES: ${input.features?.join(', ') || 'All features from requirements'}

Generate:
1. Design system (colors, typography, spacing)
2. Component library structure
3. Page layouts and wireframes
4. User flow diagrams
5. Responsive design considerations
6. Accessibility guidelines

Provide Tailwind CSS classes and React component structures.
`;

    const response = await this.generateWithContext(designPrompt, input.projectId, {
      maxTokens: 8000,
      temperature: 0.4,
    });

    // Generate design tokens and components
    const designSystem = this.extractDesignSystem(response.content);
    const components = this.extractComponents(response.content);

    // Create design files
    const designFiles = await this.createDesignFiles(input.projectId, designSystem, components);

    await this.log(input.projectId, `UXAgent: Created design system with ${components.length} components`);

    return {
      success: true,
      designSystem,
      components,
      filesCreated: designFiles,
      tokensUsed: response.tokensUsed,
    };
  }

  private async createDesignFiles(
    projectId: string,
    designSystem: DesignSystem,
    components: ComponentSpec[]
  ): Promise<string[]> {
    const files: string[] = [];

    // Create design tokens file
    const tokensContent = this.generateDesignTokensFile(designSystem);
    await this.fileRepository.create({
      projectId,
      path: 'src/styles/design-tokens.ts',
      name: 'design-tokens.ts',
      extension: '.ts',
      content: tokensContent,
      generatedBy: this.agentType,
    });
    files.push('src/styles/design-tokens.ts');

    // Create base components
    for (const component of components) {
      const componentContent = this.generateComponentFile(component);
      const path = `src/components/${component.name}.tsx`;
      
      await this.fileRepository.create({
        projectId,
        path,
        name: `${component.name}.tsx`,
        extension: '.tsx',
        content: componentContent,
        generatedBy: this.agentType,
      });
      files.push(path);
    }

    return files;
  }
}
```

## 6.6 SUGGEST AGENT (Real-time)

```typescript
@Injectable()
export class SuggestAgent extends BaseAgent {
  protected agentType = BuilderAgentType.SUGGEST;
  protected systemPrompt = `
You are an AI Coding Assistant specialized in real-time code suggestions.
Your job is to provide instant, contextual code completions and suggestions.

Focus on:
- Fast, relevant completions
- Context-aware suggestions
- Code quality improvements
- Best practice recommendations
- Error detection and fixes

Always provide:
- Multiple suggestion options
- Confidence scores
- Brief explanations
- Performance considerations
`;

  constructor(
    anthropicAdapter: AnthropicAdapter,
    mcpClient: MCPClient,
    contextRepository: BuilderContextRepository,
    fileRepository: BuilderFileRepository,
    logService: BuilderLogService,
    private readonly embeddingService: EmbeddingService,
    private readonly redisService: RedisService,
  ) {
    super(anthropicAdapter, mcpClient, contextRepository, fileRepository, logService);
  }

  async generateSuggestions(input: SuggestionInput): Promise<SuggestionOutput> {
    // This method is optimized for speed
    const startTime = Date.now();
    
    // 1. Check cache first
    const cacheKey = this.buildCacheKey(input);
    const cached = await this.redisService.get<SuggestionOutput>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }

    // 2. Get minimal context for speed
    const context = await this.getMinimalContext(input.projectId, input.filePath);
    
    // 3. Build fast prompt
    const prompt = this.buildSuggestionPrompt(input, context);
    
    // 4. Generate with lower token count for speed
    const response = await this.anthropicAdapter.sendMessage({
      prompt,
      systemPrompt: this.systemPrompt,
      maxTokens: 1000, // Keep low for speed
      temperature: 0.3,
    });

    // 5. Parse suggestions
    const suggestions = this.parseSuggestions(response.content);

    const result: SuggestionOutput = {
      suggestions,
      tokensUsed: response.tokensUsed,
      responseTime: Date.now() - startTime,
      fromCache: false,
    };

    // 6. Cache for 5 minutes
    await this.redisService.set(cacheKey, result, 300);

    return result;
  }

  private buildCacheKey(input: SuggestionInput): string {
    const contextHash = this.hashString(
      input.context.beforeCursor + input.context.afterCursor
    );
    return `suggestion:${input.projectId}:${input.filePath}:${contextHash}`;
  }

  private async getMinimalContext(projectId: string, filePath: string): Promise<{
    imports: string[];
    types: string[];
    variables: string[];
  }> {
    // Get only essential context for speed
    const file = await this.fileRepository.findByPath(projectId, filePath);
    if (!file) return { imports: [], types: [], variables: [] };

    return this.parseFileContext(file.content);
  }

  async execute(input: any): Promise<any> {
    // This agent primarily works through generateSuggestions
    // This method is for pipeline compatibility
    return {
      success: true,
      message: 'SuggestAgent operates in real-time mode',
    };
  }
}
```

## 6.7 AGENT REGISTRY & FACTORY

```typescript
@Injectable()
export class AgentRegistry {
  private agents: Map<BuilderAgentType, BaseAgent> = new Map();

  constructor(
    private readonly plannerAgent: PlannerAgent,
    private readonly taskAgent: TaskAgent,
    private readonly codeAgent: CodeAgent,
    private readonly uxAgent: UXAgent,
    private readonly infraAgent: InfraAgent,
    private readonly suggestAgent: SuggestAgent,
    private readonly testAgent: TestAgent,
    private readonly docAgent: DocAgent,
    private readonly reviewAgent: ReviewAgent,
    private readonly memoryAgent: MemoryAgent,
  ) {
    this.registerAgents();
  }

  private registerAgents(): void {
    this.agents.set(BuilderAgentType.PLANNER, this.plannerAgent);
    this.agents.set(BuilderAgentType.TASK, this.taskAgent);
    this.agents.set(BuilderAgentType.CODE, this.codeAgent);
    this.agents.set(BuilderAgentType.UX, this.uxAgent);
    this.agents.set(BuilderAgentType.INFRA, this.infraAgent);
    this.agents.set(BuilderAgentType.SUGGEST, this.suggestAgent);
    this.agents.set(BuilderAgentType.TEST, this.testAgent);
    this.agents.set(BuilderAgentType.DOC, this.docAgent);
    this.agents.set(BuilderAgentType.REVIEW, this.reviewAgent);
    this.agents.set(BuilderAgentType.MEMORY, this.memoryAgent);
  }

  getAgent(agentType: BuilderAgentType): BaseAgent {
    const agent = this.agents.get(agentType);
    if (!agent) {
      throw new Error(`Agent ${agentType} not found`);
    }
    return agent;
  }

  async executeAgent(
    agentType: BuilderAgentType,
    input: AgentInput
  ): Promise<AgentOutput> {
    const agent = this.getAgent(agentType);
    return agent.execute(input);
  }

  getAvailableAgents(): BuilderAgentType[] {
    return Array.from(this.agents.keys());
  }

  getAgentCapabilities(agentType: BuilderAgentType): AgentCapabilities {
    const capabilities: Record<BuilderAgentType, AgentCapabilities> = {
      [BuilderAgentType.PLANNER]: {
        description: 'Analyzes requirements and creates project documentation',
        inputs: ['prompt', 'stackType', 'framework'],
        outputs: ['requirements.md', 'design.md', 'tasks.md'],
        estimatedTime: '2-5 minutes',
        dependencies: [],
      },
      [BuilderAgentType.TASK]: {
        description: 'Breaks down features into implementable tasks',
        inputs: ['requirements', 'design'],
        outputs: ['structured tasks', 'dependencies', 'estimates'],
        estimatedTime: '1-3 minutes',
        dependencies: [BuilderAgentType.PLANNER],
      },
      [BuilderAgentType.CODE]: {
        description: 'Implements features and writes code',
        inputs: ['tasks', 'context', 'existing files'],
        outputs: ['source files', 'tests', 'documentation'],
        estimatedTime: '5-20 minutes',
        dependencies: [BuilderAgentType.TASK],
      },
      [BuilderAgentType.UX]: {
        description: 'Creates UI/UX design and components',
        inputs: ['requirements', 'features'],
        outputs: ['design system', 'components', 'layouts'],
        estimatedTime: '3-10 minutes',
        dependencies: [BuilderAgentType.PLANNER],
      },
      [BuilderAgentType.SUGGEST]: {
        description: 'Provides real-time code suggestions',
        inputs: ['cursor position', 'context', 'file content'],
        outputs: ['suggestions', 'completions', 'fixes'],
        estimatedTime: '< 2 seconds',
        dependencies: [],
      },
      // ... other agents
    };

    return capabilities[agentType] || {
      description: 'Unknown agent',
      inputs: [],
      outputs: [],
      estimatedTime: 'Unknown',
      dependencies: [],
    };
  }
}
```
