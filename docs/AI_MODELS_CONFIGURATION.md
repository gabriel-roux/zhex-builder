# Configuração de Modelos de IA - Builder

## ✅ Modelos Configurados

### 📋 Resumo por Agente

| Agente | Provider | Modelo | Uso |
|--------|----------|--------|-----|
| **Interview** | OpenAI | `gpt-4o` | Entrevista com usuário (conversação) |
| **Planning** | Anthropic | `claude-3-5-opus-20241022` | Planejamento estratégico (requirements, design, tasks, architecture) |
| **Engineering** | Anthropic | `claude-3-5-opus-20241022` | Plano de engenharia (engineering-plan.json) |
| **Coding** | Anthropic | `claude-3-5-sonnet-20241022` | Geração de código (backend, frontend, UI, integration) |
| **Log Analysis** | Anthropic | `claude-3-5-sonnet-20241022` | Análise de logs e detecção de erros |
| **AutoFix** | Anthropic | `claude-3-5-sonnet-20241022` | Correção automática de código |

---

## 🔧 Implementação

### 1. OpenAI Adapter ✅

**Arquivo:** `zhex-builder/src/infra/adapters/ai/openai-ai-adapter.ts`

- ✅ Implementado
- ✅ Suporta GPT-4o
- ✅ Configurado para entrevista

**Variável de ambiente:**
```bash
OPENAI_API_KEY=sk-...
```

### 2. Anthropic Adapter ✅

**Arquivo:** `zhex-builder/src/infra/adapters/ai/anthropic-ai-adapter.ts`

- ✅ Implementado
- ✅ Suporta Claude Opus 4.1 e Sonnet 4.5
- ✅ Configurado para planejamento, engenharia e código

**Variável de ambiente:**
```bash
ANTHROPIC_API_KEY=sk-ant-...
```

### 3. AIAdapterFactory ✅

**Arquivo:** `zhex-builder/src/application/factories/ai-adapter.factory.ts`

**Métodos disponíveis:**
- `createInterviewAdapter()` → OpenAI GPT-4o
- `createPlanningAdapter()` → Anthropic Opus 4.1
- `createEngineeringAdapter()` → Anthropic Opus 4.1
- `createCodingAdapter()` → Anthropic Sonnet 4.5
- `createLogAnalysisAdapter()` → Anthropic Sonnet 4.5
- `createAutoFixAdapter()` → Anthropic Sonnet 4.5
- `getModelForAgent(agentType)` → Retorna modelo específico

---

## 📝 Use Cases Atualizados

### ✅ Interview
- `StartInterviewUseCase` → Usa GPT-4o
- `ContinueInterviewUseCase` → Usa GPT-4o (perguntas + extração de dados)

### ✅ Planning
- `GeneratePlanUseCase` → Usa Opus 4.1 para todos os documentos:
  - requirements.md
  - design.md
  - tasks.md
  - architecture.md
  - summary.md

### ✅ Engineering
- `EngineerPlanUseCase` → Usa Opus 4.1 para engineering-plan.json

### ✅ Coding
- `GenerateRootStructureUseCase` → Usa Sonnet 4.5
- `GenerateBackendUseCase` → Usa Sonnet 4.5
- `GenerateFrontendUseCase` → Usa Sonnet 4.5
- `GenerateUIUseCase` → Usa Sonnet 4.5
- `GenerateIntegrationUseCase` → Usa Sonnet 4.5

### ✅ Log Analysis
- `AnalyzeLogsUseCase` → Usa Sonnet 4.5

### ✅ AutoFix
- `ApplyAutoFixUseCase` → Usa Sonnet 4.5

---

## 🎯 Por que esses modelos?

### GPT-4o para Entrevista
- ✅ Melhor para conversação natural
- ✅ Respostas mais rápidas
- ✅ Custo-benefício para diálogos

### Opus 4.1 para Planejamento e Engenharia
- ✅ Melhor raciocínio estratégico
- ✅ Análise profunda de requisitos
- ✅ Planejamento arquitetural complexo
- ✅ Geração de documentos estruturados

### Sonnet 4.5 para Código
- ✅ Mais rápido que Opus
- ✅ Excelente para geração de código
- ✅ Custo-benefício para grandes volumes
- ✅ Mantém qualidade alta

---

## ⚙️ Configuração de Variáveis de Ambiente

```bash
# OpenAI (para entrevista)
OPENAI_API_KEY=sk-...

# Anthropic (para planejamento, engenharia e código)
ANTHROPIC_API_KEY=sk-ant-...

# Provider padrão (opcional)
AI_PROVIDER=anthropic
```

---

## 🔍 Verificação

Para verificar se os modelos estão sendo usados corretamente:

1. **Logs:** Verifique os logs do NestJS para ver qual modelo está sendo usado
2. **Response:** Cada `AIGenerateTextResponse` contém o campo `model` com o modelo usado
3. **Metadata:** `BuilderConversation` salva o modelo usado em `metadata.model`

---

## 📊 Status

- ✅ OpenAI Adapter implementado
- ✅ Anthropic Adapter configurado
- ✅ AIAdapterFactory com métodos específicos por agente
- ✅ Todos os use cases atualizados
- ✅ Modelos corretos configurados

**Próximos passos (opcional):**
- Adicionar fallback para modelos alternativos
- Implementar cache de respostas
- Adicionar métricas de uso por modelo

