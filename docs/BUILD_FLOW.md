# Fluxo de Construção do Código

## Quando o usuário clica em "Aprovar & Construir"

### Fluxo Completo:

1. **ProcessMessageUseCase** (`process-message.use-case.ts`)
   - Detecta que o planejamento está completo
   - Detecta palavras-chave: "iniciar", "começar", "start", "vamos"
   - Chama `StartBuildUseCase`

2. **StartBuildUseCase** (`start-build.use-case.ts`)
   - Valida projeto e documentos de planejamento
   - Cria AgentRun do tipo CODE (status PENDING)
   - Cria snapshot "Build Pending"
   - Chama `EngineerPlanUseCase`

3. **EngineerPlanUseCase** (`engineer-plan.use-case.ts`)
   - Gera o plano de engenharia (engineering-plan.json)
   - Salva no contexto
   - **Chama diretamente `CodeAgentStartUseCase`** (linha 267)

4. **CodeAgentStartUseCase** (`code-agent-start.use-case.ts`)
   - Valida que existe um ENGINEER run COMPLETED
   - Cria AgentRun do tipo CODE (status RUNNING)
   - Cria snapshot "Build Running"
   - **Chama diretamente `GenerateRootStructureUseCase`** (linha 170)

5. **GenerateRootStructureUseCase** (`generate-root-structure.use-case.ts`)
   - **AQUI COMEÇA A GERAR ARQUIVOS DE CÓDIGO REALMENTE** (linha 156-166)
   - Loop pelos arquivos em `rootStructure` do engineering plan
   - Para cada arquivo:
     - Gera conteúdo usando IA (Claude Sonnet 4.5)
     - Cria `BuilderFile`
     - Salva no repositório
   - Atualiza snapshot
   - Chama `GenerateBackendUseCase` para próxima fase

## Onde Realmente Começa a Construção

**`GenerateRootStructureUseCase.execute()` - linha 156-166**

```typescript
const aiResponse = await aiAdapter.generateText({
  prompt: filePrompt,
  systemPrompt: universalSystemPrompt,
  conversationHistory: [
    { role: 'system', content: xyronPersonality },
    { role: 'system', content: phaseSystemPrompt },
  ],
  maxTokens: 4000,
  temperature: 0.2,
  model, // Claude Sonnet 4.5 para código
});

// Criar BuilderFile
const builderFile = BuilderFile.create(
  request.projectId,
  filePath,
  aiResponse.content.trim(),
  AgentTypeEnum.CODE,
  true, // isGenerated
);

// Salvar arquivo
const savedFile = await this.fileRepository.save(builderFile);
```

**Este é o primeiro ponto onde arquivos de código são realmente gerados e salvos no sistema.**

## Nota sobre Event Listeners

Existe um `BuilderEventListeners` que escuta o evento `build.prepare`, mas:
- O `EngineerPlanUseCase` **NÃO dispara** o evento `build.prepare`
- Ele chama `CodeAgentStartUseCase` **diretamente** (linha 267)
- O evento `build.prepare` **NUNCA é disparado** em nenhum lugar do código
- O Listener está registrado mas nunca é executado (pode ser removido ou usado no futuro)

## Resumo

**Usuário clica "Aprovar & Construir"** →
`ProcessMessageUseCase` →
`StartBuildUseCase` →
`EngineerPlanUseCase` →
`CodeAgentStartUseCase` →
**`GenerateRootStructureUseCase.execute()` ← AQUI COMEÇA A CONSTRUÇÃO DO CÓDIGO**

