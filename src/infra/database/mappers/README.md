# BUILDER PLATFORM - MAPPERS

## 📁 Estrutura

```
mappers/
├── builder-project.mapper.ts
├── builder-context.mapper.ts
├── builder-file.mapper.ts
├── builder-agent-run.mapper.ts
├── builder-conversation.mapper.ts
├── builder-snapshot.mapper.ts
├── builder-log.mapper.ts
└── index.ts
```

---

## 🎯 OBJETIVO

Mappers garantem o fluxo bidirecional:
- **Prisma → Domain**: Converte dados do banco para entidades de domínio
- **Domain → Prisma**: Converte entidades de domínio para dados do banco

---

## 📋 PADRÃO DE IMPLEMENTAÇÃO

Cada mapper possui 4 métodos estáticos:

### 1. `toDomain(prismaData)`
Converte dados do Prisma para entidade de domínio.

```typescript
const prismaProject = await prisma.builderProject.findUnique({ where: { id } });
const domainProject = BuilderProjectMapper.toDomain(prismaProject);
```

### 2. `toPrisma(domainEntity)`
Converte entidade de domínio para dados completos do Prisma (com id e timestamps).

```typescript
const prismaData = BuilderProjectMapper.toPrisma(domainProject);
await prisma.builderProject.update({ where: { id }, data: prismaData });
```

### 3. `toPrismaCreate(domainEntity)`
Converte para dados de criação (sem id e timestamps).

```typescript
const createData = BuilderProjectMapper.toPrismaCreate(domainProject);
await prisma.builderProject.create({ data: createData });
```

### 4. `toPrismaUpdate(domainEntity)`
Converte para dados de atualização (apenas campos mutáveis).

```typescript
const updateData = BuilderProjectMapper.toPrismaUpdate(domainProject);
await prisma.builderProject.update({ where: { id }, data: updateData });
```

---

## 🔄 FLUXO DE CONVERSÃO

### Prisma → Domain
```typescript
// 1. Buscar dados do Prisma
const prismaData = await prisma.builderProject.findUnique({ where: { id } });

// 2. Converter para Domain
const domainEntity = BuilderProjectMapper.toDomain(prismaData);

// 3. Usar entidade de domínio
domainEntity.archive();
domainEntity.progress = 50;
```

### Domain → Prisma
```typescript
// 1. Criar/Modificar entidade de domínio
const project = BuilderProject.create(name, prompt, companyId, stackType);

// 2. Converter para Prisma
const createData = BuilderProjectMapper.toPrismaCreate(project);

// 3. Salvar no banco
await prisma.builderProject.create({ data: createData });
```

---

## 📦 MAPPERS IMPLEMENTADOS

### BuilderProjectMapper
**Conversões**:
- `stackType`: String → StackType value object
- `status`: String → ProjectStatus value object
- `name`: String → ProjectName value object
- `archivedAt`: Date | null → Date | undefined

**Campos especiais**:
- `progress`: Float (0-100)
- `companyId`: String (único)

---

### BuilderContextMapper
**Conversões**:
- `dependencies`: Json → Record<string, string[]>
- `embeddings`: Json → Record<string, any>
- `lastUpdateBy`: String | null → AgentType | undefined

**Campos opcionais**:
- `requirements`, `design`, `tasks`, `summary`, `architecture`

---

### BuilderFileMapper
**Conversões**:
- `path`: String → FilePath value object
- `generatedBy`: String → AgentType value object
- `lastEditBy`: String | null → AgentType | undefined
- `status`: String → FileStatus value object

**Campos computados**:
- `name`: Extraído do path
- `extension`: Extraído do path
- `size`: Calculado do content

---

### BuilderAgentRunMapper
**Conversões**:
- `agentType`: String → AgentType value object
- `status`: String → AgentStatus value object
- `input`: Json → Record<string, any>
- `output`: Json → Record<string, any> | undefined

**Campos calculados**:
- `duration`: Calculado de `startedAt` e `finishedAt`

---

### BuilderConversationMapper
**Conversões**:
- `role`: String → MessageRole value object
- `agentType`: String | null → AgentType | undefined
- `metadata`: Json → Record<string, any> | undefined

**Validações**:
- Se `role` é AGENT, `agentType` é obrigatório
- Se `role` não é AGENT, `agentType` não pode ser definido

---

### BuilderSnapshotMapper
**Conversões**:
- `fileTree`: Json → Record<string, any>
- `context`: Json → Record<string, any> | undefined
- `agentState`: Json → Record<string, any> | undefined

**Campos de métricas**:
- `filesCount`, `linesOfCode`, `tokensUsed`

---

### BuilderLogMapper
**Conversões**:
- `level`: String → LogLevel value object
- `metadata`: Json → Record<string, any> | undefined

**Campos opcionais**:
- `agentRunId`: String | null (relacionado a execução de agente)

---

## ⚠️ NOTAS IMPORTANTES

### Value Objects
Todos os value objects são criados automaticamente nos mappers:
- `ProjectName`, `FilePath`, `StackType`, `ProjectStatus`
- `AgentType`, `FileStatus`, `AgentStatus`
- `LogLevel`, `MessageRole`

### Campos JSON
Campos JSON do Prisma são convertidos para tipos TypeScript:
- `dependencies`: `Record<string, string[]>`
- `embeddings`: `Record<string, any>`
- `metadata`: `Record<string, any>`
- `input/output`: `Record<string, any>`

### Campos Computados
Alguns campos são computados na entidade de domínio:
- `BuilderFile.name`, `extension`, `size`
- `BuilderAgentRun.duration`

### Null vs Undefined
- Prisma usa `null` para campos opcionais
- Domain usa `undefined` para campos opcionais
- Mappers fazem a conversão automática

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

- [x] BuilderProjectMapper
- [x] BuilderContextMapper
- [x] BuilderFileMapper
- [x] BuilderAgentRunMapper
- [x] BuilderConversationMapper
- [x] BuilderSnapshotMapper
- [x] BuilderLogMapper
- [x] Index file para exports
- [x] Sem erros de lint

---

## 🚀 USO NOS REPOSITORIES

```typescript
@Injectable()
export class PrismaBuilderProjectRepository implements IBuilderProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<BuilderProject | null> {
    const prismaData = await this.prisma.builderProject.findUnique({
      where: { id },
    });

    if (!prismaData) {
      return null;
    }

    return BuilderProjectMapper.toDomain(prismaData);
  }

  async save(project: BuilderProject): Promise<BuilderProject> {
    const exists = await this.prisma.builderProject.findUnique({
      where: { id: project.id },
    });

    if (exists) {
      const updateData = BuilderProjectMapper.toPrismaUpdate(project);
      const updated = await this.prisma.builderProject.update({
        where: { id: project.id },
        data: updateData,
      });
      return BuilderProjectMapper.toDomain(updated);
    }

    const createData = BuilderProjectMapper.toPrismaCreate(project);
    const created = await this.prisma.builderProject.create({
      data: createData,
    });
    return BuilderProjectMapper.toDomain(created);
  }
}
```

---

**Mappers completos. Pronto para uso nos repositories.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition*

