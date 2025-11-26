# BUILDER PLATFORM - CHECKLIST 10 DIAS

## 🎯 VISÃO GERAL

**Objetivo**: MVP completo em 10 dias com todas features essenciais  
**Estratégia**: 2 devs paralelos (Backend + Frontend)  
**Foco**: Funcionalidade > Perfeição

---

## 📅 CHECKLIST DIÁRIO

### DIA 1: FOUNDATION
**Dev 1 (Backend)**
- [ ] Prisma schema implementado
- [ ] Domain entities criadas
- [ ] Repository interfaces
- [ ] Prisma repositories implementados
- [ ] Migrations rodando

**Dev 2 (Frontend)**
- [ ] Next.js 15 configurado
- [ ] Auth pages (login/register)
- [ ] Dashboard layout
- [ ] Monaco Editor renderizando

**Checkpoint**: Database + Frontend básico funcionando

---

### DIA 2: INFRASTRUCTURE
**Dev 1 (Backend)**
- [ ] AuthModule integrado
- [ ] Base modules (Prisma, Redis, Config)
- [ ] BaseAgent abstract class
- [ ] AnthropicAdapter básico
- [ ] Teste: chamada LLM funcionando

**Dev 2 (Frontend)**
- [ ] Project creation form
- [ ] Project list component
- [ ] API hooks (useApi)
- [ ] Styling básico (Tailwind)

**Checkpoint**: BaseAgent + Frontend forms funcionando

---

### DIA 3: PLANNERAGENT + PROJECT FLOW
**Dev 1 (Backend)**
- [ ] PlannerAgent implementado
- [ ] Planner use case
- [ ] Context update use case
- [ ] Teste: PlannerAgent gera requirements/design/tasks

**Dev 2 (Frontend)**
- [ ] Create project use case
- [ ] Project controller
- [ ] Create project page
- [ ] Project details page
- [ ] Teste: Criar projeto via UI

**Checkpoint**: PlannerAgent + Project creation funcionando

---

### DIA 4: CODEAGENT + FILE MANAGEMENT
**Dev 1 (Backend)**
- [ ] CodeAgent implementado
- [ ] Code parsing utils
- [ ] Teste: CodeAgent gera 3+ arquivos

**Dev 2 (Frontend)**
- [ ] File use cases (create, update, get tree)
- [ ] File controller
- [ ] File explorer component (lista simples)
- [ ] Teste: Arquivos aparecem no explorer

**Checkpoint**: CodeAgent + File management funcionando

---

### DIA 5: EDITOR INTEGRATION
**Dev 1 (Backend)**
- [ ] File content endpoints
- [ ] File save endpoint
- [ ] Agent controller
- [ ] In-memory queue service

**Dev 2 (Frontend)**
- [ ] Monaco Editor completo
- [ ] File tabs component
- [ ] Editor page integrada
- [ ] Teste: Abrir arquivo no editor

**Checkpoint**: Editor carregando e salvando arquivos

---

### DIA 6: PIPELINE INTEGRATION
**Dev 1 (Backend)**
- [ ] Agent orchestrator (in-memory)
- [ ] Process agent output use case
- [ ] Auto-trigger next agents
- [ ] Teste: Pipeline completo Planner → CodeAgent

**Dev 2 (Frontend)**
- [ ] Project status component
- [ ] Agent progress indicator
- [ ] Project details completo
- [ ] Teste: Status atualizado em tempo real

**Checkpoint**: Pipeline completo end-to-end funcionando

---

### DIA 7: EXPORT FUNCTIONALITY
**Dev 1 (Backend)**
- [ ] Export use case
- [ ] ZIP generator
- [ ] Export endpoint
- [ ] Teste: Export gera ZIP válido

**Dev 2 (Frontend)**
- [ ] Export button component
- [ ] Error handling básico (frontend)
- [ ] UI polish básico
- [ ] Teste: Download ZIP funciona

**Checkpoint**: Export funcionando completamente

---

### DIA 8: INTEGRATION & TESTING
**Dev 1 (Backend)**
- [ ] Error handling básico (global filter)
- [ ] Logging básico
- [ ] E2E test: full pipeline
- [ ] Teste: E2E passando

**Dev 2 (Frontend)**
- [ ] E2E test: project creation flow
- [ ] Loading states
- [ ] Final UI adjustments
- [ ] Teste: E2E passando

**Checkpoint**: E2E tests passando, sistema estável

---

### DIA 9: BUG FIXES & OPTIMIZATION
**Dev 1 (Backend)**
- [ ] Fix bugs críticos
- [ ] Database indexes básicos
- [ ] Redis caching básico
- [ ] API documentation básica

**Dev 2 (Frontend)**
- [ ] Fix bugs críticos
- [ ] Mobile responsiveness básico
- [ ] Performance básica (lazy loading)
- [ ] Final adjustments

**Checkpoint**: Bugs críticos corrigidos, performance ok

---

### DIA 10: FINAL POLISH & DEPLOY
**Dev 1 (Backend)**
- [ ] Environment configs
- [ ] README completo
- [ ] Deploy setup (Dockerfile)
- [ ] Final testing & validation

**Dev 2 (Frontend)**
- [ ] Final UI polish
- [ ] Error boundaries
- [ ] Final testing
- [ ] Deploy config

**Checkpoint**: ✅ MVP completo, deploy ready

---

## ⚡ COMANDOS RÁPIDOS POR DIA

### Dia 1
```bash
# Backend
npx prisma migrate dev --name init
npm run start:dev

# Frontend
npm run dev
```

### Dia 2
```bash
# Testar AnthropicAdapter
npm run test:unit anthropic

# Testar forms
npm run dev # verificar forms
```

### Dia 3
```bash
# Testar PlannerAgent
curl -X POST http://localhost:3000/api/builder/agents/planner \
  -H "Content-Type: application/json" \
  -d '{"projectId": "xxx", "prompt": "..."}'

# Testar criar projeto
# Via UI: http://localhost:3001/dashboard/projects/new
```

### Dia 4
```bash
# Testar CodeAgent
curl -X POST http://localhost:3000/api/builder/agents/code \
  -H "Content-Type: application/json" \
  -d '{"projectId": "xxx"}'

# Verificar arquivos gerados
npx prisma studio
```

### Dia 5
```bash
# Testar editor
# Via UI: Abrir arquivo no editor
# Verificar: Carrega conteúdo, salva alterações
```

### Dia 6
```bash
# Testar pipeline completo
# Via UI: Criar projeto → Ver PlannerAgent → Ver CodeAgent → Ver arquivos
```

### Dia 7
```bash
# Testar export
curl http://localhost:3000/api/builder/projects/xxx/export \
  -o project.zip

# Verificar ZIP
unzip -l project.zip
```

### Dia 8
```bash
# Rodar E2E tests
npm run test:e2e

# Verificar todos passando
```

### Dia 9
```bash
# Performance check
npm run build
npm run start:prod  # testar produção

# Mobile check
# Abrir em dispositivo móvel
```

### Dia 10
```bash
# Deploy test
docker build -t builder-api .
docker run -p 3000:3000 builder-api

# Final validation
npm run test:e2e
npm run build
```

---

## 🐛 TROUBLESHOOTING RÁPIDO

### Erro: "Prisma Client not generated"
```bash
npx prisma generate
```

### Erro: "Anthropic API error"
- Verificar API key no .env
- Verificar rate limits
- Adicionar retry básico

### Erro: "Frontend não conecta backend"
- Verificar CORS config
- Verificar API URL no .env
- Verificar se backend está rodando

### Erro: "Pipeline não dispara"
- Verificar in-memory queue
- Verificar agent orchestrator
- Adicionar logs básicos

---

## 📊 VALIDAÇÃO FINAL (Dia 10)

### Fluxo Completo
1. [ ] Criar projeto via UI
2. [ ] PlannerAgent gera requirements/design/tasks
3. [ ] CodeAgent gera código
4. [ ] Arquivos aparecem no explorer
5. [ ] Editor carrega arquivos
6. [ ] Salvamento funciona
7. [ ] Export gera ZIP
8. [ ] ZIP pode ser extraído

### Qualidade
- [ ] E2E tests passando
- [ ] Sem crashes críticos
- [ ] Performance aceitável (< 60s pipeline)
- [ ] UI funcional (não perfeita)

### Deploy
- [ ] Dockerfile funcionando
- [ ] Environment configs
- [ ] README completo
- [ ] Documentação básica

---

## ✅ FEATURES GARANTIDAS

Todas as features essenciais estão mantidas:
- ✅ Criar projeto
- ✅ PlannerAgent
- ✅ CodeAgent
- ✅ Editor Monaco
- ✅ File Explorer
- ✅ Export ZIP
- ✅ Dashboard
- ✅ Auth

**Nada foi cortado, apenas simplificado.**

---

**Checklist criado. Começar pelo Dia 1 agora.**

*JARVIS//ZHEX - CTO Protocols • Sprint Mode*

