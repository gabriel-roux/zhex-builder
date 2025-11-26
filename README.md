# BUILDER PLATFORM - DOMAIN LAYER

## 📁 Estrutura

```
domain/
├── entities/          # Entidades de domínio
│   ├── builder-project.ts
│   ├── builder-context.ts
│   ├── builder-file.ts
│   ├── builder-agent-run.ts
│   ├── builder-log.ts
│   ├── builder-conversation.ts
│   └── builder-snapshot.ts
├── value-objects/     # Value Objects
│   ├── file-path.ts
│   ├── project-name.ts
│   ├── stack-type.ts
│   ├── project-status.ts
│   ├── agent-type.ts
│   ├── file-status.ts
│   ├── agent-status.ts
│   ├── log-level.ts
│   └── message-role.ts
└── dtos/              # Data Transfer Objects (a criar)
```

---

## 🏗️ ENTIDADES

### BuilderProject
**Responsabilidade**: Representa um projeto do Builder Platform

**Propriedades**:
- `id`: Identificador único
- `name`: Nome do projeto (ProjectName value object)
- `description`: Descrição opcional
- `prompt`: Prompt inicial do usuário
- `companyId`: ID da empresa dona
- `stackType`: Tipo de stack (FRONTEND_ONLY, BACKEND_ONLY, FULLSTACK, etc)
- `framework`: Framework (nextjs, react, etc)
- `language`: Linguagem (typescript, javascript, etc)
- `status`: Status do projeto (ProjectStatus value object)
- `progress`: Progresso 0-100
- `archivedAt`: Data de arquivamento (opcional)

**Métodos**:
- `archive()`: Arquivar projeto
- `unarchive()`: Desarquivar projeto
- `isActive()`: Verifica se está ativo
- `isCompleted()`: Verifica se está completo
- `hasError()`: Verifica se tem erro

**Factory**:
- `BuilderProject.create()`: Cria nova instância

---

### BuilderContext
**Responsabilidade**: Contexto e planejamento do projeto

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto relacionado
- `requirements`: Conteúdo do requirements.md
- `design`: Conteúdo do design.md
- `tasks`: Conteúdo do tasks.md
- `summary`: Resumo do projeto
- `architecture`: Arquitetura técnica
- `dependencies`: Dependências (frontend/backend)
- `embeddings`: Embeddings para busca semântica
- `tokensUsed`: Tokens consumidos
- `lastUpdateBy`: Último agente que atualizou

**Métodos**:
- `hasPlanningDocuments()`: Verifica se tem docs de planejamento
- `isComplete()`: Verifica se contexto está completo
- `addTokensUsed()`: Adiciona tokens usados

**Factory**:
- `BuilderContext.create()`: Cria nova instância

---

### BuilderFile
**Responsabilidade**: Arquivo gerado no projeto

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto
- `path`: Caminho do arquivo (FilePath value object)
- `content`: Conteúdo do arquivo
- `generatedBy`: Agente que gerou (AgentType)
- `lastEditBy`: Último agente que editou
- `isGenerated`: Se foi gerado por agente ou editado por usuário
- `status`: Status do arquivo (DRAFT, APPROVED, etc)
- `encoding`: Encoding do arquivo (utf-8)

**Métodos Computados**:
- `name`: Nome do arquivo (extraído do path)
- `extension`: Extensão do arquivo
- `directory`: Diretório do arquivo
- `size`: Tamanho em bytes
- `linesOfCode`: Número de linhas

**Métodos**:
- `markAsApproved()`: Marcar como aprovado
- `markAsNeedsUpdate()`: Marcar como precisa atualização
- `markAsDeprecated()`: Marcar como deprecado

**Factory**:
- `BuilderFile.create()`: Cria nova instância

---

### BuilderAgentRun
**Responsabilidade**: Execução de um agente

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto
- `agentType`: Tipo do agente (PLANNER, CODE, etc)
- `runId`: ID único da execução
- `input`: Input do agente
- `output`: Output do agente
- `prompt`: Prompt enviado ao LLM
- `status`: Status da execução (PENDING, RUNNING, COMPLETED, etc)
- `tokensUsed`: Tokens consumidos
- `cost`: Custo em USD
- `duration`: Duração em ms
- `error`: Mensagem de erro (se houver)
- `triggeredBy`: Quem disparou (userId ou agentRunId)
- `parentRunId`: ID do run pai (se for chain)

**Métodos**:
- `start()`: Iniciar execução
- `complete()`: Completar execução
- `fail()`: Falhar execução
- `cancel()`: Cancelar execução
- `isFinished()`: Verifica se terminou
- `isRunning()`: Verifica se está rodando
- `addTokensUsed()`: Adiciona tokens

**Factory**:
- `BuilderAgentRun.create()`: Cria nova instância

---

### BuilderLog
**Responsabilidade**: Log do sistema

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto
- `level`: Nível do log (DEBUG, INFO, WARN, ERROR, CRITICAL)
- `message`: Mensagem do log
- `source`: Origem do log (CodeAgent, API, etc)
- `metadata`: Metadados adicionais
- `agentRunId`: ID do agent run relacionado (opcional)

**Métodos**:
- `isError()`: Verifica se é erro
- `isWarning()`: Verifica se é warning
- `isInfo()`: Verifica se é info
- `isDebug()`: Verifica se é debug

**Factories**:
- `BuilderLog.create()`: Cria log genérico
- `BuilderLog.createInfo()`: Cria log INFO
- `BuilderLog.createError()`: Cria log ERROR
- `BuilderLog.createWarning()`: Cria log WARN

---

### BuilderConversation
**Responsabilidade**: Mensagens de conversa do projeto (usuário, agente, sistema)

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto
- `role`: Role da mensagem (USER, AGENT, SYSTEM)
- `agentType`: Tipo do agente (se role é AGENT)
- `content`: Conteúdo da mensagem
- `metadata`: Metadados (tokens, model, etc)
- `snapshotId`: ID do snapshot relacionado (opcional)
- `parentId`: ID da mensagem pai (para threads)

**Validações**:
- Se role é AGENT, agentType é obrigatório
- Se role não é AGENT, agentType não pode ser definido
- Content não pode ser vazio
- Content máximo 50000 caracteres

**Métodos**:
- `isUserMessage()`: Verifica se é mensagem de usuário
- `isAgentMessage()`: Verifica se é mensagem de agente
- `isSystemMessage()`: Verifica se é mensagem do sistema
- `isReply()`: Verifica se é resposta (tem parentId)
- `getTokensUsed()`: Retorna tokens do metadata
- `getModel()`: Retorna model do metadata

**Factories**:
- `BuilderConversation.create()`: Cria mensagem genérica
- `BuilderConversation.createUserMessage()`: Cria mensagem de usuário
- `BuilderConversation.createAgentMessage()`: Cria mensagem de agente
- `BuilderConversation.createSystemMessage()`: Cria mensagem do sistema

---

### BuilderSnapshot
**Responsabilidade**: Snapshot/versão do projeto em um momento específico

**Propriedades**:
- `id`: Identificador único
- `projectId`: ID do projeto
- `name`: Nome do snapshot
- `description`: Descrição opcional
- `version`: Versão semver (ex: 0.1.0)
- `fileTree`: Árvore completa de arquivos com conteúdo
- `context`: Estado do contexto neste snapshot
- `agentState`: Estado dos agentes neste snapshot
- `filesCount`: Número de arquivos
- `linesOfCode`: Linhas de código
- `tokensUsed`: Tokens usados
- `isActive`: Se está ativo
- `createdBy`: Quem criou (userId ou agentType)

**Validações**:
- Nome obrigatório (máx 200 caracteres)
- Versão deve seguir semver (ex: 0.1.0)
- Métricas não podem ser negativas

**Métodos**:
- `activate()`: Ativar snapshot
- `deactivate()`: Desativar snapshot
- `getSize()`: Estima tamanho do snapshot em bytes

**Factory**:
- `BuilderSnapshot.create()`: Cria nova instância

---

## 💎 VALUE OBJECTS

### FilePath
**Validação**: Path válido começando com `/`, sem caracteres inválidos

**Métodos**:
- `getDirectory()`: Retorna diretório
- `getFileName()`: Retorna nome do arquivo
- `getExtension()`: Retorna extensão
- `getBaseName()`: Retorna nome sem extensão

---

### ProjectName
**Validação**: 3-100 caracteres, apenas letras, números, espaços, hífens e underscores

---

### StackType
**Valores**: FRONTEND_ONLY, BACKEND_ONLY, FULLSTACK, MOBILE, DESKTOP

**Métodos**:
- `isFullStack()`, `isFrontendOnly()`, etc.

---

### ProjectStatus
**Valores**: PLANNING, DESIGNING, CODING, TESTING, REVIEWING, DEPLOYING, COMPLETED, PAUSED, ERROR

**Métodos**:
- `isActive()`: Verifica se está ativo
- `isCompleted()`: Verifica se está completo
- `canTransitionTo()`: Valida transição de estados

---

### AgentType
**Valores**: PLANNER, TASK, CODE, UX, INFRA, SUGGEST, TEST, DOC, REVIEW, MEMORY

**Métodos**:
- `isPlanningAgent()`: Verifica se é agente de planejamento
- `isCodeGenerationAgent()`: Verifica se é agente de código
- `isRealTimeAgent()`: Verifica se é agente real-time

---

### FileStatus
**Valores**: DRAFT, IN_REVIEW, APPROVED, NEEDS_UPDATE, DEPRECATED

---

### AgentStatus
**Valores**: PENDING, RUNNING, COMPLETED, FAILED, CANCELLED

**Métodos**:
- `canTransitionTo()`: Valida transição de estados
- `isFinished()`: Verifica se terminou

---

### LogLevel
**Valores**: DEBUG, INFO, WARN, ERROR, CRITICAL

**Métodos**:
- `getPriority()`: Retorna prioridade numérica
- `isError()`: Verifica se é erro

---

### MessageRole
**Valores**: USER, AGENT, SYSTEM

**Métodos**:
- `isUser()`: Verifica se é usuário
- `isAgent()`: Verifica se é agente
- `isSystem()`: Verifica se é sistema

---

## 📝 PADRÃO SEGUIDO

Todas as entidades seguem o padrão da entidade `User` do zhex-api:

1. **Classe com propriedades privadas**
2. **Value Objects para validação**
3. **Getters e Setters públicos**
4. **Métodos de domínio (business logic)**
5. **Factory methods estáticos**
6. **Validações no construtor**
7. **Timestamps automáticos**

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

- [x] Value Objects criados (8 value objects)
- [x] Entidades principais criadas (7 entidades)
  - [x] BuilderProject
  - [x] BuilderContext
  - [x] BuilderFile
  - [x] BuilderAgentRun
  - [x] BuilderLog
  - [x] BuilderConversation
  - [x] BuilderSnapshot
- [x] Padrão User seguido
- [x] Validações implementadas
- [x] Métodos de domínio adicionados
- [x] Factory methods criados
- [x] Index files para exports
- [x] Sem erros de lint

---

**Domain layer completo. Pronto para uso em use cases e repositories.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition*

# BUILDER PLATFORM - REPOSITORIES

## 📁 Estrutura

```
repositories/
├── builder-project.repository.interface.ts
├── builder-context.repository.interface.ts
├── builder-file.repository.interface.ts
├── builder-agent-run.repository.interface.ts
├── builder-conversation.repository.interface.ts
├── builder-snapshot.repository.interface.ts
├── builder-log.repository.interface.ts
└── index.ts
```

---

## 🎯 PADRÃO

Todos os repositories seguem o padrão da zhex-api:
- **Abstract class** com prefixo `I` (ex: `IBuilderProjectRepository`)
- Métodos **abstratos** que devem ser implementados
- Retornam **entidades de domínio** (não DTOs ou Prisma types)

---

## 📋 REPOSITORIES IMPLEMENTADOS

### IBuilderProjectRepository
**Responsabilidade**: Gerenciar projetos do Builder

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByCompanyId()` - Buscar projetos por empresa
- `findByStatus()` - Buscar por status (PLANNING, CODING, etc)
- `findByStackType()` - Buscar por tipo de stack
- `findWithPagination()` - Paginação com filtros
- `searchProjects()` - Busca textual
- `archive()`, `unarchive()` - Arquivar/desarquivar

**Casos de uso**:
- Listar projetos de uma empresa
- Filtrar por status ou stack type
- Buscar projetos por nome/descrição
- Gerenciar arquivamento

---

### IBuilderContextRepository
**Responsabilidade**: Gerenciar contexto e planejamento dos projetos

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar contexto do projeto
- `updateRequirements()` - Atualizar requirements.md
- `updateDesign()` - Atualizar design.md
- `updateTasks()` - Atualizar tasks.md
- `updateSummary()` - Atualizar resumo
- `updateArchitecture()` - Atualizar arquitetura
- `addTokensUsed()` - Adicionar tokens consumidos

**Casos de uso**:
- Atualizar documentos de planejamento
- Rastrear tokens consumidos
- Gerenciar contexto do projeto

---

### IBuilderFileRepository
**Responsabilidade**: Gerenciar arquivos gerados nos projetos

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar todos arquivos do projeto
- `findByPath()` - Buscar arquivo por caminho
- `findByStatus()` - Buscar por status (DRAFT, APPROVED, etc)
- `findByGeneratedBy()` - Buscar por agente que gerou
- `findByDirectory()` - Buscar por diretório
- `findByExtension()` - Buscar por extensão
- `getFileTree()` - Obter árvore de arquivos
- `updateContent()` - Atualizar conteúdo
- `updateStatus()` - Atualizar status
- `searchFiles()` - Busca textual

**Casos de uso**:
- Listar arquivos do projeto
- Buscar arquivo específico
- Navegar árvore de arquivos
- Filtrar por tipo/status
- Atualizar conteúdo de arquivos

---

### IBuilderAgentRunRepository
**Responsabilidade**: Gerenciar execuções de agentes

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar runs do projeto
- `findByRunId()` - Buscar por runId único
- `findByAgentType()` - Buscar por tipo de agente
- `findByStatus()` - Buscar por status (RUNNING, COMPLETED, etc)
- `findRunningByProjectId()` - Buscar runs ativos
- `findFinishedByProjectId()` - Buscar runs finalizados
- `findFailedByProjectId()` - Buscar runs com erro
- `findByParentRunId()` - Buscar runs filhos
- `findChainByRunId()` - Buscar cadeia de runs
- `getTotalTokensUsed()` - Total de tokens
- `getTotalCost()` - Custo total
- `findWithPagination()` - Paginação

**Casos de uso**:
- Rastrear execuções de agentes
- Monitorar progresso
- Calcular custos e tokens
- Analisar cadeias de execução
- Filtrar por status/tipo

---

### IBuilderConversationRepository
**Responsabilidade**: Gerenciar mensagens de conversa

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar conversas do projeto
- `findByRole()` - Buscar por role (USER, AGENT, SYSTEM)
- `findByAgentType()` - Buscar por tipo de agente
- `findBySnapshotId()` - Buscar por snapshot
- `findByParentId()` - Buscar respostas (threads)
- `findThreadByParentId()` - Buscar thread completa
- `findUserMessages()` - Mensagens do usuário
- `findAgentMessages()` - Mensagens de agentes
- `findSystemMessages()` - Mensagens do sistema
- `findRecentByProjectId()` - Mensagens recentes
- `findWithPagination()` - Paginação

**Casos de uso**:
- Exibir histórico de conversas
- Filtrar por tipo de mensagem
- Navegar threads
- Buscar mensagens recentes

---

### IBuilderSnapshotRepository
**Responsabilidade**: Gerenciar snapshots/versões dos projetos

**Métodos principais**:
- `save()`, `findById()`, `update()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar snapshots do projeto
- `findByVersion()` - Buscar por versão (semver)
- `findActiveByProjectId()` - Buscar snapshots ativos
- `findActiveSnapshot()` - Snapshot ativo atual
- `findLatestByProjectId()` - Snapshot mais recente
- `findByCreatedBy()` - Buscar por criador
- `activate()` - Ativar snapshot
- `deactivate()` - Desativar snapshot
- `deactivateAllByProjectId()` - Desativar todos
- `findWithPagination()` - Paginação
- `searchSnapshots()` - Busca textual

**Casos de uso**:
- Versionar projetos
- Restaurar versões anteriores
- Gerenciar snapshots ativos
- Buscar por versão específica

---

### IBuilderLogRepository
**Responsabilidade**: Gerenciar logs do sistema

**Métodos principais**:
- `save()`, `findById()`, `delete()`, `existsById()`
- `findByProjectId()` - Buscar logs do projeto
- `findByLevel()` - Buscar por nível (DEBUG, INFO, ERROR, etc)
- `findBySource()` - Buscar por origem
- `findByAgentRunId()` - Buscar por execução de agente
- `findErrorsByProjectId()` - Buscar apenas erros
- `findRecentByProjectId()` - Logs recentes
- `findByDateRange()` - Buscar por período
- `countByLevel()` - Contar por nível
- `countBySource()` - Contar por origem
- `deleteOldLogs()` - Limpar logs antigos
- `findWithPagination()` - Paginação

**Casos de uso**:
- Monitorar logs do sistema
- Filtrar por nível/erro
- Analisar logs por período
- Limpar logs antigos

---

## 🔄 FLUXO DE USO

### Exemplo: Buscar projeto e seus arquivos

```typescript
@Injectable()
export class GetProjectDetailsUseCase {
  constructor(
    private readonly projectRepo: IBuilderProjectRepository,
    private readonly fileRepo: IBuilderFileRepository,
  ) {}

  async execute(projectId: string) {
    // 1. Buscar projeto
    const project = await this.projectRepo.findById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    // 2. Buscar arquivos
    const files = await this.fileRepo.findByProjectId(projectId);

    // 3. Buscar árvore de arquivos
    const fileTree = await this.fileRepo.getFileTree(projectId);

    return {
      project,
      files,
      fileTree,
    };
  }
}
```

### Exemplo: Criar projeto e inicializar contexto

```typescript
@Injectable()
export class CreateProjectUseCase {
  constructor(
    private readonly projectRepo: IBuilderProjectRepository,
    private readonly contextRepo: IBuilderContextRepository,
  ) {}

  async execute(input: CreateProjectInput) {
    // 1. Criar projeto
    const project = BuilderProject.create(
      input.name,
      input.prompt,
      input.companyId,
      input.stackType,
    );

    const savedProject = await this.projectRepo.save(project);

    // 2. Criar contexto inicial
    const context = BuilderContext.create(savedProject.id);
    await this.contextRepo.save(context);

    return savedProject;
  }
}
```

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

- [x] IBuilderProjectRepository
- [x] IBuilderContextRepository
- [x] IBuilderFileRepository
- [x] IBuilderAgentRunRepository
- [x] IBuilderConversationRepository
- [x] IBuilderSnapshotRepository
- [x] IBuilderLogRepository
- [x] Index file para exports
- [x] Sem erros de lint

---

## 📝 PRÓXIMOS PASSOS

1. **Implementar repositories Prisma** em `src/infra/database/repositories/`
2. **Usar mappers** para conversão Prisma ↔ Domain
3. **Registrar repositories** nos modules do NestJS
4. **Criar use cases** que utilizam os repositories

---

**Repositories interfaces completos. Pronto para implementação Prisma.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition*

