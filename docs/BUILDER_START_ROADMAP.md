# BUILDER PLATFORM - ROADMAP DE INÍCIO (START ROADMAP)

## 🎯 OBJETIVO
Roadmap executável para iniciar o Builder Platform do zero. Foco em MVP funcional em 6-8 semanas.

---

## 📅 FASE 0: SETUP INICIAL (Dia 1-3)

### Checklist de Setup
```typescript
const SETUP_TASKS = {
  day1: [
    '✅ Verificar estrutura atual do projeto',
    '✅ Setup Prisma schema (BUILDER_SCHEMA.prisma)',
    '✅ Configurar variáveis de ambiente (.env.example)',
    '✅ Setup Docker Compose (PostgreSQL + Redis)',
    '✅ Configurar TypeScript strict mode',
    '✅ Setup ESLint + Prettier',
  ],
  
  day2: [
    '✅ Criar estrutura Clean Architecture (domain/application/infra)',
    '✅ Setup Prisma Client',
    '✅ Configurar NestJS modules básicos',
    '✅ Setup Redis connection',
    '✅ Criar .env.example com todas variáveis',
  ],
  
  day3: [
    '✅ Setup CI/CD básico (GitHub Actions)',
    '✅ Configurar Dockerfile para desenvolvimento',
    '✅ Documentar setup local no README',
    '✅ Validar que tudo compila e roda',
  ],
};
```

### Comandos de Setup
```bash
# 1. Instalar dependências
cd zhex-builder
npm install

# 2. Setup Prisma
npx prisma generate
npx prisma migrate dev --name init

# 3. Validar setup
npm run build
npm run start:dev
```

---

## 🏗️ FASE 1: FOUNDATION (Semana 1-2)

### Sprint 1.1: Database & Core Entities (Dia 1-3)

#### Tarefas Backend
```typescript
const SPRINT_1_1_TASKS = [
  // 1. Prisma Schema
  {
    task: 'Implementar BUILDER_SCHEMA.prisma completo',
    files: ['prisma/schema.prisma'],
    estimate: '4h',
    priority: 'CRITICAL',
  },
  
  // 2. Domain Entities
  {
    task: 'Criar entidades de domínio',
    files: [
      'src/domain/entities/builder-project.entity.ts',
      'src/domain/entities/builder-context.entity.ts',
      'src/domain/entities/builder-file.entity.ts',
      'src/domain/entities/builder-agent-run.entity.ts',
      'src/domain/entities/builder-log.entity.ts',
    ],
    estimate: '6h',
    priority: 'HIGH',
  },
  
  // 3. Repository Interfaces
  {
    task: 'Criar interfaces de repositório',
    files: [
      'src/application/repositories/builder-project.repository.ts',
      'src/application/repositories/builder-context.repository.ts',
      'src/application/repositories/builder-file.repository.ts',
    ],
    estimate: '4h',
    priority: 'HIGH',
  },
  
  // 4. Prisma Repositories
  {
    task: 'Implementar repositórios Prisma',
    files: [
      'src/infra/database/repositories/prisma-builder-project.repository.ts',
      'src/infra/database/repositories/prisma-builder-context.repository.ts',
      'src/infra/database/repositories/prisma-builder-file.repository.ts',
    ],
    estimate: '8h',
    priority: 'HIGH',
  },
];
```

#### Critérios de Aceite
- [ ] Schema Prisma migrado com sucesso
- [ ] Todas entidades criadas com tipos TypeScript
- [ ] Repositórios implementados e testados
- [ ] Seed básico funcionando

---

### Sprint 1.2: Authentication & Base Infrastructure (Dia 4-6)

#### Tarefas
```typescript
const SPRINT_1_2_TASKS = [
  // 1. Auth Module
  {
    task: 'Integrar AuthModule existente (do zhex-api)',
    files: ['src/infra/modules/auth.module.ts'],
    estimate: '2h',
    note: 'Reutilizar do zhex-api se possível',
  },
  
  // 2. Base Modules
  {
    task: 'Criar módulos base',
    files: [
      'src/infra/modules/prisma.module.ts',
      'src/infra/modules/redis.module.ts',
      'src/infra/modules/config.module.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Base Agent Infrastructure
  {
    task: 'Criar BaseAgent abstract class',
    files: [
      'src/infra/agents/base/base-agent.ts',
      'src/infra/agents/base/agent-registry.ts',
    ],
    estimate: '6h',
  },
  
  // 4. LLM Adapter
  {
    task: 'Implementar AnthropicAdapter básico',
    files: [
      'src/infra/adapters/llm/anthropic-adapter.ts',
      'src/infra/adapters/llm/prompt-builder.ts',
    ],
    estimate: '4h',
  },
];
```

#### Critérios de Aceite
- [ ] Autenticação funcionando
- [ ] BaseAgent pode ser estendido
- [ ] AnthropicAdapter consegue fazer chamadas à API
- [ ] Redis conectado e funcionando

---

### Sprint 1.3: Frontend Foundation (Dia 7-10)

#### Tarefas Frontend
```typescript
const SPRINT_1_3_TASKS = [
  // 1. Next.js Setup
  {
    task: 'Setup Next.js 15 com App Router',
    files: [
      'package.json',
      'next.config.ts',
      'tsconfig.json',
    ],
    estimate: '2h',
  },
  
  // 2. Auth Pages
  {
    task: 'Criar páginas de autenticação',
    files: [
      'src/app/login/page.tsx',
      'src/app/register/page.tsx',
    ],
    estimate: '4h',
  },
  
  // 3. Dashboard Layout
  {
    task: 'Criar layout do dashboard',
    files: [
      'src/app/dashboard/layout.tsx',
      'src/app/dashboard/page.tsx',
    ],
    estimate: '4h',
  },
  
  // 4. Monaco Editor Setup
  {
    task: 'Integrar Monaco Editor básico',
    files: [
      'src/components/CodeEditor/MonacoEditor.tsx',
      'src/hooks/use-monaco-editor.ts',
    ],
    estimate: '6h',
  },
];
```

#### Critérios de Aceite
- [ ] Next.js rodando localmente
- [ ] Login/Register funcionando
- [ ] Dashboard acessível após login
- [ ] Monaco Editor renderizando código

---

## 🤖 FASE 2: CORE AGENTS (Semana 3-4)

### Sprint 2.1: PlannerAgent (Dia 11-13)

#### Tarefas
```typescript
const SPRINT_2_1_TASKS = [
  // 1. PlannerAgent Implementation
  {
    task: 'Implementar PlannerAgent completo',
    files: [
      'src/infra/agents/implementations/planner-agent.ts',
    ],
    estimate: '8h',
    dependencies: ['BaseAgent', 'AnthropicAdapter'],
  },
  
  // 2. Planner Use Case
  {
    task: 'Criar use case de planejamento',
    files: [
      'src/application/use-cases/agent/execute-planner-agent.use-case.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Context Update Logic
  {
    task: 'Lógica de atualização de contexto',
    files: [
      'src/application/use-cases/context/update-context.use-case.ts',
    ],
    estimate: '4h',
  },
  
  // 4. Controller & Endpoint
  {
    task: 'Criar endpoint para trigger do PlannerAgent',
    files: [
      'src/infra/controllers/builder-agent.controller.ts',
    ],
    estimate: '3h',
  },
];
```

#### Prompt Engineering
```typescript
const PLANNER_PROMPT = `
You are a Senior Software Architect. Analyze the project request and create:
1. requirements.md - Functional and technical requirements
2. design.md - System architecture and technical design
3. tasks.md - Implementation breakdown with estimates

Focus on Clean Architecture, modern tech stack, security, and scalability.
`;
```

#### Critérios de Aceite
- [ ] PlannerAgent gera requirements.md coerente
- [ ] PlannerAgent gera design.md com arquitetura
- [ ] PlannerAgent gera tasks.md com breakdown
- [ ] Context atualizado no banco após execução
- [ ] Endpoint testado via Postman/Insomnia

---

### Sprint 2.2: CodeAgent MVP (Dia 14-17)

#### Tarefas
```typescript
const SPRINT_2_2_TASKS = [
  // 1. CodeAgent Implementation
  {
    task: 'Implementar CodeAgent básico',
    files: [
      'src/infra/agents/implementations/code-agent.ts',
    ],
    estimate: '10h',
    note: 'Foco em React components e NestJS controllers',
  },
  
  // 2. File Management
  {
    task: 'Sistema de gerenciamento de arquivos',
    files: [
      'src/application/use-cases/file/create-file.use-case.ts',
      'src/application/use-cases/file/update-file-content.use-case.ts',
    ],
    estimate: '6h',
  },
  
  // 3. Code Parsing
  {
    task: 'Parser de código gerado',
    files: [
      'src/shared/utils/code-parser.ts',
    ],
    estimate: '4h',
  },
  
  // 4. Integration Test
  {
    task: 'Teste end-to-end: Planner → CodeAgent',
    files: [
      'test/e2e/agent-pipeline.e2e-spec.ts',
    ],
    estimate: '4h',
  },
];
```

#### Critérios de Aceite
- [ ] CodeAgent lê tasks.md do contexto
- [ ] CodeAgent gera pelo menos 3 arquivos funcionais
- [ ] Arquivos salvos no banco corretamente
- [ ] Código gerado é sintaticamente válido
- [ ] Pipeline Planner → CodeAgent funciona end-to-end

---

### Sprint 2.3: Project Creation Flow (Dia 18-20)

#### Tarefas
```typescript
const SPRINT_2_3_TASKS = [
  // 1. Create Project Use Case
  {
    task: 'Use case de criação de projeto',
    files: [
      'src/application/use-cases/project/create-builder-project.use-case.ts',
    ],
    estimate: '4h',
  },
  
  // 2. Project Controller
  {
    task: 'Controller de projetos',
    files: [
      'src/infra/controllers/builder-project.controller.ts',
    ],
    estimate: '3h',
  },
  
  // 3. Frontend: Create Project Page
  {
    task: 'Página de criação de projeto',
    files: [
      'src/app/dashboard/projects/new/page.tsx',
      'src/components/ProjectCreationForm.tsx',
    ],
    estimate: '6h',
  },
  
  // 4. Project List & Details
  {
    task: 'Listagem e detalhes de projetos',
    files: [
      'src/app/dashboard/projects/page.tsx',
      'src/app/dashboard/projects/[id]/page.tsx',
    ],
    estimate: '6h',
  },
];
```

#### Critérios de Aceite
- [ ] Usuário consegue criar projeto via UI
- [ ] Projeto criado dispara PlannerAgent automaticamente
- [ ] Listagem de projetos funcionando
- [ ] Página de detalhes mostra status do projeto

---

## 🎨 FASE 3: EDITOR & FILE MANAGEMENT (Semana 5-6)

### Sprint 3.1: File Explorer (Dia 21-23)

#### Tarefas
```typescript
const SPRINT_3_1_TASKS = [
  // 1. File Tree Component
  {
    task: 'Componente de árvore de arquivos',
    files: [
      'src/components/FileExplorer/FileTree.tsx',
      'src/components/FileExplorer/FileTreeItem.tsx',
    ],
    estimate: '6h',
  },
  
  // 2. File Operations API
  {
    task: 'Endpoints de operações de arquivo',
    files: [
      'src/infra/controllers/builder-file.controller.ts',
    ],
    estimate: '4h',
  },
  
  // 3. File Content Display
  {
    task: 'Visualização de conteúdo de arquivo',
    files: [
      'src/components/CodeEditor/FileContent.tsx',
    ],
    estimate: '4h',
  },
];
```

#### Critérios de Aceite
- [ ] File explorer mostra estrutura do projeto
- [ ] Click em arquivo abre no editor
- [ ] Syntax highlighting funcionando
- [ ] Múltiplos arquivos em tabs

---

### Sprint 3.2: Monaco Editor Integration (Dia 24-26)

#### Tarefas
```typescript
const SPRINT_3_2_TASKS = [
  // 1. Enhanced Monaco Editor
  {
    task: 'Editor Monaco completo com features',
    files: [
      'src/components/CodeEditor/MonacoEditor.tsx',
      'src/utils/monaco-language-support.ts',
    ],
    estimate: '8h',
  },
  
  // 2. File Save Logic
  {
    task: 'Lógica de salvamento de arquivos',
    files: [
      'src/hooks/use-file-save.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Editor State Management
  {
    task: 'Gerenciamento de estado do editor',
    files: [
      'src/contexts/EditorContext.tsx',
    ],
    estimate: '4h',
  },
];
```

#### Critérios de Aceite
- [ ] Editor permite editar código
- [ ] Salvamento automático funcionando
- [ ] Múltiplas abas de arquivos
- [ ] Language detection automático

---

### Sprint 3.3: Export Functionality (Dia 27-28)

#### Tarefas
```typescript
const SPRINT_3_3_TASKS = [
  // 1. Export Use Case
  {
    task: 'Use case de export de código',
    files: [
      'src/application/use-cases/project/export-project-code.use-case.ts',
    ],
    estimate: '6h',
  },
  
  // 2. ZIP Generation
  {
    task: 'Geração de ZIP com arquivos',
    files: [
      'src/shared/utils/zip-generator.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Export Endpoint & UI
  {
    task: 'Endpoint e botão de export',
    files: [
      'src/infra/controllers/builder-project.controller.ts (export)',
      'src/components/ExportButton.tsx',
    ],
    estimate: '3h',
  },
];
```

#### Critérios de Aceite
- [ ] Export gera ZIP com todos arquivos
- [ ] Estrutura de diretórios preservada
- [ ] Download funciona no frontend
- [ ] ZIP pode ser extraído e executado

---

## 🧪 FASE 4: POLISH & TESTING (Semana 7-8)

### Sprint 4.1: Error Handling & Logging (Dia 29-31)

#### Tarefas
```typescript
const SPRINT_4_1_TASKS = [
  // 1. Global Exception Filter
  {
    task: 'Filtro global de exceções',
    files: [
      'src/shared/filters/global-exception.filter.ts',
    ],
    estimate: '4h',
  },
  
  // 2. Logging Service
  {
    task: 'Serviço de logging estruturado',
    files: [
      'src/infra/services/builder-log.service.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Error UI Components
  {
    task: 'Componentes de erro no frontend',
    files: [
      'src/components/ErrorBoundary.tsx',
      'src/components/ErrorMessage.tsx',
    ],
    estimate: '3h',
  },
];
```

---

### Sprint 4.2: Testing & Documentation (Dia 32-35)

#### Tarefas
```typescript
const SPRINT_4_2_TASKS = [
  // 1. Unit Tests
  {
    task: 'Testes unitários críticos',
    files: [
      'src/**/*.spec.ts (múltiplos arquivos)',
    ],
    estimate: '12h',
    coverage: '> 70%',
  },
  
  // 2. E2E Tests
  {
    task: 'Testes end-to-end principais',
    files: [
      'test/e2e/project-creation.e2e-spec.ts',
      'test/e2e/agent-pipeline.e2e-spec.ts',
    ],
    estimate: '8h',
  },
  
  // 3. API Documentation
  {
    task: 'Documentação da API',
    files: [
      'docs/API.md',
    ],
    estimate: '4h',
  },
  
  // 4. README Completo
  {
    task: 'README com setup e uso',
    files: [
      'README.md',
    ],
    estimate: '2h',
  },
];
```

---

### Sprint 4.3: Performance & Optimization (Dia 36-40)

#### Tarefas
```typescript
const SPRINT_4_3_TASKS = [
  // 1. Database Indexing
  {
    task: 'Índices no Prisma schema',
    files: [
      'prisma/schema.prisma',
    ],
    estimate: '2h',
  },
  
  // 2. Redis Caching
  {
    task: 'Cache de queries frequentes',
    files: [
      'src/infra/services/cache.service.ts',
    ],
    estimate: '4h',
  },
  
  // 3. Frontend Optimization
  {
    task: 'Otimizações de performance frontend',
    files: [
      'next.config.ts (optimizations)',
    ],
    estimate: '3h',
  },
  
  // 4. Load Testing
  {
    task: 'Testes de carga básicos',
    files: [
      'test/load/basic-load.test.ts',
    ],
    estimate: '4h',
  },
];
```

---

## 📊 CHECKLIST DE MVP

### Funcionalidades Core
- [ ] ✅ Criar projeto via prompt
- [ ] ✅ PlannerAgent gera requirements/design/tasks
- [ ] ✅ CodeAgent gera código funcional
- [ ] ✅ Editor Monaco com file explorer
- [ ] ✅ Export de código como ZIP
- [ ] ✅ Autenticação funcionando
- [ ] ✅ Dashboard de projetos

### Qualidade
- [ ] ✅ Testes unitários > 70% coverage
- [ ] ✅ E2E tests para fluxos críticos
- [ ] ✅ Error handling completo
- [ ] ✅ Logging estruturado
- [ ] ✅ Documentação básica

### Performance
- [ ] ✅ Response time < 30s para geração
- [ ] ✅ Suporta 10 usuários simultâneos
- [ ] ✅ Uptime > 95%
- [ ] ✅ Error rate < 5%

---

## 🚀 COMANDOS DE VALIDAÇÃO

### Backend
```bash
# Build
npm run build

# Tests
npm run test
npm run test:e2e

# Lint
npm run lint

# Start
npm run start:dev
```

### Frontend
```bash
# Build
npm run build

# Dev
npm run dev

# Lint
npm run lint
```

### Database
```bash
# Migrate
npx prisma migrate dev

# Seed
npx prisma db seed

# Studio
npx prisma studio
```

---

## 📈 MÉTRICAS DE SUCESSO MVP

### Técnicas
- **Geração de código**: 5+ arquivos funcionais por projeto
- **Response time**: < 30s do prompt até código gerado
- **Uptime**: > 95%
- **Error rate**: < 5%

### Negócio
- **Usuários**: 100 signups
- **Projetos**: 50 projetos criados
- **Exports**: 25 downloads de código
- **Retention**: > 30% (7 dias)

---

## 🎯 PRÓXIMOS PASSOS APÓS MVP

1. **Alpha Phase**: Adicionar mais agentes (UXAgent, TestAgent)
2. **Real-time**: WebSocket para suggestions
3. **Pricing**: Sistema de quotas e billing
4. **Scale**: Kafka para orquestração de agentes

---

**Roadmap executável criado. Pronto para iniciar implementação imediata.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition*

