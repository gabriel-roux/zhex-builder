# BUILDER PLATFORM - ROADMAP 10 DIAS (SPRINT INTENSIVO)

## 🎯 OBJETIVO
MVP funcional completo em 10 dias, mantendo todas features essenciais. Foco em paralelização máxima e simplificações estratégicas.

---

## ⚡ ESTRATÉGIA DE EXECUÇÃO

### Princípios
1. **Paralelização**: 2 devs trabalhando simultaneamente (Backend + Frontend)
2. **Simplificação**: Features funcionais, não polidas
3. **Core First**: Planejamento automático + Geração de código
4. **Testes Mínimos**: Apenas críticos, não coverage completo

### Simplificações Estratégicas
```typescript
const SIMPLIFICATIONS = {
  // ❌ REMOVIDO (não essencial para MVP)
  removed: [
    'Kafka (usar in-memory queue)',
    'Embeddings/Vector search',
    'Snapshots/Versioning',
    'Real-time suggestions (WebSocket)',
    'Advanced error handling',
    'Comprehensive logging',
    'Performance optimizations',
    'Load testing',
    '70% test coverage',
  ],
  
  // ✅ SIMPLIFICADO (funcional mas básico)
  simplified: [
    'Auth: Básico JWT, sem MFA',
    'Editor: Monaco básico, sem extensions',
    'File Explorer: Lista simples, sem tree complexo',
    'Export: ZIP básico, sem validações avançadas',
    'Error Handling: Try/catch básico',
    'Testing: Apenas E2E críticos',
    'Logging: Console.log básico',
  ],
  
  // ✅ MANTIDO (essencial)
  kept: [
    'PlannerAgent completo',
    'CodeAgent funcional',
    'Editor Monaco',
    'File management',
    'Export ZIP',
    'Project creation flow',
    'Dashboard básico',
  ],
};
```

---

## 📅 CRONOGRAMA 10 DIAS

### DIA 1: FOUNDATION BACKEND (Dev 1) + FRONTEND SETUP (Dev 2)

#### Dev 1: Backend Foundation (8h)
```typescript
const DAY_1_BACKEND = [
  {
    task: 'Prisma Schema completo',
    files: ['prisma/schema.prisma'],
    time: '2h',
    priority: 'CRITICAL',
  },
  {
    task: 'Domain Entities (interfaces)',
    files: [
      'src/domain/entities/builder-project.entity.ts',
      'src/domain/entities/builder-context.entity.ts',
      'src/domain/entities/builder-file.entity.ts',
    ],
    time: '2h',
  },
  {
    task: 'Repository Interfaces',
    files: [
      'src/application/repositories/builder-project.repository.ts',
      'src/application/repositories/builder-context.repository.ts',
      'src/application/repositories/builder-file.repository.ts',
    ],
    time: '2h',
  },
  {
    task: 'Prisma Repositories',
    files: [
      'src/infra/database/repositories/prisma-builder-project.repository.ts',
      'src/infra/database/repositories/prisma-builder-context.repository.ts',
      'src/infra/database/repositories/prisma-builder-file.repository.ts',
    ],
    time: '2h',
  },
];
```

#### Dev 2: Frontend Foundation (8h)
```typescript
const DAY_1_FRONTEND = [
  {
    task: 'Next.js 15 setup',
    files: ['package.json', 'next.config.ts'],
    time: '1h',
  },
  {
    task: 'Auth pages (login/register)',
    files: [
      'src/app/login/page.tsx',
      'src/app/register/page.tsx',
    ],
    time: '3h',
  },
  {
    task: 'Dashboard layout',
    files: [
      'src/app/dashboard/layout.tsx',
      'src/app/dashboard/page.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Monaco Editor básico',
    files: [
      'src/components/CodeEditor/MonacoEditor.tsx',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 1:**
- [ ] Database migrado
- [ ] Repositórios funcionando
- [ ] Frontend rodando
- [ ] Monaco renderizando

---

### DIA 2: BASE INFRASTRUCTURE (Paralelo)

#### Dev 1: Backend Infrastructure (8h)
```typescript
const DAY_2_BACKEND = [
  {
    task: 'AuthModule (reutilizar zhex-api)',
    files: ['src/infra/modules/auth.module.ts'],
    time: '1h',
  },
  {
    task: 'Base Modules (Prisma, Redis, Config)',
    files: [
      'src/infra/modules/prisma.module.ts',
      'src/infra/modules/redis.module.ts',
      'src/infra/modules/config.module.ts',
    ],
    time: '2h',
  },
  {
    task: 'BaseAgent abstract class',
    files: [
      'src/infra/agents/base/base-agent.ts',
      'src/infra/agents/base/agent-registry.ts',
    ],
    time: '3h',
  },
  {
    task: 'AnthropicAdapter básico',
    files: [
      'src/infra/adapters/llm/anthropic-adapter.ts',
    ],
    time: '2h',
  },
];
```

#### Dev 2: Frontend Components (8h)
```typescript
const DAY_2_FRONTEND = [
  {
    task: 'Project creation form',
    files: [
      'src/components/ProjectCreationForm.tsx',
    ],
    time: '3h',
  },
  {
    task: 'Project list component',
    files: [
      'src/components/ProjectList.tsx',
    ],
    time: '2h',
  },
  {
    task: 'API hooks (useApi)',
    files: [
      'src/hooks/use-api.ts',
    ],
    time: '2h',
  },
  {
    task: 'Basic styling (Tailwind)',
    files: [
      'src/styles/globals.css',
    ],
    time: '1h',
  },
];
```

**Checkpoint Dia 2:**
- [ ] BaseAgent criado e testável
- [ ] AnthropicAdapter fazendo chamadas
- [ ] Frontend com forms básicos
- [ ] API hooks funcionando

---

### DIA 3: PLANNERAGENT (Dev 1) + PROJECT FLOW (Dev 2)

#### Dev 1: PlannerAgent Implementation (8h)
```typescript
const DAY_3_PLANNER = [
  {
    task: 'PlannerAgent completo',
    files: [
      'src/infra/agents/implementations/planner-agent.ts',
    ],
    time: '5h',
    prompt: `
      Generate 3 markdown files:
      1. requirements.md - Functional requirements
      2. design.md - Technical architecture
      3. tasks.md - Implementation tasks
    `,
  },
  {
    task: 'Planner Use Case',
    files: [
      'src/application/use-cases/agent/execute-planner-agent.use-case.ts',
    ],
    time: '2h',
  },
  {
    task: 'Context Update Use Case',
    files: [
      'src/application/use-cases/context/update-context.use-case.ts',
    ],
    time: '1h',
  },
];
```

#### Dev 2: Project Creation Flow (8h)
```typescript
const DAY_3_PROJECT = [
  {
    task: 'Create Project Use Case',
    files: [
      'src/application/use-cases/project/create-builder-project.use-case.ts',
    ],
    time: '3h',
  },
  {
    task: 'Project Controller',
    files: [
      'src/infra/controllers/builder-project.controller.ts',
    ],
    time: '2h',
  },
  {
    task: 'Frontend: Create project page',
    files: [
      'src/app/dashboard/projects/new/page.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Frontend: Project details page',
    files: [
      'src/app/dashboard/projects/[id]/page.tsx',
    ],
    time: '1h',
  },
];
```

**Checkpoint Dia 3:**
- [ ] PlannerAgent gera requirements/design/tasks
- [ ] Projeto pode ser criado via UI
- [ ] PlannerAgent dispara automaticamente
- [ ] Context salvo no banco

---

### DIA 4: CODEAGENT (Dev 1) + FILE MANAGEMENT (Dev 2)

#### Dev 1: CodeAgent Implementation (8h)
```typescript
const DAY_4_CODEAGENT = [
  {
    task: 'CodeAgent básico',
    files: [
      'src/infra/agents/implementations/code-agent.ts',
    ],
    time: '6h',
    note: 'Foco: ler tasks.md e gerar código React/NestJS',
  },
  {
    task: 'Code Parsing utils',
    files: [
      'src/shared/utils/code-parser.ts',
    ],
    time: '2h',
  },
];
```

#### Dev 2: File Management (8h)
```typescript
const DAY_4_FILES = [
  {
    task: 'File Use Cases',
    files: [
      'src/application/use-cases/file/create-file.use-case.ts',
      'src/application/use-cases/file/update-file-content.use-case.ts',
      'src/application/use-cases/file/get-file-tree.use-case.ts',
    ],
    time: '4h',
  },
  {
    task: 'File Controller',
    files: [
      'src/infra/controllers/builder-file.controller.ts',
    ],
    time: '2h',
  },
  {
    task: 'File Explorer Component (simplificado)',
    files: [
      'src/components/FileExplorer/FileList.tsx',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 4:**
- [ ] CodeAgent gera 3+ arquivos funcionais
- [ ] Arquivos salvos no banco
- [ ] File explorer mostra arquivos
- [ ] Pipeline Planner → CodeAgent funciona

---

### DIA 5: EDITOR INTEGRATION (Paralelo)

#### Dev 1: Editor Backend (8h)
```typescript
const DAY_5_EDITOR_BACKEND = [
  {
    task: 'File content endpoints',
    files: [
      'src/infra/controllers/builder-file.controller.ts (get content)',
    ],
    time: '2h',
  },
  {
    task: 'File save endpoint',
    files: [
      'src/infra/controllers/builder-file.controller.ts (save)',
    ],
    time: '2h',
  },
  {
    task: 'Agent Controller (trigger agents)',
    files: [
      'src/infra/controllers/builder-agent.controller.ts',
    ],
    time: '2h',
  },
  {
    task: 'In-memory queue (substitui Kafka)',
    files: [
      'src/infra/services/agent-queue.service.ts',
    ],
    time: '2h',
  },
];
```

#### Dev 2: Editor Frontend (8h)
```typescript
const DAY_5_EDITOR_FRONTEND = [
  {
    task: 'Monaco Editor completo',
    files: [
      'src/components/CodeEditor/MonacoEditor.tsx',
      'src/hooks/use-monaco-editor.ts',
    ],
    time: '4h',
  },
  {
    task: 'File tabs component',
    files: [
      'src/components/CodeEditor/FileTabs.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Editor integration com File Explorer',
    files: [
      'src/app/dashboard/projects/[id]/editor/page.tsx',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 5:**
- [ ] Editor carrega arquivos do projeto
- [ ] Salvamento funcionando
- [ ] Múltiplas tabs
- [ ] File explorer integrado

---

### DIA 6: PIPELINE INTEGRATION (Paralelo)

#### Dev 1: Agent Orchestration (8h)
```typescript
const DAY_6_ORCHESTRATION = [
  {
    task: 'Agent Orchestrator (simplificado)',
    files: [
      'src/infra/agents/base/agent-orchestrator.ts',
    ],
    time: '4h',
    note: 'In-memory queue, sem Kafka',
  },
  {
    task: 'Process Agent Output Use Case',
    files: [
      'src/application/use-cases/agent/process-agent-output.use-case.ts',
    ],
    time: '2h',
  },
  {
    task: 'Auto-trigger next agents',
    files: [
      'src/infra/agents/base/agent-orchestrator.ts (auto-trigger)',
    ],
    time: '2h',
  },
];
```

#### Dev 2: Project Status UI (8h)
```typescript
const DAY_6_STATUS_UI = [
  {
    task: 'Project status component',
    files: [
      'src/components/ProjectStatus.tsx',
    ],
    time: '3h',
  },
  {
    task: 'Agent progress indicator',
    files: [
      'src/components/AgentProgress.tsx',
    ],
    time: '3h',
  },
  {
    task: 'Project details page completo',
    files: [
      'src/app/dashboard/projects/[id]/page.tsx',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 6:**
- [ ] Pipeline completo: Create → Planner → CodeAgent
- [ ] Status atualizado em tempo real (polling)
- [ ] UI mostra progresso dos agentes
- [ ] Arquivos aparecem no explorer após geração

---

### DIA 7: EXPORT FUNCTIONALITY (Paralelo)

#### Dev 1: Export Backend (8h)
```typescript
const DAY_7_EXPORT_BACKEND = [
  {
    task: 'Export Use Case',
    files: [
      'src/application/use-cases/project/export-project-code.use-case.ts',
    ],
    time: '4h',
  },
  {
    task: 'ZIP Generator',
    files: [
      'src/shared/utils/zip-generator.ts',
    ],
    time: '2h',
  },
  {
    task: 'Export endpoint',
    files: [
      'src/infra/controllers/builder-project.controller.ts (export)',
    ],
    time: '2h',
  },
];
```

#### Dev 2: Export Frontend + Polish (8h)
```typescript
const DAY_7_EXPORT_FRONTEND = [
  {
    task: 'Export button component',
    files: [
      'src/components/ExportButton.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Error handling básico (frontend)',
    files: [
      'src/components/ErrorMessage.tsx',
    ],
    time: '2h',
  },
  {
    task: 'UI polish básico',
    files: [
      'src/app/**/*.tsx (ajustes visuais)',
    ],
    time: '4h',
  },
];
```

**Checkpoint Dia 7:**
- [ ] Export gera ZIP funcional
- [ ] Download funciona
- [ ] ZIP pode ser extraído
- [ ] UI básica polida

---

### DIA 8: INTEGRATION & TESTING (Paralelo)

#### Dev 1: Backend Integration (8h)
```typescript
const DAY_8_BACKEND = [
  {
    task: 'Error handling básico (backend)',
    files: [
      'src/shared/filters/global-exception.filter.ts',
    ],
    time: '2h',
  },
  {
    task: 'Logging básico',
    files: [
      'src/infra/services/builder-log.service.ts',
    ],
    time: '2h',
  },
  {
    task: 'E2E test crítico: full pipeline',
    files: [
      'test/e2e/agent-pipeline.e2e-spec.ts',
    ],
    time: '4h',
  },
];
```

#### Dev 2: Frontend Integration (8h)
```typescript
const DAY_8_FRONTEND = [
  {
    task: 'E2E test: project creation flow',
    files: [
      'test/e2e/project-creation.e2e-spec.ts',
    ],
    time: '4h',
  },
  {
    task: 'Loading states',
    files: [
      'src/components/LoadingSpinner.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Final UI adjustments',
    files: [
      'src/**/*.tsx (ajustes finais)',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 8:**
- [ ] E2E tests passando
- [ ] Error handling básico funcionando
- [ ] Loading states implementados
- [ ] Fluxo completo testado

---

### DIA 9: BUG FIXES & OPTIMIZATION (Paralelo)

#### Dev 1: Backend Fixes (8h)
```typescript
const DAY_9_BACKEND = [
  {
    task: 'Fix bugs críticos',
    files: ['TBD'],
    time: '4h',
  },
  {
    task: 'Database indexes básicos',
    files: [
      'prisma/schema.prisma',
    ],
    time: '1h',
  },
  {
    task: 'Redis caching básico',
    files: [
      'src/infra/services/cache.service.ts',
    ],
    time: '2h',
  },
  {
    task: 'Documentação API básica',
    files: [
      'docs/API.md',
    ],
    time: '1h',
  },
];
```

#### Dev 2: Frontend Fixes (8h)
```typescript
const DAY_9_FRONTEND = [
  {
    task: 'Fix bugs críticos',
    files: ['TBD'],
    time: '4h',
  },
  {
    task: 'Mobile responsiveness básico',
    files: [
      'src/**/*.tsx (ajustes mobile)',
    ],
    time: '2h',
  },
  {
    task: 'Performance básica (lazy loading)',
    files: [
      'src/components/**/*.tsx',
    ],
    time: '2h',
  },
];
```

**Checkpoint Dia 9:**
- [ ] Bugs críticos corrigidos
- [ ] Performance básica ok
- [ ] Mobile funcional
- [ ] Documentação básica

---

### DIA 10: FINAL POLISH & DEPLOY (Paralelo)

#### Dev 1: Backend Final (8h)
```typescript
const DAY_10_BACKEND = [
  {
    task: 'Environment configs',
    files: [
      '.env.example',
      'docker-compose.yml',
    ],
    time: '1h',
  },
  {
    task: 'README completo',
    files: [
      'README.md',
    ],
    time: '2h',
  },
  {
    task: 'Deploy setup básico',
    files: [
      'Dockerfile',
      '.dockerignore',
    ],
    time: '2h',
  },
  {
    task: 'Final testing & validation',
    files: ['TBD'],
    time: '3h',
  },
];
```

#### Dev 2: Frontend Final (8h)
```typescript
const DAY_10_FRONTEND = [
  {
    task: 'Final UI polish',
    files: [
      'src/**/*.tsx',
    ],
    time: '3h',
  },
  {
    task: 'Error boundaries',
    files: [
      'src/components/ErrorBoundary.tsx',
    ],
    time: '2h',
  },
  {
    task: 'Final testing',
    files: ['TBD'],
    time: '3h',
  },
];
```

**Checkpoint Dia 10:**
- [ ] ✅ MVP completo e funcional
- [ ] ✅ Deploy ready
- [ ] ✅ Documentação completa
- [ ] ✅ Todos checkpoints passando

---

## 📊 FEATURES GARANTIDAS (Todas Mantidas)

### Core Features ✅
- [x] **Criar projeto via prompt** → Dia 3
- [x] **PlannerAgent** → Dia 3 (requirements/design/tasks)
- [x] **CodeAgent** → Dia 4 (geração de código)
- [x] **Editor Monaco** → Dia 5 (edição de código)
- [x] **File Explorer** → Dia 4 (visualização de arquivos)
- [x] **Export ZIP** → Dia 7 (download de código)
- [x] **Dashboard** → Dia 1-2 (gerenciamento de projetos)
- [x] **Auth** → Dia 1-2 (autenticação básica)

### Pipeline Completo ✅
- [x] **Create Project** → Dispara PlannerAgent
- [x] **PlannerAgent** → Gera requirements/design/tasks
- [x] **CodeAgent** → Gera código baseado em tasks
- [x] **File Management** → Arquivos salvos e editáveis
- [x] **Export** → ZIP com código completo

---

## ⚡ OTIMIZAÇÕES PARA 10 DIAS

### Paralelização Máxima
- **2 Devs trabalhando simultaneamente**
- **Backend + Frontend em paralelo sempre que possível**
- **Features independentes desenvolvidas juntas**

### Simplificações Aplicadas
1. **Kafka → In-memory queue** (economiza 2 dias)
2. **Testes → Apenas E2E críticos** (economiza 3 dias)
3. **Error handling → Básico** (economiza 1 dia)
4. **Logging → Console.log** (economiza 1 dia)
5. **Performance → Básico** (economiza 2 dias)
6. **UI → Funcional, não polido** (economiza 2 dias)

**Total economizado: ~11 dias** → Permite fazer em 10 dias

---

## 🎯 CRITÉRIOS DE SUCESSO (10 Dias)

### Funcionalidades
- [x] Usuário cria projeto em < 2 minutos
- [x] PlannerAgent gera documentação coerente
- [x] CodeAgent gera 3+ arquivos funcionais
- [x] Editor permite editar código
- [x] Export funciona corretamente
- [x] Pipeline completo end-to-end

### Qualidade Mínima
- [x] E2E tests para fluxos críticos
- [x] Error handling básico
- [x] Sistema funcional (não perfeito)
- [x] Deploy ready

---

## 🚀 COMANDOS RÁPIDOS

### Setup Inicial (Dia 1)
```bash
# Backend
cd zhex-builder
npm install
cp docs/BUILDER_SCHEMA.prisma prisma/schema.prisma
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev

# Frontend (em outro terminal)
cd ../zhx-admin  # ou criar novo frontend
npm install
npm run dev
```

### Validação Diária
```bash
# Backend
npm run build
npm run test:e2e

# Frontend
npm run build
npm run lint
```

---

## 📈 MÉTRICAS DE VALIDAÇÃO

### Técnicas
- **Pipeline completo**: < 60s (prompt → código)
- **Geração**: 3+ arquivos funcionais
- **Editor**: Carrega e salva arquivos
- **Export**: ZIP válido e extraível

### Negócio
- **Usuário consegue**: Criar projeto → Ver código → Exportar
- **Sistema funciona**: End-to-end sem crashes
- **Pronto para**: Demo e early adopters

---

## ⚠️ RISCOS E MITIGAÇÕES

### Risco 1: LLM API Lenta
**Mitigação**: Timeout de 30s, retry básico, cache de prompts similares

### Risco 2: Bugs em Agent Pipeline
**Mitigação**: E2E tests críticos, logging básico, error handling

### Risco 3: Frontend Complexo
**Mitigação**: UI simplificada, componentes básicos, foco em funcionalidade

### Risco 4: Integração Backend/Frontend
**Mitigação**: API contracts claros, testes de integração, comunicação constante

---

## ✅ CHECKLIST FINAL (Dia 10)

### Backend
- [ ] Todos endpoints funcionando
- [ ] PlannerAgent gera docs corretamente
- [ ] CodeAgent gera código válido
- [ ] Export gera ZIP funcional
- [ ] E2E tests passando

### Frontend
- [ ] Criar projeto funciona
- [ ] Dashboard mostra projetos
- [ ] Editor carrega e salva arquivos
- [ ] Export download funciona
- [ ] UI responsiva básica

### Integração
- [ ] Pipeline completo end-to-end
- [ ] Deploy configurado
- [ ] Documentação básica
- [ ] README completo

---

**Roadmap 10 dias criado. Todas features essenciais mantidas. Pronto para execução intensiva.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition • Sprint Mode*

