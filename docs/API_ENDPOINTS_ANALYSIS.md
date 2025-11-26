# Análise Completa dos Endpoints do Builder

## 📋 Resumo Executivo

Este documento analisa todos os endpoints REST do Builder Microservice, o fluxo completo do sistema, e identifica o que está implementado, o que está faltando, e o que precisa ser corrigido.

---

## 🔄 Fluxo Completo do Builder

### Fase 1: Criação do Projeto
```
1. POST /builder/projects
   → CreateProjectUseCase
   → Cria BuilderProject (status: PLANNING)
   → Cria BuilderContext vazio
   → Cria primeira mensagem USER (com prompt)
   → Cria primeira mensagem SYSTEM (boas-vindas)
   → Cria snapshot inicial
   → Retorna projeto criado
```

### Fase 2: Entrevista (InterviewAgent)
```
2. POST /builder/projects/:id/messages
   → ProcessMessageUseCase detecta fase INTERVIEW
   → ⚠️ PROBLEMA: handleInterviewPhase() não chama StartInterviewUseCase
   → Deveria chamar StartInterviewUseCase ou ContinueInterviewUseCase
   → Status: PLANNING → continua PLANNING
```

### Fase 3: Planejamento (PlannerAgent)
```
3. POST /builder/projects/:id/messages (após entrevista)
   → ProcessMessageUseCase detecta fase PLANNING
   → ⚠️ PROBLEMA: handlePlanningPhase() não chama GeneratePlanUseCase
   → Deveria chamar GeneratePlanUseCase
   → Gera: requirements.md, design.md, tasks.md, architecture.md, summary.md
   → Status: PLANNING → DESIGNING
```

### Fase 4: Aprovação do Build
```
4. POST /builder/projects/:id/messages (usuário aprova)
   → ProcessMessageUseCase detecta userAction: "start_build"
   → ⚠️ PROBLEMA: handlePlanningPhase() não chama StartBuildUseCase
   → Deveria chamar StartBuildUseCase
   → Cria AgentRun BUILDER (PENDING)
   → Cria snapshot "Build Pending"
   → Dispara evento build.start
   → Status: DESIGNING → CODING_PREP
```

### Fase 5: Engenharia (EngineerAgent)
```
5. Evento build.start (automático após StartBuildUseCase)
   → ⚠️ PROBLEMA: Não há listener para build.start
   → Deveria chamar EngineerPlanUseCase automaticamente
   → Gera engineeringPlan.json
   → Status: CODING_PREP → CODING
   → Dispara evento build.prepare
```

### Fase 6: Geração de Código (CodeAgent)
```
6. Evento build.prepare (automático após EngineerPlanUseCase)
   → ⚠️ PROBLEMA: Não há listener para build.prepare
   → Deveria chamar CodeAgentStartUseCase automaticamente
   → Cria AgentRun CODE (RUNNING)
   → Executa fases:
     - GenerateRootStructureUseCase (Fase 1)
     - GenerateBackendUseCase (Fase 2)
     - GenerateFrontendUseCase (Fase 3)
     - GenerateUIUseCase (Fase 4)
     - GenerateIntegrationUseCase (Fase 5)
   → Status: CODING → continua CODING
   → Dispara evento build.completed
```

### Fase 7: Build Físico
```
7. POST /builder/projects/:id/build
   → PhysicalBuildUseCase
   → Restaura arquivos do banco para disco
   → Gera package.json consolidado
   → Instala dependências (pnpm install)
   → Executa builds (nest build, next build)
   → Coleta logs
   → Cria ZIP do projeto
   → Status: CODING → COMPLETED
   → Dispara evento build.phase.7.completed
```

### Fase 8: Análise de Logs
```
8. POST /builder/projects/:id/logs/analyze
   → AnalyzeLogsUseCase
   → Lê logs do PhysicalBuildUseCase
   → Detecta erros
   → Classifica erros (syntax, dependency, build, runtime)
   → Cria BuilderError
   → Gera AutoFixPlan
   → Cria snapshot v2.4.0
   → Dispara evento build.logAnalysis.completed
```

### Fase 9: AutoFix
```
9. POST /builder/projects/:id/autofix/apply
   → ApplyAutoFixUseCase
   → Aplica correções nos arquivos
   → Valida sintaxe
   → Salva arquivos corrigidos
   → Chama PhysicalBuildUseCase novamente (rebuild)
   → Chama StartPreviewUseCase automaticamente
   → Cria snapshot v2.5.0
   → Dispara evento build.autofix.completed
```

### Fase 10: Preview
```
10. POST /builder/projects/:id/preview/start
    → StartPreviewUseCase
    → Restaura build artifact
    → Inicia container/runtime
    → Configura portas (backend: 3001, frontend: 3000)
    → Salva BuilderPreview
    → Retorna previewUrl interna
    
11. GET /builder/projects/:id/preview/frame
    → GetPreviewFrameUseCase
    → Retorna URL do iframe para dashboard
    
12. GET /builder/projects/:id/preview/logs
    → GetPreviewLogsUseCase
    → Retorna logs do preview em tempo real
    
13. POST /builder/projects/:id/preview/stop
    → StopPreviewUseCase
    → Para container/runtime
    → Atualiza status para STOPPED
```

---

## 📍 Endpoints Implementados

### 1. Projects Controller (`/builder/projects`)

#### ✅ POST `/builder/projects`
- **Função**: Criar novo projeto
- **Use Case**: `CreateProjectUseCase`
- **Status**: ✅ Implementado corretamente
- **Retorna**: Projeto criado + mensagens iniciais

#### ✅ GET `/builder/projects`
- **Função**: Listar projetos da empresa
- **Lógica**: Direta no controller (findByCompanyId)
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:projectId`
- **Função**: Obter detalhes completos do projeto
- **Use Case**: `GetProjectDetailsUseCase`
- **Status**: ✅ Implementado corretamente
- **Auto-start preview**: ✅ Implementado

---

### 2. Messages Controller (`/builder/projects/:id/messages`)

#### ✅ POST `/builder/projects/:id/messages`
- **Função**: Processar mensagem do usuário e orquestrar agentes
- **Use Case**: `ProcessMessageUseCase`
- **Status**: ⚠️ **PROBLEMA CRÍTICO**
- **Problemas**:
  1. `handleInterviewPhase()` não chama `StartInterviewUseCase` ou `ContinueInterviewUseCase`
  2. `handlePlanningPhase()` não chama `GeneratePlanUseCase`
  3. `handlePlanningPhase()` não chama `StartBuildUseCase` quando usuário aprova
  4. Não há listeners para eventos `build.start`, `build.prepare`, etc.

#### ✅ GET `/builder/projects/:id/messages`
- **Função**: Obter histórico de mensagens
- **Lógica**: Direta no controller (findByProjectId)
- **Status**: ✅ Implementado corretamente

---

### 3. Snapshots Controller (`/builder/projects/:id/snapshots`)

#### ✅ GET `/builder/projects/:id/snapshots`
- **Função**: Listar todos os snapshots do projeto
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:id/snapshots/active`
- **Função**: Obter snapshot ativo
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

---

### 4. Files Controller (`/builder/projects/:id/files`)

#### ✅ GET `/builder/projects/:id/files`
- **Função**: Listar todos os arquivos do projeto
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:id/files/*`
- **Função**: Obter conteúdo de um arquivo específico
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente
- **Nota**: Usa `@Param('0')` para capturar path completo

#### ✅ PUT `/builder/projects/:id/files/*`
- **Função**: Editar arquivo manualmente
- **Lógica**: Direta no controller + snapshot incremental
- **Status**: ✅ Implementado corretamente
- **Funcionalidade**: Cria snapshot incremental após edição

---

### 5. Builds Controller (`/builder/projects/:id/build`)

#### ✅ POST `/builder/projects/:id/build`
- **Função**: Executar build físico do projeto
- **Use Case**: `PhysicalBuildUseCase`
- **Status**: ✅ Implementado corretamente
- **Nota**: Injeta `AnalyzeLogsUseCase` corretamente

#### ✅ GET `/builder/projects/:id/build/logs`
- **Função**: Obter logs do build
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

---

### 6. Logs Controller (`/builder/projects/:id`)

#### ✅ POST `/builder/projects/:id/logs/analyze`
- **Função**: Analisar logs e detectar erros
- **Use Case**: `AnalyzeLogsUseCase`
- **Status**: ✅ Implementado corretamente
- **Nota**: Converte logs corretamente para o formato esperado

#### ✅ GET `/builder/projects/:id/errors`
- **Função**: Listar erros detectados
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:id/autofix`
- **Função**: Listar planos de autofix disponíveis
- **Lógica**: Direta no controller
- **Status**: ✅ Implementado corretamente

---

### 7. Autofix Controller (`/builder/projects/:id/autofix`)

#### ✅ POST `/builder/projects/:id/autofix/apply`
- **Função**: Aplicar correções automáticas
- **Use Case**: `ApplyAutoFixUseCase`
- **Status**: ✅ Implementado corretamente
- **Funcionalidade**: Rebuild automático + preview refresh

---

### 8. Preview Controller (`/builder/projects/:id/preview`)

#### ✅ POST `/builder/projects/:id/preview/start`
- **Função**: Iniciar preview do projeto
- **Use Case**: `StartPreviewUseCase`
- **Status**: ✅ Implementado corretamente

#### ✅ POST `/builder/projects/:id/preview/stop`
- **Função**: Parar preview
- **Use Case**: `StopPreviewUseCase`
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:id/preview/frame`
- **Função**: Obter URL do iframe
- **Use Case**: `GetPreviewFrameUseCase`
- **Status**: ✅ Implementado corretamente

#### ✅ GET `/builder/projects/:id/preview/logs`
- **Função**: Obter logs do preview
- **Use Case**: `GetPreviewLogsUseCase`
- **Status**: ✅ Implementado corretamente

---

### 9. Status Controller (`/builder/projects/:id/status`)

#### ✅ GET `/builder/projects/:id/status`
- **Função**: Obter status consolidado do projeto
- **Use Case**: `GetProjectStatusUseCase`
- **Status**: ✅ Implementado corretamente

---

## ⚠️ Problemas Identificados

### 1. ProcessMessageUseCase não orquestra corretamente

**Problema**: O `ProcessMessageUseCase` detecta as fases, mas não chama os use cases corretos:

```typescript
// ❌ ATUAL (handleInterviewPhase)
return {
  run: pendingRuns.length > 0 ? {...} : undefined,
  message: 'Mensagem recebida. O InterviewAgent será acionado em breve.',
};

// ✅ DEVERIA SER
const startInterviewUseCase = new StartInterviewUseCase(...);
return await startInterviewUseCase.execute({...});
```

**Solução**: Implementar chamadas reais aos use cases:
- `StartInterviewUseCase` / `ContinueInterviewUseCase`
- `GeneratePlanUseCase`
- `StartBuildUseCase`

---

### 2. Falta Event Dispatcher / Listeners

**Problema**: Não há sistema de eventos para orquestrar automaticamente:
- `build.start` → `EngineerPlanUseCase`
- `build.prepare` → `CodeAgentStartUseCase`
- `build.completed` → `PhysicalBuildUseCase` (opcional)
- `build.logAnalysis.completed` → Notificar frontend
- `build.autofix.completed` → `StartPreviewUseCase` (já implementado)

**Solução**: Implementar:
1. Event Dispatcher (pode usar `@nestjs/event-emitter` ou criar próprio)
2. Event Listeners para cada evento
3. Integração com ProcessMessageUseCase

---

### 3. ProcessMessageUseCase não injeta dependências necessárias

**Problema**: `ProcessMessageUseCase` precisa de:
- `AIAdapterFactory`
- `XyronPromptsProvider` / `ZhalaPromptsProvider`
- Outros use cases para instanciar

**Solução**: Injetar no constructor do controller e passar para o use case.

---

### 4. Falta endpoint para download do projeto

**Problema**: Não há endpoint para baixar o ZIP do projeto após build.

**Solução**: Adicionar:
```typescript
GET /builder/projects/:id/download
→ Retorna ZIP do projeto buildado
```

---

### 5. Falta WebSocket para streaming

**Problema**: Logs e progresso não são enviados em tempo real.

**Solução**: Implementar WebSocket Gateway (estrutura básica já existe, mas não está funcional).

---

## ✅ O que está correto

1. ✅ Todos os controllers seguem o padrão zhex-api
2. ✅ Validação de ownership (companyId) em todos os endpoints
3. ✅ JWT authentication em todos os endpoints
4. ✅ Repositories injetados corretamente
5. ✅ Use cases instanciados dentro dos endpoints
6. ✅ Estrutura de DTOs correta
7. ✅ Endpoints de preview implementados corretamente
8. ✅ AutoFix com rebuild automático
9. ✅ Snapshot incremental após edição manual

---

## 🔧 Correções Necessárias

### Prioridade Alta

1. **Corrigir ProcessMessageUseCase**
   - Implementar chamadas reais aos use cases
   - Injetar dependências necessárias

2. **Implementar Event Dispatcher**
   - Criar sistema de eventos
   - Implementar listeners para build.start, build.prepare, etc.

3. **Adicionar endpoint de download**
   - GET /builder/projects/:id/download

### Prioridade Média

4. **Implementar WebSocket Gateway**
   - Streaming de logs em tempo real
   - Progress updates

5. **Adicionar validações extras**
   - Validar se projeto está no status correto antes de executar ações
   - Validar se build existe antes de iniciar preview

### Prioridade Baixa

6. **Adicionar paginação**
   - GET /builder/projects (com paginação)
   - GET /builder/projects/:id/messages (com paginação)

7. **Adicionar filtros**
   - GET /builder/projects?status=CODING
   - GET /builder/projects/:id/files?extension=.ts

---

## 📊 Resumo de Endpoints

| Endpoint | Método | Status | Problemas |
|----------|--------|--------|-----------|
| `/builder/projects` | POST | ✅ | Nenhum |
| `/builder/projects` | GET | ✅ | Falta paginação |
| `/builder/projects/:id` | GET | ✅ | Nenhum |
| `/builder/projects/:id/messages` | POST | ⚠️ | Não chama use cases reais |
| `/builder/projects/:id/messages` | GET | ✅ | Falta paginação |
| `/builder/projects/:id/snapshots` | GET | ✅ | Nenhum |
| `/builder/projects/:id/snapshots/active` | GET | ✅ | Nenhum |
| `/builder/projects/:id/files` | GET | ✅ | Nenhum |
| `/builder/projects/:id/files/*` | GET | ✅ | Nenhum |
| `/builder/projects/:id/files/*` | PUT | ✅ | Nenhum |
| `/builder/projects/:id/build` | POST | ✅ | Nenhum |
| `/builder/projects/:id/build/logs` | GET | ✅ | Nenhum |
| `/builder/projects/:id/logs/analyze` | POST | ✅ | Nenhum |
| `/builder/projects/:id/errors` | GET | ✅ | Nenhum |
| `/builder/projects/:id/autofix` | GET | ✅ | Nenhum |
| `/builder/projects/:id/autofix/apply` | POST | ✅ | Nenhum |
| `/builder/projects/:id/preview/start` | POST | ✅ | Nenhum |
| `/builder/projects/:id/preview/stop` | POST | ✅ | Nenhum |
| `/builder/projects/:id/preview/frame` | GET | ✅ | Nenhum |
| `/builder/projects/:id/preview/logs` | GET | ✅ | Nenhum |
| `/builder/projects/:id/status` | GET | ✅ | Nenhum |
| `/builder/projects/:id/download` | GET | ❌ | **FALTANDO** |

---

## 🎯 Conclusão

A estrutura dos endpoints está **bem implementada** e segue o padrão correto. O principal problema é que o **ProcessMessageUseCase não está orquestrando os agentes corretamente** e **falta um sistema de eventos** para automatizar o fluxo.

**Próximos passos recomendados:**
1. Corrigir ProcessMessageUseCase para chamar use cases reais
2. Implementar Event Dispatcher
3. Adicionar endpoint de download
4. Implementar WebSocket para streaming

