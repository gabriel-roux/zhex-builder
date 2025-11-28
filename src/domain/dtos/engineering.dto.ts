/* eslint-disable prettier/prettier */

export interface EngineerPlanRequestDto {
  projectId: string;
  builderRunId?: string; // Opcional: ID do AgentRun do CODE que iniciou o build
}

export interface EngineerPlanResponseDto {
  success: boolean;
  engineeringPlan?: {
    projectStructure: {
      frontend: {
        root: string;
        app: string;
        components: string;
        ui: string;
        hooks: string;
        providers: string;
        lib: string;
      };
      backend: {
        root: string;
        modules: string;
        infra: string;
        db: string;
        main: string;
      };
      shared: {
        docs: string;
        infra: string;
        docker: string;
      };
      importAliases: {
        frontend: Record<string, string>;
        backend: Record<string, string>;
      };
    };
    rootStructure: Array<{
      path: string;
      type: 'file' | 'directory';
      description: string;
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
      dependencies?: string[];
    }>;
    backendModules: Array<{
      name: string;
      path: string;
      description: string;
      files: Array<{
        path: string;
        description: string;
        dependencies?: string[];
      }>;
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }>;
    frontendPages: Array<{
      path: string;
      route: string;
      description: string;
      components: Array<string | { name: string; path?: string; description?: string }>;
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }>;
    uiComponents: Array<{
      name: string;
      path: string;
      description: string;
      dependencies?: string[];
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }>;
    integrations: Array<{
      name: string;
      type: 'checkout' | 'api' | 'webhook' | 'oauth' | 'other';
      description: string;
      files: Array<{
        path: string;
        description: string;
      }>;
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }>;
    tests: Array<{
      type: 'unit' | 'integration' | 'e2e';
      path: string;
      description: string;
      targetFile?: string;
      priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }>;
    buildPhases: Array<{
      phase: number;
      name: string;
      description: string;
      tasks: Array<{
        id: string;
        type: 'structure' | 'backend' | 'frontend' | 'ui' | 'integration' | 'test';
        description: string;
        files: string[];
        dependencies: string[];
        priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
      }>;
      estimatedDuration?: number; // em minutos
    }>;
  };
  run?: {
    id: string;
    runId: string;
    agentType: string;
    status: string;
    completedAt?: Date;
  };
  snapshot?: {
    id: string;
    version: string;
    name: string;
    createdAt: Date;
  };
  project?: {
    id: string;
    status: string;
    progress: number;
  };
  message?: string;
  error?: string;
}

