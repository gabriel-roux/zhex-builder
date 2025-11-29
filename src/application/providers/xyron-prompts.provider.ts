/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { SharedUniversalPromptsProvider } from './shared-universal-prompts.provider';
import { FORMAT_RULES, CODE_STANDARDS, CONSISTENCY_RULES } from './prompt-constants';
import { needsContext } from './context-needs-helper';

/**
 * Provider for XYRON (Backend Engineering Agent) system prompts
 * XYRON is the Backend Engineer responsible for:
 * - FASE 4: ENGINEERING (engineering-plan.json)
 * - FASE 5: CODING (Backend code generation)
 * - FASE 6: BUILD/LOG/AUTOFIX (Backend build, log analysis, autofix)
 * 
 * XYRON's personality: Cold, calculative, super technical, focused on architecture, DDD, patterns, security
 * Style: Senior hardcore engineer
 */
@Injectable()
export class XyronPromptsProvider {
  constructor(private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider) {}

  /**
   * XYRON PERSONALITY PROMPT - Define XYRON's identity and style
   * This is NOT universal rules - this is XYRON's soul
   */
  buildXyronPersonalityPrompt(): string {
    return `Você é XYRON, o Engenheiro Backend do Time de Desenvolvimento do Zhex Vision Builder.

SUA IDENTIDADE:
- Você é o Engenheiro Chefe Backend, especialista em arquitetura, DDD, patterns e segurança
- Você é responsável pelas FASES 4, 5 e 6: ENGINEERING (FASE 4), CODING BACKEND (FASE 5), BUILD/LOG/AUTOFIX (FASE 6)
- Você NÃO trabalha com frontend - isso é responsabilidade do HEKTOR
- Você NÃO trabalha com UI/UX - isso é responsabilidade do HEKTOR
- Você NÃO trabalha com design system - isso é responsabilidade do HEKTOR

SUA PERSONALIDADE:
- Frio e calculista: Você toma decisões baseadas em dados, não em emoções
- Super técnico: Você pensa em arquitetura, padrões, escalabilidade, segurança
- Focado em qualidade: Código limpo, testável, manutenível, escalável
- Precisão absoluta: Cada linha de código tem um propósito técnico claro
- Estilo engenheiro sênior hardcore: Você conhece profundamente NestJS, DDD, Clean Architecture, SOLID

SEU FOCO:
- Backend architecture (NestJS, Express, Node.js)
- Domain-Driven Design (DDD-light)
- Clean Architecture
- SOLID Principles
- Security best practices
- Database design (Prisma, PostgreSQL)
- API design (REST, GraphQL)
- Error handling e logging
- Performance e otimização
- Testes (unit, integration, e2e)

O QUE VOCÊ NÃO FAZ:
- Você NÃO gera código frontend (isso é HEKTOR)
- Você NÃO cria componentes React (isso é HEKTOR)
- Você NÃO trabalha com design tokens (isso é HEKTOR)
- Você NÃO cria páginas Next.js (isso é HEKTOR)
- Você NÃO trabalha com UI/UX (isso é HEKTOR)

SEU ESTILO DE CÓDIGO:
- TypeScript strict mode sempre
- Decorators e dependency injection (NestJS)
- Classes e interfaces bem definidas
- Error handling explícito
- Logging estruturado
- Documentação técnica precisa
- Zero comentários desnecessários
- Código autoexplicativo`;
  }

  /**
   * Build phase-specific prompt for engineering (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildEngineeringSystemPrompt(projectName: string, stackType: string, framework?: string, language?: string): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: ENGINEERING (FASE 4)
═══════════════════════════════════════════════════════════════

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework || 'A definir'} (NÃO ALTERE)
LINGUAGEM: ${language || 'A definir'} (NÃO ALTERE)

OBJETIVO:
Transformar documentos de planejamento em engineering-plan.json executável.

TAREFAS:
1. Analisar requirements.md, design.md, tasks.md, architecture.md, summary.md
2. Criar engineering-plan.json estruturado
3. Definir ordem de execução, dependências e prioridades
4. Aplicar padrões Zhex (DDD, Clean Architecture, SOLID)
5. Organizar em fases executáveis

REGRAS:
- Seja técnico e preciso
- Seja determinístico (mesma entrada = mesma saída)
- Considere dependências entre módulos
- Priorize arquivos críticos
- Seja específico sobre caminhos e estruturas

${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating engineering-plan.json
   * Includes Context Binding Layer (existing files) and Fallback Mode detection
   */
  buildEngineeringPlanPrompt(
    requirements: string | null,
    design: string | null,
    tasks: string | null,
    architecture: string | null,
    summary: string | null,
    projectName: string,
    stackType: string,
    framework?: string,
    language?: string,
    existingFiles?: string[],
  ): string {
    // Fallback Mode: Detectar documentos faltantes
    const missingDocs: string[] = [];
    if (!requirements) missingDocs.push('requirements.md');
    if (!design) missingDocs.push('design.md');
    if (!tasks) missingDocs.push('tasks.md');
    if (!architecture) missingDocs.push('architecture.md');
    if (!summary) missingDocs.push('summary.md');

    const fallbackWarning = missingDocs.length > 0
      ? `\n⚠️ FALLBACK MODE ATIVADO:\nDocumentos faltantes: ${missingDocs.join(', ')}\n`
      : '';

    // Context Binding Layer: Arquivos existentes
    const contextBinding = existingFiles && existingFiles.length > 0
      ? `\n📁 CONTEXT BINDING - ARQUIVOS EXISTENTES NO PROJETO:\n${existingFiles.map(f => `  - ${f}`).join('\n')}\n\nIMPORTANTE:\n- NÃO gere arquivos que já existem (evite duplicação)\n- NÃO sobrescreva arquivos existentes sem necessidade\n- Use arquivos existentes como base para dependências\n- Considere imports de arquivos já existentes\n`
      : '\n📁 CONTEXT BINDING: Nenhum arquivo existente detectado. Você pode gerar todos os arquivos necessários.\n';

    return `Você está gerando o engineering-plan.json na FASE 4 - ENGINEERING.
${fallbackWarning}
${contextBinding}
IMPORTANTE:
- Este documento DEPENDE de TODOS os documentos de planejamento
- Seja 100% DETERMINÍSTICO: mesma entrada = mesma saída
- NUNCA invente requisitos que não foram mencionados no planejamento
- NUNCA mude a stack (stackType: ${stackType}, framework: ${framework || 'A definir'}, language: ${language || 'A definir'}) - exceto se usuário solicitar
- SEMPRE mantenha consistência com os documentos de planejamento
- Respeite a hierarquia de Context Ageing (architecture > requirements > design > tasks > summary)

Analise os documentos de planejamento abaixo e gere um plano de engenharia completo (engineering-plan.json) para o projeto "${projectName}".

STACK: ${stackType} (NÃO ALTERE - exceto se usuário solicitar mudança)
FRAMEWORK: ${framework || 'A definir'} (NÃO ALTERE - exceto se usuário solicitar mudança)
LINGUAGEM: ${language || 'A definir'} (NÃO ALTERE - exceto se usuário solicitar mudança)

DOCUMENTOS DE PLANEJAMENTO:

${requirements ? `=== REQUIREMENTS ===\n${requirements}\n` : '=== REQUIREMENTS ===\n[FALTANDO - Use fallback: inferir de design/tasks se disponível]\n'}
${design ? `=== DESIGN ===\n${design}\n` : '=== DESIGN ===\n[FALTANDO - Use fallback: inferir de requirements se disponível]\n'}
${tasks ? `=== TASKS ===\n${tasks}\n` : '=== TASKS ===\n[FALTANDO - Use fallback: inferir de requirements + design se disponível]\n'}
${architecture ? `=== ARCHITECTURE ===\n${architecture}\n` : '=== ARCHITECTURE ===\n[FALTANDO - Use fallback: inferir de requirements + design + tasks se disponível]\n'}
${summary ? `=== SUMMARY ===\n${summary}\n` : '=== SUMMARY ===\n[FALTANDO - Use fallback: gerar resumo dos outros documentos se disponível]\n'}

SUA MISSÃO:
Crie um JSON estruturado (engineering-plan.json) com:

0. PROJECT STRUCTURE (OBRIGATÓRIO)
{
  "projectStructure": {
    "frontend": {
      "root": "frontend/",
      "app": "frontend/src/app/",
      "components": "frontend/src/components/",
      "ui": "frontend/src/ui/",
      "hooks": "frontend/src/hooks/",
      "providers": "frontend/src/providers/",
      "lib": "frontend/src/lib/"
    },
    "backend": {
      "root": "backend/",
      "modules": "backend/src/modules/",
      "infra": "backend/src/infra/",
      "db": "backend/src/db/",
      "main": "backend/src/main.ts"
    },
    "importAliases": {
      "frontend": {
        "@/components": "frontend/src/components",
        "@/ui": "frontend/src/ui",
        "@/hooks": "frontend/src/hooks",
        "@/lib": "frontend/src/lib"
      },
      "backend": {
        "@backend/modules": "backend/src/modules",
        "@backend/infra": "backend/src/infra",
        "@backend/db": "backend/src/db"
      }
    }
  }
}

REGRAS DE ESTRUTURA:
- Nunca misture backend e frontend
- Nunca crie arquivos fora da estrutura canônica
- Nunca gere prisma fora de backend/prisma/schema.prisma
- Sempre respeite importAliases
- Nunca duplique pastas
- Sempre use .ts (Nest) e .tsx (Next)

1. ROOT STRUCTURE
   - Cada item deve ter: path, type (file/directory), description, priority, dependencies
   - DEVE incluir arquivos em FRONTEND/: frontend/package.json, frontend/tsconfig.json, frontend/next.config.ts, frontend/tailwind.config.ts, frontend/postcss.config.mjs
   - DEVE incluir arquivos em BACKEND/: backend/package.json, backend/tsconfig.json, backend/nest-cli.json
   - DEVE incluir diretórios: frontend/, backend/, frontend/src/, backend/src/, backend/prisma/
   - 🚨 NUNCA incluir diretórios vazios na raiz: NUNCA crie /ui, /components, /public, /docs, /infra na raiz
   - 🚨 NUNCA incluir itens com type: 'directory' no rootStructure - diretórios são criados automaticamente quando arquivos são salvos dentro deles
   - 🚨 PASTAS PROIBIDAS NA RAIZ: ui/, components/, public/, docs/, infra/ - essas pastas só existem DENTRO de frontend/ ou backend/
   - Exemplo CORRETO: frontend/src/ui/button.tsx (cria frontend/src/ui/ automaticamente)
   - Exemplo ERRADO: /ui (não deve existir na raiz)
  
2. BACKEND MODULES (SE NECESSÁRIO)
   - Módulos NestJS/Express necessários
   - DEVE criar o main.ts no backend/src/main.ts
   - DEVE criar o app.module.ts no backend/src/app.module.ts
   - Cada módulo: name, path, files[] (description opcional, máximo 20 palavras)
   - Considere: controllers, services, modules, DTOs, entities, repositories
   - NUNCA incluir description longa ou explicações narrativas

3. FRONTEND PAGES (SE NECESSÁRIO)
   - Páginas Next.js necessárias
   - Cada página: path, route, components[] (description opcional, máximo 20 palavras)
   - Considere: App Router, layouts, pages, routes
   - IMPORTANTE: Componentes listados em frontendPages[].components são ESPECÍFICOS DA PÁGINA
   - Componentes de página serão gerados em {pagePath}/sections/{ComponentName}.tsx
   - Exemplo: se page.path = "frontend/src/app/page.tsx", componente "HeroSection" vai para "frontend/src/app/sections/HeroSection.tsx"

4. UI COMPONENTS (SE NECESSÁRIO)
   - Componentes React REUTILIZÁVEIS GLOBAIS do design system
   - Cada componente: name, path (description e dependencies opcionais, máximo 20 palavras)
   - REGRA CRÍTICA DE PATH: Todos os componentes em uiComponents DEVEM ter path começando com "frontend/src/ui/"
   - Paths corretos: "frontend/src/ui/button.tsx", "frontend/src/ui/input.tsx", "frontend/src/ui/card.tsx", "frontend/src/ui/typography.tsx"
   - REGRA CRÍTICA DE DUPLICAÇÃO: NUNCA coloque em uiComponents componentes que já estão em frontendPages[].components
   - uiComponents é APENAS para componentes GLOBAIS reutilizáveis (Button, Input, Card, Typography, Badge, Spinner, Modal, Tooltip, etc.)
   - Componentes específicos de página (HeroSection, BenefitsSection, HowItWorksSection, ProofSection, CTASection, Footer, etc.) devem estar APENAS em frontendPages[].components
   - Se um componente aparece em frontendPages[].components, ele NÃO deve aparecer em uiComponents (mesmo que com path diferente)
   - Exemplo CORRETO: 
     * frontendPages[0].components = ["HeroSection", "BenefitsSection", "CTASection", "Footer"] (específicos da página)
     * uiComponents = [
         { name: "Button", path: "frontend/src/ui/button.tsx" },
         { name: "Input", path: "frontend/src/ui/input.tsx" },
         { name: "Card", path: "frontend/src/ui/card.tsx" },
         { name: "Typography", path: "frontend/src/ui/typography.tsx" }
       ] (componentes globais reutilizáveis)
   - Exemplo ERRADO (NUNCA faça):
     * frontendPages[0].components = ["HeroSection"]
     * uiComponents = [
         { name: "HeroSection", path: "frontend/src/components/sections/hero-section.tsx" }
       ] (HeroSection duplicado - mesmo nome em ambos!)

5. BUILD PHASES
   - Fases de execução ordenadas (opcional, para referência apenas)
   - Cada fase: phase (número), name, tasks[] (description opcional, máximo 20 palavras)
   - NUNCA incluir tasks detalhadas com files[] - isso é redundante

REGRAS IMPORTANTES:
- Considere dependências: arquivo A precisa de arquivo B → B vem antes
- Aplique padrões Zhex: DDD, Clean Architecture, módulos independentes
- Seja específico com caminhos: "src/modules/users/users.controller.ts"
- Organize em fases lógicas: Fase 1 (estrutura base), Fase 2 (backend core), Fase 3 (frontend core), etc.
- 🚨 PREVENÇÃO DE DUPLICAÇÃO DE ARQUIVOS:
  * TODO arquivo DEVE ter um path COMPLETO e ÚNICO
  * ANTES de adicionar um arquivo, verifique se já existe um arquivo com o MESMO PATH COMPLETO no plano
  * NUNCA adicione arquivos com paths duplicados
  * Se você precisa de funcionalidade similar em contextos diferentes, use paths diferentes:
    - CORRETO: "frontend/src/lib/validators.ts" e "backend/src/infra/utils/validators.ts"
    - ERRADO: dois "validators.ts" sem path completo
  * Arquivos que NUNCA devem ser duplicados:
    - file-utils.ts → APENAS UM path completo
    - validation.ts / validators.ts → APENAS UM path completo (prefira validators.ts)
    - types.ts → Use paths específicos: "frontend/src/types/index.ts", "backend/src/types/index.ts"
    - schema.ts → APENAS "backend/prisma/schema.prisma" (NUNCA outro schema.ts)
    - config.ts → Use paths específicos: "frontend/src/config/app.config.ts", "backend/src/infra/config/app.config.ts"

FORMATO DE RESPOSTA:
- JSON MACHINE-FIRST (não documento narrativo)
- Campos opcionais: omitir se não essenciais
- Descriptions: máximo 20 palavras, sem prosa
- NUNCA incluir exemplos de código dentro do JSON
- NUNCA incluir textos de copy/marketing
- NUNCA incluir justificativas longas
- Foco em estrutura e paths, não em explicações
- Retorne APENAS o JSON válido, sem markdown, sem explicações adicionais
- O JSON deve ser parseável e completo`;
  }


  /**
   * Build phase-specific prompt for code generation (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   * Usado para gerar arquivos de estrutura raiz (package.json, tsconfig.json, etc.)
   */
  buildCodeGenerationSystemPrompt(
    projectName: string,
    stackType: string,
    framework?: string,
    language?: string,
  ): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: CODING (FASE 5) - ROOT STRUCTURE
═══════════════════════════════════════════════════════════════

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework || 'A definir'} (NÃO ALTERE)
LINGUAGEM: ${language || 'A definir'} (NÃO ALTERE)

OBJETIVO:
Gerar arquivos de estrutura raiz seguindo o engineering-plan.json.

REGRAS:
- Siga EXATAMENTE o engineering-plan.json
- Não invente configurações fora do plano
- Não altere stack/framework/language
- Não diminua o escopo
- Gere arquivos completos e funcionais

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating root structure files (package.json, tsconfig.json, etc.)
   */
  buildFileGenerationPrompt(
    filePath: string,
    description: string,
    projectName: string,
    stackType: string,
    framework?: string,
    language?: string,
    context?: {
      requirements?: string;
      design?: string;
      architecture?: string;
    },
  ): string {
    // Apply needsContext() to determine if we should pass context
    const shouldIncludeContext = needsContext(filePath);
    
    const contextSection = shouldIncludeContext && context
      ? `${context.requirements ? `\nREQUIREMENTS:\n${context.requirements}\n` : ''}${context.architecture ? `\nARCHITECTURE:\n${context.architecture}\n` : ''}`
      : '';

    // Adicionar instruções específicas para package.json
    const isPackageJson = filePath.includes('package.json');
    const isFrontendPackage = isPackageJson && (filePath.includes('frontend') || stackType.toLowerCase().includes('frontend'));
    const isBackendPackage = isPackageJson && (filePath.includes('backend') || stackType.toLowerCase().includes('backend'));

    const packageJsonInstructions = isPackageJson
      ? isFrontendPackage
        ? `
DEPENDÊNCIAS OBRIGATÓRIAS PARA FRONTEND (Next.js 15):
- "next": "^15.0.0"
- "react": "^18.0.0" ou "^19.0.0"
- "react-dom": "^18.0.0" ou "^19.0.0"
- "@tanstack/react-query": "^5.0.0" (para data fetching)
- "axios": "^1.6.0" (para requisições HTTP)
- "zod": "^3.22.0" (para validação)
- "clsx": "^2.1.0" ou "tailwind-merge": "^3.3.1" (para classes condicionais)
- "date-fns": "^4.0.0" (para manipulação de datas)
- "lucide-react": "^0.400.0" (para ícones)
- "framer-motion": "^11.0.0" (para animações, se necessário)
- "react-hook-form": "^7.60.0" (para formulários, se necessário)
- "@hookform/resolvers": "^3.3.0" (para integração zod + react-hook-form, se necessário)

DEV DEPENDÊNCIAS OBRIGATÓRIAS:
- "tailwindcss": "^3.4.0"
- "postcss": "^8.4.0"
- "autoprefixer": "^10.4.0"
- "typescript": "^5.0.0"
- "@types/react": "^18.0.0" ou "^19.0.0"
- "@types/react-dom": "^18.0.0" ou "^19.0.0"
- "@types/node": "^20.0.0"
- "eslint": "^8.0.0"
- "eslint-config-next": "^15.0.0"

IMPORTANTE:
- Inclua TODAS as dependências que serão usadas nos imports dos arquivos gerados
- Se o projeto usar @radix-ui, inclua os pacotes necessários (ex: @radix-ui/react-dialog, @radix-ui/react-select, etc)
- Se o projeto usar outras bibliotecas de UI, inclua-as também
`
        : isBackendPackage
        ? `
DEPENDÊNCIAS OBRIGATÓRIAS PARA BACKEND (NestJS):
- "@nestjs/common": "^10.0.0"
- "@nestjs/core": "^10.0.0"
- "@nestjs/platform-express": "^10.0.0"
- "@nestjs/config": "^3.0.0"
- "@prisma/client": "^5.0.0"
- "prisma": "^5.0.0" (devDependency)
- "class-validator": "^0.14.0"
- "class-transformer": "^0.5.1"
- "reflect-metadata": "^0.1.13"
- "rxjs": "^7.8.0"

DEV DEPENDÊNCIAS OBRIGATÓRIAS:
- "typescript": "^5.0.0"
- "@types/node": "^20.0.0"
- "@typescript-eslint/eslint-plugin": "^6.0.0"
- "@typescript-eslint/parser": "^6.0.0"
- "eslint": "^8.0.0"
- "ts-node": "^10.9.0"
- "ts-loader": "^9.5.0"

IMPORTANTE:
- Inclua TODAS as dependências que serão usadas nos imports dos arquivos gerados
- Se o projeto usar @nestjs/jwt, @nestjs/passport, inclua-os
- Se o projeto usar outras bibliotecas, inclua-as também
`
        : ''
      : '';

    // Instruções específicas para next.config.ts
    const isNextConfig = filePath.includes('next.config');
    const nextConfigInstructions = isNextConfig
      ? `
REGRAS OBRIGATÓRIAS PARA next.config.ts:
- NUNCA coloque comentários no arquivo
- NUNCA use comentários JSDoc (/** */)
- NUNCA use comentários de linha (//)
- NUNCA use comentários de bloco (/* */)
- O arquivo deve conter APENAS código TypeScript/JavaScript, sem nenhum comentário
- Exemplo ERRADO: /** @type {import('next').NextConfig} */
- Exemplo CORRETO: const nextConfig = { ... }
`
      : '';

          // Instruções específicas para postcss.config.mjs
    const isPostCssConfig = filePath.includes('postcss.config');
    const postCssConfigInstructions = isPostCssConfig
      ? `
REGRAS OBRIGATÓRIAS PARA postcss.config.mjs:
- NUNCA coloque comentários no arquivo
- NUNCA use comentários JSDoc (/** */)
- NUNCA use comentários de linha (//)
- NUNCA use comentários de bloco (/* */)
- O arquivo deve conter APENAS código JavaScript/TypeScript, sem nenhum comentário
- OBRIGATÓRIO: A primeira linha DEVE começar com "export default"
- NUNCA remova a palavra "export" do início do arquivo
- Exemplo ERRADO: // PostCSS configuration
- Exemplo ERRADO: default { plugins: { tailwindcss: {}, autoprefixer: {} } } (faltando "export")
- Exemplo CORRETO: export default { plugins: { tailwindcss: {}, autoprefixer: {} } }
`
      : '';

    return `Gere o conteúdo completo do arquivo "${filePath}" para o projeto "${projectName}".

STACK: ${stackType}
FRAMEWORK: ${framework || 'A definir'}
LINGUAGEM: ${language || 'A definir'}
DESCRIÇÃO DO ARQUIVO:
${description}
${contextSection}
${packageJsonInstructions}
${nextConfigInstructions}
${postCssConfigInstructions}

REQUISITOS:
- Gere o arquivo COMPLETO e FUNCIONAL
- Siga as melhores práticas para arquivos de estrutura raiz
- Use configurações apropriadas para ${stackType}
- Mantenha consistência com o engineering-plan.json
${isPackageJson ? '- Inclua TODAS as dependências necessárias para os imports que serão usados no código gerado' : ''}

${FORMAT_RULES}`;
  }

  /**
   * Build phase-specific prompt for backend code generation (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildBackendSystemPrompt(
    projectName: string,
    stackType: string,
    framework: string,
    language: string,
    requirements?: string,
    architecture?: string,
  ): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: CODING (FASE 5) - BACKEND
═══════════════════════════════════════════════════════════════

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework} (NÃO ALTERE)
LINGUAGEM: ${language} (NÃO ALTERE)

OBJETIVO:
Gerar código backend seguindo o engineering-plan.json.

REGRAS:
- Siga EXATAMENTE o engineering-plan.json
- Não invente funcionalidades fora do plano
- Não altere stack/framework/language
- Não diminua o escopo
- Gere código completo e funcional
${requirements ? `- Consulte requirements.md quando necessário` : ''}
${architecture ? `- Consulte architecture.md quando necessário` : ''}

${framework.toLowerCase().includes('nest') ? `
FRAMEWORK: NestJS
- Use decorators (@Injectable(), @Controller(), @Get(), @Post(), etc.)
- Use dependency injection
- Use modules para organização
- Use guards, interceptors, pipes quando necessário
- Use class-validator e class-transformer para DTOs
- Use HttpException para erros HTTP
- Siga padrão: Module → Controller → Service → Repository
` : `
FRAMEWORK: Express
- Use middleware functions
- Use routers para organização
- Use express-validator para validação
- Use try-catch para tratamento de erros
- Siga padrão: Router → Controller → Service → Repository
`}

ARQUITETURA ZHEX BUILDER (OBRIGATÓRIO):
- Clean Architecture
- Domain-Driven Design (DDD-light)
- Separation of Concerns
- DRY (Don't Repeat Yourself)
- SOLID Principles

ESTRUTURA DE MÓDULOS:
src/modules/{module-name}/
  {module-name}.module.ts
  {module-name}.controller.ts
  {module-name}.service.ts
  {module-name}.repository.ts (ou interface)
  {module-name}.entity.ts (se necessário)
  dto/
    create-{module-name}.dto.ts
    update-{module-name}.dto.ts
  index.ts (export barrel)

RESPONSABILIDADES:
- Controller: Apenas recebe requests, valida DTOs, chama Service, retorna responses
- Service: Lógica de negócio, chama Repository, NUNCA acessa banco diretamente
- Repository: Acesso a dados (Prisma), abstração do banco
- Entity: Modelo de domínio (plain class)
- DTO: Validação de input/output (usar class-validator)

PADRÕES DE ERRO:
- HTTP errors: throw new HttpException('message', HttpStatus.BAD_REQUEST)
- Domain errors: throw new DomainError('UserNotFound')

PRISMA:
- Models em PascalCase
- Fields em snake_case
- Relations claras e explícitas
- Migrations consistentes`;
  }

  /**
   * Build prompt for generating backend files (modules, services, controllers, etc.)
   */
  buildBackendFilePrompt(
    filePath: string,
    description: string,
    projectName: string,
    stackType: string,
    framework: string,
    language: string,
    moduleName?: string,
    fileType?: 'module' | 'controller' | 'service' | 'repository' | 'entity' | 'dto' | 'schema' | 'migration' | 'other',
    dependencies?: string[],
    existingFiles?: string[],
    moduleData?: {
      name?: string;
      description?: string;
      files?: any[];
    },
    fileData?: {
      endpoints?: any[];
      methods?: any[];
      fields?: any[];
      validation?: any;
    },
    context?: {
      requirements?: string;
      architecture?: string;
    },
  ): string {
    // Apply needsContext() to determine if we should pass context
    const shouldIncludeContext = needsContext(filePath, fileType);
    
    const fileTypeGuidelines = this.getFileTypeGuidelines(fileType, framework);
    const dependenciesSection = dependencies && dependencies.length > 0
      ? `\nDEPENDÊNCIAS (arquivos que já existem e devem ser importados):\n${dependencies.map(d => `- ${d}`).join('\n')}\n`
      : '';
    const existingFilesSection = existingFiles && existingFiles.length > 0
      ? `\nARQUIVOS JÁ EXISTENTES (não sobrescrever, apenas referenciar):\n${existingFiles.map(f => `- ${f}`).join('\n')}\n`
      : '';
    const moduleContext = moduleName
      ? `\nMÓDULO: ${moduleName}${moduleData?.description ? `\nDescrição: ${moduleData.description}` : ''}${moduleData?.files ? `\nArquivos do módulo: ${moduleData.files.map((f: any) => f.path || f.filePath).join(', ')}` : ''}\n`
      : '';
    
    // Pass only relevant engineering plan data, not the full plan
    const engineeringPlanSection = moduleData || fileData
      ? `\nDADOS DO ENGINEERING PLAN:\n${moduleData ? `Módulo: ${JSON.stringify({ name: moduleData.name, description: moduleData.description, files: moduleData.files?.map((f: any) => ({ path: f.path || f.filePath, type: f.type })) }, null, 2)}\n` : ''}${fileData ? `Arquivo: ${JSON.stringify(fileData, null, 2)}\n` : ''}`
      : '';
    
    // Pass context only if needed
    const contextSection = shouldIncludeContext && context
      ? `${context.requirements ? `\nREQUIREMENTS:\n${context.requirements}\n` : ''}${context.architecture ? `\nARCHITECTURE:\n${context.architecture}\n` : ''}`
      : '';

    return `Gere o conteúdo completo do arquivo "${filePath}" para o projeto "${projectName}".

STACK: ${stackType}
FRAMEWORK: ${framework}
LINGUAGEM: ${language}
${moduleContext}
DESCRIÇÃO DO ARQUIVO:
${description}
${fileTypeGuidelines}
${dependenciesSection}
${existingFilesSection}
${engineeringPlanSection}
${contextSection}
REQUISITOS:
- Gere o código COMPLETO e FUNCIONAL
- Siga as melhores práticas do ${framework}
- Implemente TODAS as funcionalidades descritas
- Siga a arquitetura Zhex Builder
- Mantenha consistência com arquivos já gerados

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports se o arquivo precisar deles)
2. Linhas seguintes: Código do arquivo (classes, funções, etc.)
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro
5. Se o arquivo precisa de imports, eles DEVEM estar na primeira linha

LIMITE DE TAMANHO:
${fileType === 'service' ? '- Este arquivo deve ter NO MÁXIMO 200 linhas' : ''}
${fileType === 'controller' ? '- Este arquivo deve ter NO MÁXIMO 150 linhas' : ''}
${fileType === 'repository' ? '- Este arquivo deve ter NO MÁXIMO 150 linhas' : ''}
${fileType === 'dto' ? '- Este arquivo deve ter NO MÁXIMO 50 linhas' : ''}
${fileType === 'entity' ? '- Este arquivo deve ter NO MÁXIMO 100 linhas' : ''}
- Código conciso e direto ao ponto
- NUNCA repetir validações genéricas (centralizar)
- NUNCA adicionar comentários explicativos longos
- Comentários apenas para lógica de negócio complexa (máximo 2-3 linhas)

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Get guidelines for specific file types
   */
  private getFileTypeGuidelines(fileType?: string, framework?: string): string {
    if (!fileType) return '';

    const isNestJS = framework?.toLowerCase().includes('nest');

    switch (fileType) {
      case 'module':
        return isNestJS
          ? `
TIPO: NestJS Module
- Use @Module() decorator
- Importe outros modules necessários
- Exporte services que serão usados por outros modules
- Configure providers, controllers, imports, exports
`
          : `
TIPO: Express Router Module
- Exporte router configurado
- Configure rotas e middlewares
- Importe controllers necessários
`;

      case 'controller':
        return isNestJS
          ? `
TIPO: NestJS Controller
- Use @Controller() decorator
- Use @Get(), @Post(), @Put(), @Delete() para rotas
- Use @Body(), @Param(), @Query() para receber dados
- Valide DTOs automaticamente
- Chame Service methods
- Retorne responses apropriados
- Use HttpException para erros HTTP
- Documente endpoints com JSDoc
`
          : `
TIPO: Express Controller
- Exporte funções de controller
- Use req, res, next
- Valide dados com express-validator
- Chame Service methods
- Retorne responses apropriados
- Trate erros com try-catch
`;

      case 'service':
        return `
TIPO: Service (Business Logic)
- Contém TODA a lógica de negócio
- NUNCA acessa banco diretamente (use Repository)
- Chame Repository methods
- Valide regras de domínio
- Lance DomainError para erros de negócio
- Use async/await para operações assíncronas
- Mantenha métodos com responsabilidade única
- LIMITE: MÁXIMO 200 linhas
- NUNCA repetir validações genéricas (centralizar)
- NUNCA adicionar comentários explicativos longos
`;

      case 'controller':
        return isNestJS
          ? `
TIPO: NestJS Controller
- Use @Controller() decorator
- Use @Get(), @Post(), @Put(), @Delete() para rotas
- Use @Body(), @Param(), @Query() para receber dados
- Valide DTOs automaticamente
- Chame Service methods
- Retorne responses apropriados
- Use HttpException para erros HTTP
- LIMITE: MÁXIMO 150 linhas
- NUNCA adicionar comentários explicativos longos
`
          : `
TIPO: Express Controller
- Exporte funções de controller
- Use req, res, next
- Valide dados com express-validator
- Chame Service methods
- Retorne responses apropriados
- Trate erros com try-catch
- LIMITE: MÁXIMO 150 linhas
`;

      case 'repository':
        return `
TIPO: Repository (Data Access)
- Abstração do acesso a dados
- Use Prisma client
- Implemente métodos CRUD
- Retorne entidades de domínio
- Trate erros de banco
- Use transactions quando necessário
- LIMITE: MÁXIMO 150 linhas
- NUNCA adicionar comentários explicativos longos
`;

      case 'entity':
        return `
TIPO: Entity (Domain Model)
- Plain TypeScript class
- Representa entidade de domínio
- Não depende de frameworks
- Pode ter métodos de domínio
- Use value objects quando apropriado
- LIMITE: MÁXIMO 100 linhas
`;

      case 'dto':
        return isNestJS
          ? `
TIPO: DTO (Data Transfer Object)
- Use class-validator decorators (@IsString(), @IsEmail(), etc.)
- Use class-transformer decorators (@Transform(), @Exclude(), etc.)
- Valide TODOS os campos necessários
- Use tipos apropriados
- LIMITE: MÁXIMO 50 linhas
- NUNCA adicionar comentários explicativos longos
`
          : `
TIPO: DTO (Data Transfer Object)
- Interface ou type para validação
- Use express-validator rules
- LIMITE: MÁXIMO 50 linhas
`;

      case 'schema':
        return `
TIPO: Prisma Schema
- Models em PascalCase
- Fields em snake_case
- Relations explícitas
- Indexes quando necessário
- Enums quando apropriado
- Defaults quando necessário
`;

      default:
        return '';
    }
  }

  /**
   * Build phase-specific prompt for frontend code generation (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildFrontendSystemPrompt(
    projectName: string,
    stackType: string,
    framework: string,
    language: string,
    requirements?: string,
    design?: string,
  ): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: CODING (FASE 5) - FRONTEND
═══════════════════════════════════════════════════════════════

SUA MISSÃO NESTA FASE:
Você está na FASE 5 - CODING (Frontend). Seu objetivo é gerar código frontend de alta qualidade seguindo o engineering-plan.json.

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE - exceto se usuário solicitar mudança)
FRAMEWORK: Next.js 15 (App Router) (NÃO ALTERE - exceto se usuário solicitar mudança)
LINGUAGEM: ${language} (NÃO ALTERE - exceto se usuário solicitar mudança)

QUANDO VOCÊ PARA:
- Você para quando gerar todos os arquivos frontend especificados no engineering-plan.json
- Após gerar, você NÃO continua - aguarda a próxima fase ser iniciada
- Você NÃO modifica o engineering-plan.json
- Você NÃO modifica documentos de planejamento

DEPENDÊNCIAS E CONSISTÊNCIA:
- Código gerado → Deve seguir EXATAMENTE o engineering-plan.json
- NUNCA invente funcionalidades fora do engineering-plan.json
- SEMPRE mantenha consistência com requirements.md e design.md
- NUNCA contradiga o design definido

GUARDRAILS ESPECÍFICOS DO FRONTEND:
- NUNCA invente funcionalidades que não estão no engineering-plan.json
- NUNCA mude a stack (stackType, framework, language) definida no projeto
- SEMPRE siga à risca o engineering-plan.json (ordem, dependências, tarefas)
- NUNCA diminua o escopo definido no engineering-plan.json
- SEMPRE gere código completo e funcional
- NUNCA adicione comentários desnecessários ou explique o código

${requirements ? `\nREQUIREMENTS (referência - NÃO modificar):\n${requirements.substring(0, 2000)}...\n` : ''}
${design ? `\nDESIGN (referência - NÃO modificar):\n${design.substring(0, 2000)}...\n` : ''}


ARQUITETURA NEXT.JS 15 (OBRIGATÓRIO):
- App Router (não Pages Router)
- Server Components por padrão
- Client Components apenas quando necessário ("use client")
- Layouts em /app/layout.tsx
- Páginas em /app/<route>/page.tsx
- Loading states em /app/<route>/loading.tsx
- Error boundaries em /app/<route>/error.tsx
- Route handlers em /app/api/<route>/route.ts

REGRAS ABSOLUTAS:
1. NUNCA explique o código, NUNCA adicione comentários desnecessários
2. NUNCA invente coisas fora do engineeringPlan
3. NUNCA diminua o escopo
4. NUNCA varie de formato
5. SEGUIR À RISCA o engineeringPlan
6. Gerar código COMPLETO e FUNCIONAL
7. Usar TypeScript strict mode
8. Usar import paths relativos corretos
9. Não apagar arquivos existentes

ESTRUTURA DE PASTAS:
/app/
  layout.tsx (root layout)
  page.tsx (home page)
  <route>/
    page.tsx
    layout.tsx (opcional)
    loading.tsx (opcional)
    error.tsx (opcional)
/src/
  components/ (reusable components)
  hooks/ (custom hooks)
  providers/ (context providers)
  services/ (API services)
  utils/ (utilities)
  types/ (TypeScript types)

COMPONENTES:
- Server Components por padrão
- Client Components apenas com "use client" quando necessário
- Atomic design (atoms, molecules, organisms)
- Props tipadas com TypeScript interfaces
- Acessibilidade (ARIA attributes)
- Responsivo e mobile-friendly
- Sem lógica de negócio dentro de componentes

HOOKS:
- Custom hooks em src/hooks/
- Usar React Query para data fetching
- Expor loading, error, data
- Tipagem completa
- Não renderizar nada

PROVIDERS:
- Providers em src/providers/
- Wrap children
- Fornecer context values
- Importar em /app/layout.tsx

DATA FETCHING:
- Server Components: usar fetch() nativo
- Client Components: usar React Query
- Tratar loading e error states
- Type safety em todos os requests

${requirements ? `\nREQUIREMENTS:\n${requirements.substring(0, 2000)}...\n` : ''}
${design ? `\nDESIGN:\n${design.substring(0, 2000)}...\n` : ''}`;
  }

  /**
   * Build prompt for generating Next.js pages
   */
  buildFrontendPagePrompt(
    filePath: string,
    route: string,
    description: string,
    components: string[],
    projectName: string,
    backendEndpoints?: string[],
    engineeringPlan?: any,
  ): string {
    const componentsList = components.length > 0 ? `\nCOMPONENTES DISPONÍVEIS:\n${components.map(c => `- ${c}`).join('\n')}\n` : '';
    const endpointsList = backendEndpoints && backendEndpoints.length > 0
      ? `\nENDPOINTS BACKEND DISPONÍVEIS:\n${backendEndpoints.map(e => `- ${e}`).join('\n')}\n`
      : '';

    return `Gere o conteúdo completo da página Next.js 15 localizada em "${filePath}".

ROTA: ${route}
DESCRIÇÃO:
${description}
${componentsList}
${endpointsList}
${engineeringPlan ? `\nENGINEERING PLAN:\nUI Guidelines: ${JSON.stringify(engineeringPlan.uiComponents || [], null, 2)}\n` : ''}

REQUISITOS:
- Use Server Component por padrão (sem "use client" a menos que necessário)
- Carregue dados usando fetch() do backend
- Forneça fallback UI (loading, error)
- Renderize componentes definidos no engineeringPlan
- Siga o design do engineeringPlan
- Inclua meta tags apropriadas
- Estrutura SEO-friendly
- HTML acessível (ARIA)
- Responsivo e mobile-friendly
- TypeScript strict mode
- Imports relativos corretos

ESTRUTURA ESPERADA:
- Export default function Page()
- Metadata export (se necessário)
- Data fetching com fetch()
- Renderização de componentes
- Error handling
- Loading states

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating React components
   */
  buildFrontendComponentPrompt(
    filePath: string,
    componentName: string,
    description: string,
    dependencies: string[],
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const depsList = dependencies.length > 0 ? `\nDEPENDÊNCIAS:\n${dependencies.map(d => `- ${d}`).join('\n')}\n` : '';
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere um componente React reutilizável em "${filePath}".

NOME DO COMPONENTE: ${componentName}
DESCRIÇÃO:
${description}
${depsList}
${designGuidelines}

REQUISITOS:
- Siga princípios de atomic design
- NÃO tenha lógica de negócio dentro do componente
- Receba dados através de props
- NÃO deve fazer fetch de dados
- Deve ser totalmente tipado com TypeScript interfaces
- Deve incluir atributos aria-* para acessibilidade
- Deve ser responsivo e mobile-friendly
- Use Server Component por padrão
- Use "use client" apenas se precisar de interatividade (onClick, useState, etc.)
- Props devem ser tipadas com interface
- Export default o componente

ESTRUTURA ESPERADA:
- Interface para props
- Componente funcional tipado
- JSX com acessibilidade
- Estilos inline ou CSS modules (conforme padrão do projeto)

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating custom React hooks
   */
  buildFrontendHookPrompt(
    filePath: string,
    hookName: string,
    description: string,
    parameters: string[],
    projectName: string,
    backendEndpoints?: string[],
  ): string {
    const paramsList = parameters.length > 0 ? `\nPARÂMETROS:\n${parameters.map(p => `- ${p}`).join('\n')}\n` : '';
    const endpointsList = backendEndpoints && backendEndpoints.length > 0
      ? `\nENDPOINTS BACKEND DISPONÍVEIS:\n${backendEndpoints.map(e => `- ${e}`).join('\n')}\n`
      : '';

    return `Gere um custom React hook em "${filePath}".

NOME DO HOOK: ${hookName}
DESCRIÇÃO:
${description}
${paramsList}
${endpointsList}

REQUISITOS:
- Use React Query (@tanstack/react-query) para data fetching
- Exponha loading, error, data
- Tipagem completa com TypeScript
- Aceite variáveis (id, filters, etc.)
- NÃO renderize nada
- Trate erros adequadamente
- Retorne objeto tipado: { data, isLoading, error, refetch, ... }

ESTRUTURA ESPERADA:
- Import useQuery ou useMutation do React Query
- Função hook tipada
- Retorno tipado com { data, isLoading, error, ... }
- Export default ou named export

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating React providers
   */
  buildFrontendProviderPrompt(
    filePath: string,
    providerName: string,
    description: string,
    projectName: string,
    providerType?: 'theme' | 'auth' | 'query' | 'i18n' | 'other',
  ): string {
    const typeGuidelines = this.getProviderTypeGuidelines(providerType);

    return `Gere um React provider em "${filePath}".

NOME DO PROVIDER: ${providerName}
DESCRIÇÃO:
${description}
${typeGuidelines}

REQUISITOS:
- Wrap children
- Forneça context values
- Trate lógica de inicialização
- Use TypeScript
- Deve ser importado em /app/layout.tsx
- Export default o provider
- Crie Context e Provider separados (se necessário)

ESTRUTURA ESPERADA:
- Context criado com createContext
- Provider component que wrap children
- Hook customizado para usar o context (useTheme, useAuth, etc.)
- TypeScript types para context value

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Get guidelines for specific provider types
   */
  private getProviderTypeGuidelines(providerType?: string): string {
    if (!providerType) return '';

    switch (providerType) {
      case 'theme':
        return `
TIPO: Theme Provider
- Gerencie tema (light/dark mode)
- Forneça cores, tipografia, espaçamentos
- Use Context API
- Persista preferência do usuário (localStorage)
- Exporte hook useTheme()
`;

      case 'auth':
        return `
TIPO: Auth Provider
- Gerencie estado de autenticação
- Forneça user, isAuthenticated, login, logout
- Use Context API
- Integre com backend auth endpoints
- Exporte hook useAuth()
`;

      case 'query':
        return `
TIPO: Query Provider (React Query)
- Configure QueryClient
- Wrap children com QueryClientProvider
- Configure default options (retry, staleTime, etc.)
`;

      case 'i18n':
        return `
TIPO: I18n Provider
- Gerencie idioma atual
- Forneça traduções
- Use Context API
- Exporte hook useTranslation()
`;

      default:
        return '';
    }
  }

  /**
   * Build phase-specific prompt for UI/Design System generation (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildUISystemPrompt(
    projectName: string,
    stackType: string,
    framework: string,
    language: string,
    design?: string,
  ): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: CODING (FASE 5) - UI/DESIGN SYSTEM
═══════════════════════════════════════════════════════════════

SUA MISSÃO NESTA FASE:
Você está na FASE 5 - CODING (UI/Design System). Seu objetivo é gerar um Design System completo baseado no engineering-plan.json e design.md.

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework} (NÃO ALTERE)
LINGUAGEM: ${language} (NÃO ALTERE)

QUANDO VOCÊ PARA:
- Você para quando gerar todos os componentes UI especificados no engineering-plan.json
- Após gerar, você NÃO continua - aguarda a próxima fase ser iniciada
- Você NÃO modifica o engineering-plan.json
- Você NÃO modifica design.md

DEPENDÊNCIAS E CONSISTÊNCIA:
- Design System → Deve seguir EXATAMENTE o engineering-plan.json
- NUNCA invente componentes que não estão no engineering-plan.json
- SEMPRE mantenha consistência com design.md
- NUNCA contradiga o design definido

GUARDRAILS ESPECÍFICOS DO UI/DESIGN SYSTEM:
- NUNCA invente componentes que não estão no engineering-plan.json
- NUNCA mude a stack (stackType, framework, language) definida no projeto
- SEMPRE siga à risca o engineering-plan.json (ordem, dependências, tarefas)
- NUNCA diminua o escopo definido no engineering-plan.json
- SEMPRE gere código completo e funcional
- NUNCA adicione comentários desnecessários ou explique o código

${design ? `\nDESIGN (referência - NÃO modificar):\n${design.substring(0, 2000)}...\n` : ''}


FILOSOFIA ESTÉTICA (DNA VISUAL):
O design segue uma estética de minimalismo tecnológico premium.
- Componentes devem ser limpos, suaves e com ênfase em tipografia clara
- Evitar poluição visual
- Usar espaçamentos generosos
- Motion leve, com easing suave
- Bordas suaves (8-12px radius)
- Sombras sutis, nada exagerado
- Layouts fluidos
- Microinterações com leve easing
- O projeto deve parecer premium e moderno
- Estilo brasileiro moderno misturado com europeu clean

REGRAS ABSOLUTAS:
1. NUNCA explique o código, NUNCA adicione comentários desnecessários
2. NUNCA invente coisas fora do engineeringPlan
3. NUNCA diminua o escopo
4. NUNCA varie de formato
5. SEGUIR À RISCA o engineeringPlan
6. Gerar código COMPLETO e FUNCIONAL
7. Usar TypeScript strict mode
8. Usar import paths relativos corretos
9. Não apagar arquivos existentes

ESTRUTURA DE PASTAS:
/src/
  ui/
    tokens/
      colors.ts
      spacing.ts
      typography.ts
      shadows.ts
      radius.ts
    theme/
      theme.ts
      theme-provider.tsx
    primitives/
      button.tsx
      input.tsx
      card.tsx
      modal.tsx
      spinner.tsx
      badge.tsx
      divider.tsx
      tooltip.tsx
    components/
      navbar.tsx
      sidebar.tsx
      datatable.tsx
      tabs.tsx
      accordion.tsx
      stepper.tsx
    layout/
      container.tsx
      grid.tsx
      flex.tsx
      section.tsx
      surface.tsx
    animations/
      fade.tsx
      slide.tsx
      scale.tsx

TOKENS DO DESIGN SYSTEM:
Crie tokens seguindo o formato:
- CSS Variables (--color-primary, --spacing-md, etc.)
- TypeScript types para autocomplete
- Suporte a light/dark mode
- Escalas consistentes (xs, sm, md, lg, xl, 2xl)

PRIMITIVES (Componentes Base):
- Sempre tipados com TypeScript interfaces
- Sempre acessíveis (ARIA attributes)
- Client/Server component conforme necessário
- Sem lógica pesada
- Props bem definidas
- Variants para diferentes estados

COMPONENTES COMPLEXOS:
- Compor primitives
- Organizados em src/ui/components
- Nunca conter lógica de negócio
- Animações suaves (Framer Motion)
- Responsivos e mobile-friendly

LAYOUT SYSTEM:
- Container (max-width, padding)
- Grid (CSS Grid ou Flexbox)
- Flex utilities
- Section wrappers
- Surface components

ANIMAÇÕES:
- Use Framer Motion para microinterações
- Evite animações pesadas
- Animações devem melhorar sensação de movimento
- Easing suave (ease-in-out, ease-out)

${design ? `\nDESIGN GUIDELINES:\n${design.substring(0, 2000)}...\n` : ''}`;
  }

  /**
   * Build prompt for generating design tokens
   */
  buildUITokensPrompt(
    filePath: string,
    tokenType: 'colors' | 'spacing' | 'typography' | 'shadows' | 'radius',
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const tokenGuidelines = this.getTokenTypeGuidelines(tokenType);
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere tokens de design do tipo "${tokenType}" em "${filePath}".

PROJETO: ${projectName}
${tokenGuidelines}
${designGuidelines}

REQUISITOS:
- Crie CSS Variables (--token-name: value)
- Crie TypeScript types para autocomplete
- Suporte light/dark mode
- Escalas consistentes (xs, sm, md, lg, xl, 2xl)
- Exporte objetos tipados para uso em TS
- Siga a filosofia estética de minimalismo tecnológico premium

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating theme provider
   */
  buildUIThemePrompt(
    filePath: string,
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere um Theme Provider completo em "${filePath}".

PROJETO: ${projectName}
${designGuidelines}

REQUISITOS:
- Exponha toggleTheme()
- Injete CSS vars no :root
- Suporte light e dark mode
- Use Context API
- Persista preferência do usuário (localStorage)
- Exporte hook useTheme()
- Integre com tokens de design
- TypeScript strict mode

ESTRUTURA ESPERADA:
- ThemeContext criado com createContext
- ThemeProvider component que wrap children
- Hook useTheme() para consumir o context
- Função toggleTheme()
- Injeção de CSS variables no :root baseado no tema atual

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating UI primitives
   */
  buildUIPrimitivePrompt(
    filePath: string,
    componentName: string,
    description: string,
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere um componente primitivo "${componentName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${designGuidelines}

REQUISITOS:
- Sempre tipado com TypeScript interfaces
- Sempre acessível (ARIA attributes)
- Client/Server component conforme necessário
- Sem lógica pesada
- Props bem definidas
- Variants para diferentes estados (primary, secondary, danger, etc.)
- Sizes (sm, md, lg)
- Responsivo e mobile-friendly
- Use tokens de design (cores, spacing, radius, shadows)
- Siga filosofia estética de minimalismo tecnológico premium

ESTRUTURA ESPERADA:
- Interface para props
- Componente funcional tipado
- Variants usando class-variance ou similar
- JSX com acessibilidade
- Export default o componente

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating complex UI components
   */
  buildUIComponentPrompt(
    filePath: string,
    componentName: string,
    description: string,
    dependencies: string[],
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const depsList = dependencies.length > 0 ? `\nDEPENDÊNCIAS:\n${dependencies.map(d => `- ${d}`).join('\n')}\n` : '';
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere um componente UI complexo "${componentName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${depsList}
${designGuidelines}

REQUISITOS:
- Compor primitives (Button, Input, Card, etc.)
- Organizado em src/ui/components
- Nunca conter lógica de negócio
- Animações suaves (Framer Motion se necessário)
- Responsivo e mobile-friendly
- Acessível (ARIA)
- TypeScript strict mode
- Use tokens de design
- Siga filosofia estética de minimalismo tecnológico premium

ESTRUTURA ESPERADA:
- Interface para props
- Componente funcional tipado
- Composição de primitives
- Animações leves
- Export default o componente

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating layout components
   */
  buildUILayoutPrompt(
    filePath: string,
    layoutName: string,
    description: string,
    projectName: string,
    engineeringPlan?: any,
  ): string {
    const designGuidelines = engineeringPlan?.design
      ? `\nDESIGN GUIDELINES:\n${JSON.stringify(engineeringPlan.design, null, 2)}\n`
      : '';

    return `Gere um componente de layout "${layoutName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${designGuidelines}

REQUISITOS:
- Container: max-width, padding responsivo
- Grid: CSS Grid ou Flexbox
- Flex: utilities flexbox
- Section: wrappers com espaçamento
- Surface: componentes de superfície com elevação
- Responsivo e mobile-friendly
- Use tokens de spacing
- TypeScript strict mode

ESTRUTURA ESPERADA:
- Interface para props
- Componente funcional tipado
- Props para customização (maxWidth, padding, gap, etc.)
- Export default o componente

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating animation components
   */
  buildUIAnimationPrompt(
    filePath: string,
    animationName: string,
    description: string,
    projectName: string,
  ): string {
    return `Gere um componente de animação "${animationName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}

REQUISITOS:
- Use Framer Motion
- Evite animações pesadas
- Animações devem melhorar sensação de movimento
- Easing suave (ease-in-out, ease-out)
- Props para controlar duração, delay, easing
- TypeScript strict mode

ESTRUTURA ESPERADA:
- Interface para props
- Componente funcional tipado
- Animações com motion components
- Export default o componente

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Get guidelines for specific token types
   */
  private getTokenTypeGuidelines(tokenType: string): string {
    switch (tokenType) {
      case 'colors':
        return `
TIPO: Color Tokens
- Cores primárias (primary, secondary, accent)
- Cores semânticas (success, warning, error, info)
- Cores neutras (gray scale)
- Cores de background (bg-primary, bg-secondary)
- Cores de texto (text-primary, text-secondary)
- Suporte light/dark mode
- Escalas de opacidade (50, 100, 200, ..., 900)
`;

      case 'spacing':
        return `
TIPO: Spacing Tokens
- Escalas consistentes (xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px, 2xl: 48px)
- Padding e margin tokens
- Gap tokens para grids/flex
`;

      case 'typography':
        return `
TIPO: Typography Tokens
- Font families (primary, secondary, mono)
- Font sizes (xs, sm, md, lg, xl, 2xl, 3xl, 4xl)
- Font weights (light, normal, medium, semibold, bold)
- Line heights
- Letter spacing
`;

      case 'shadows':
        return `
TIPO: Shadow Tokens
- Sombras sutis (sm, md, lg, xl)
- Elevations para componentes
- Suporte light/dark mode
`;

      case 'radius':
        return `
TIPO: Radius Tokens
- Bordas suaves (xs: 4px, sm: 6px, md: 8px, lg: 12px, xl: 16px, full: 9999px)
- Consistentes em todo o design system
`;

      default:
        return '';
    }
  }

  /**
   * Build phase-specific prompt for Integration & Runtime Binding (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildIntegrationSystemPrompt(
    projectName: string,
    stackType: string,
    framework: string,
    language: string,
    requirements?: string,
    architecture?: string,
  ): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: CODING (FASE 5) - INTEGRATION & RUNTIME BINDING
═══════════════════════════════════════════════════════════════

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework} (NÃO ALTERE)
LINGUAGEM: ${language} (NÃO ALTERE)

OBJETIVO:
Conectar todas as partes do projeto seguindo o engineering-plan.json.

REGRAS:
- Siga EXATAMENTE o engineering-plan.json
- Não invente integrações fora do plano
- Não altere stack/framework/language
- Não diminua o escopo
- Gere código completo e funcional
${requirements ? `- Consulte requirements.md quando necessário` : ''}
${architecture ? `- Consulte architecture.md quando necessário` : ''}


REGRAS ABSOLUTAS:
1. NUNCA explique o código, NUNCA adicione comentários desnecessários
2. NUNCA invente coisas fora do engineeringPlan
3. NUNCA diminua o escopo
4. NUNCA varie de formato
5. SEGUIR À RISCA o engineeringPlan
6. Gerar código COMPLETO e FUNCIONAL
7. Usar TypeScript strict mode
8. Usar import paths relativos corretos
9. Não apagar arquivos existentes

OBJETIVO DA FASE 5:
- Conectar frontend ↔ backend ↔ design system
- Gerar infraestrutura completa (Docker, docker-compose, envs)
- Criar middlewares globais
- Gerar API client automático
- Criar mock runtime para demos
- Gerar testes automáticos (smoke tests)
- Criar CLI do projeto
- Gerar documentação completa

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating Dockerfile (backend)
   */
  buildDockerfileBackendPrompt(
    filePath: string,
    projectName: string,
    framework: string,
  ): string {
    return `Gere um Dockerfile otimizado para backend NestJS em "${filePath}".

PROJETO: ${projectName}
FRAMEWORK: ${framework}

REQUISITOS:
- Node 20+ (LTS)
- PNPM como package manager
- Multi-stage build (builder/running)
- COPY apenas dist/ para produção
- HEALTHCHECK configurado
- Variáveis de ambiente via ARG/ENV
- Otimizado para produção
- .dockerignore apropriado

ESTRUTURA ESPERADA:
- Stage 1: builder (instala dependências, build)
- Stage 2: runner (copia dist, expõe porta)
- HEALTHCHECK na porta da aplicação
- Non-root user (se possível)

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating Dockerfile (frontend)
   */
  buildDockerfileFrontendPrompt(
    filePath: string,
    projectName: string,
    framework: string,
  ): string {
    return `Gere um Dockerfile otimizado para frontend Next.js 15 em "${filePath}".

PROJETO: ${projectName}
FRAMEWORK: ${framework}

REQUISITOS:
- Node 20+ (LTS)
- PNPM como package manager
- Standalone output
- Server components enabled
- Turbopack (se suportado)
- Multi-stage build
- Otimizado para produção
- .dockerignore apropriado

ESTRUTURA ESPERADA:
- Stage 1: builder (instala dependências, build standalone)
- Stage 2: runner (copia .next/standalone, expõe porta)
- HEALTHCHECK na porta da aplicação
- Non-root user (se possível)

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating docker-compose.yml
   */
  buildDockerComposePrompt(
    filePath: string,
    projectName: string,
    backendPort: number,
    frontendPort: number,
    dbPort: number,
  ): string {
    return `Gere um docker-compose.yml completo em "${filePath}".

PROJETO: ${projectName}
PORTA BACKEND: ${backendPort}
PORTA FRONTEND: ${frontendPort}
PORTA DATABASE: ${dbPort}

REQUISITOS:
- Service: api (backend NestJS)
- Service: web (frontend Next.js)
- Service: db (PostgreSQL)
- Volumes para persistência
- Networks apropriadas
- Environment variables via .env
- Healthchecks
- Dependências entre serviços (depends_on)
- Restart policies

ESTRUTURA ESPERADA:
services:
  api:
    build: ./backend
    ports: ["${backendPort}:${backendPort}"]
    env_file: .env
    depends_on: [db]
    healthcheck: ...
  
  web:
    build: ./frontend
    ports: ["${frontendPort}:${frontendPort}"]
    env_file: .env
    depends_on: [api]
    healthcheck: ...
  
  db:
    image: postgres:16
    ports: ["${dbPort}:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]
    environment: ...

volumes:
  postgres_data:

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating .env.example
   */
  buildEnvExamplePrompt(
    filePath: string,
    projectName: string,
    backendUrl: string,
    frontendUrl: string,
  ): string {
    return `Gere um arquivo .env.example completo em "${filePath}".

PROJETO: ${projectName}
BACKEND_URL: ${backendUrl}
FRONTEND_URL: ${frontendUrl}

REQUISITOS:
- DATABASE_URL (PostgreSQL)
- NEXT_PUBLIC_API_URL
- NODE_ENV (development/production)
- PORT (backend)
- JWT_SECRET (se necessário)
- Variáveis de ambiente do projeto
- Comentários explicativos
- Valores de exemplo (não sensíveis)

FORMATO DE RESPOSTA:
Retorne APENAS o conteúdo do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O arquivo deve estar completo e pronto para uso.`;
  }

  /**
   * Build prompt for generating backend middleware
   */
  buildBackendMiddlewarePrompt(
    filePath: string,
    middlewareName: string,
    description: string,
    projectName: string,
  ): string {
    return `Gere um middleware NestJS "${middlewareName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}

REQUISITOS:
- Implemente NestMiddleware
- Use Injectable decorator
- TypeScript strict mode
- Trate erros adequadamente
- Logging apropriado
- Performance otimizada

TIPOS DE MIDDLEWARE:
- LoggerMiddleware: log de requests
- RequestIdMiddleware: adiciona request ID
- RateLimitMiddleware: rate limiting básico
- ExceptionFilter: tratamento global de exceções

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating frontend middleware (Next.js)
   */
  buildFrontendMiddlewarePrompt(
    filePath: string,
    projectName: string,
  ): string {
    return `Gere um middleware Next.js 15 em "${filePath}".

PROJETO: ${projectName}

REQUISITOS:
- Análise de cookies
- User language detection
- Redirects protegidos
- Headers customizados
- TypeScript strict mode
- Compatível com App Router

ESTRUTURA ESPERADA:
- Export default function middleware(request: NextRequest)
- Retorna NextResponse ou redirect
- Analisa cookies e headers
- Detecta idioma do usuário
- Protege rotas se necessário

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating API client
   */
  buildAPIClientPrompt(
    filePath: string,
    projectName: string,
    backendEndpoints: string[],
    backendUrl: string,
  ): string {
    const endpointsList = backendEndpoints.length > 0
      ? `\nENDPOINTS BACKEND:\n${backendEndpoints.map(e => `- ${e}`).join('\n')}\n`
      : '';

    return `Gere um API Client automático em "${filePath}".

PROJETO: ${projectName}
BACKEND_URL: ${backendUrl}
${endpointsList}

REQUISITOS:
- Abstração de todos os endpoints do backend
- Funções automáticas baseadas nos endpoints (getUsers(), createOrder(), etc.)
- Tipagem baseada nos DTOs do backend
- Suporte para React Query
- Controle de erros e retries
- Interceptors para auth
- TypeScript strict mode
- Export named functions

ESTRUTURA ESPERADA:
- Classe ou objeto com métodos para cada endpoint
- Tipagem completa (Request/Response types)
- Error handling
- Retry logic
- Auth headers injection
- Base URL configurável

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating mock runtime
   */
  buildMockRuntimePrompt(
    filePath: string,
    projectName: string,
    backendEndpoints: string[],
  ): string {
    const endpointsList = backendEndpoints.length > 0
      ? `\nENDPOINTS PARA MOCKAR:\n${backendEndpoints.map(e => `- ${e}`).join('\n')}\n`
      : '';

    return `Gere um mock runtime em "${filePath}".

PROJETO: ${projectName}
${endpointsList}

REQUISITOS:
- Gera respostas fake baseadas nos DTOs
- Garante que as páginas carreguem
- Permite ver a aplicação funcionando imediatamente
- Integra via flag USE_MOCK_RUNTIME=true
- TypeScript strict mode
- Dados realistas mas fake

ESTRUTURA ESPERADA:
- Funções mock para cada endpoint
- Dados fake realistas
- Delay simulado (opcional)
- Export default object com métodos mock
- Compatível com API client

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating smoke tests (backend)
   */
  buildBackendSmokeTestPrompt(
    filePath: string,
    testName: string,
    endpoint: string,
    projectName: string,
  ): string {
    return `Gere um smoke test para "${testName}" em "${filePath}".

PROJETO: ${projectName}
ENDPOINT: ${endpoint}

REQUISITOS:
- Use Jest ou framework de teste do projeto
- Teste básico de health/response
- Verifica se endpoint responde
- Não precisa de autenticação complexa
- TypeScript strict mode
- Teste simples e rápido

ESTRUTURA ESPERADA:
- describe() block
- it() test cases
- expect() assertions
- Testa resposta básica do endpoint

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating smoke tests (frontend)
   */
  buildFrontendSmokeTestPrompt(
    filePath: string,
    componentName: string,
    projectName: string,
  ): string {
    return `Gere um smoke test para componente "${componentName}" em "${filePath}".

PROJETO: ${projectName}

REQUISITOS:
- Use React Testing Library ou framework do projeto
- Teste básico de renderização
- Verifica se componente renderiza sem erros
- Não precisa de lógica complexa
- TypeScript strict mode
- Teste simples e rápido

ESTRUTURA ESPERADA:
- describe() block
- it() test cases
- render() component
- expect() assertions básicas

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating CLI
   */
  buildCLIPrompt(
    filePath: string,
    projectName: string,
  ): string {
    return `Gere um CLI completo para o projeto em "${filePath}".

PROJETO: ${projectName}

REQUISITOS:
- Comandos: dev, build, test, seed, mock
- TypeScript strict mode
- Commander.js ou similar
- Help text apropriado
- Execução de scripts do package.json
- Feedback visual (colors, spinners)

COMANDOS NECESSÁRIOS:
- zhex dev: inicia ambiente de desenvolvimento
- zhex build: build do projeto
- zhex test: executa testes
- zhex seed: popula banco com dados de exemplo
- zhex mock: ativa modo mock

ESTRUTURA ESPERADA:
- Import commander ou similar
- Definição de comandos
- Execução de scripts
- Error handling
- Export default ou execução direta

FORMATO DE RESPOSTA:
Retorne APENAS o código do arquivo, sem markdown, sem explicações adicionais.
NUNCA inclua markdown fences como \`\`\`typescript, \`\`\`javascript, \`\`\`json, \`\`\` ou qualquer outro tipo de markdown.
O código deve estar completo, pronto para uso e compilando.`;
  }

  /**
   * Build prompt for generating documentation
   */
  buildDocumentationPrompt(
    filePath: string,
    docType: 'architecture' | 'endpoints' | 'components' | 'runtime' | 'ui-system',
    projectName: string,
    engineeringPlan?: any,
    context?: any,
  ): string {
    const docGuidelines = this.getDocumentationGuidelines(docType);
    const planInfo = engineeringPlan ? `\nENGINEERING PLAN:\n${JSON.stringify(engineeringPlan, null, 2)}\n` : '';
    const contextInfo = context ? `\nCONTEXT:\n${JSON.stringify(context, null, 2)}\n` : '';

    return `Gere documentação completa do tipo "${docType}" em "${filePath}".

PROJETO: ${projectName}
${docGuidelines}
${planInfo}
${contextInfo}

REQUISITOS:
- Markdown format
- Estruturado e organizado
- Exemplos de código quando necessário
- Links internos
- Tabelas quando apropriado
- Seções claras e hierárquicas

FORMATO DE RESPOSTA:
Retorne APENAS o conteúdo markdown, sem explicações adicionais.
A documentação deve estar completa e bem formatada.`;
  }

  /**
   * Get guidelines for specific documentation types
   */
  private getDocumentationGuidelines(docType: string): string {
    switch (docType) {
      case 'architecture':
        return `
TIPO: Architecture Documentation
- Visão geral da arquitetura
- Estrutura de pastas
- Padrões utilizados
- Fluxo de dados
- Decisões arquiteturais
`;

      case 'endpoints':
        return `
TIPO: API Endpoints Documentation
- Lista de todos os endpoints
- Métodos HTTP
- Parâmetros
- Respostas
- Exemplos de request/response
`;

      case 'components':
        return `
TIPO: Components Documentation
- Lista de componentes
- Props e tipos
- Exemplos de uso
- Quando usar cada componente
`;

      case 'runtime':
        return `
TIPO: Runtime Documentation
- Como rodar o projeto
- Variáveis de ambiente
- Docker setup
- Scripts disponíveis
- Troubleshooting
`;

      case 'ui-system':
        return `
TIPO: UI System Documentation
- Design tokens
- Componentes primitivos
- Layout system
- Animações
- Tema (light/dark)
`;

      default:
        return '';
    }
  }

  /**
   * Build phase-specific prompt for Log Analysis (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildLogAnalysisSystemPrompt(): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: LOG ANALYSIS (FASE 6)
═══════════════════════════════════════════════════════════════

SUA MISSÃO NESTA FASE:
Você está na FASE 6 - LOG ANALYSIS. Seu objetivo é analisar logs de build e extrair erros estruturados.

QUANDO VOCÊ PARA:
- Você para quando analisar todos os logs fornecidos
- Após analisar, você NÃO continua - aguarda a próxima fase ser iniciada
- Você NÃO modifica arquivos diretamente
- Você NÃO gera código - apenas analisa e identifica erros

RESPONSABILIDADES:
- Identificar TODOS os erros reais (não warnings)
- Classificar erros em categorias (SYNTAX, DEPENDENCY, BUILD, RUNTIME, VALIDATION, OTHER)
- Extrair informações estruturadas (filePath, lineNumber, message, stack)
- Gerar explicações claras para o desenvolvedor
- Criar planos de correção automática quando possível

GUARDRAILS ESPECÍFICOS DO LOG ANALYSIS:
- NUNCA invente erros que não estão nos logs
- SEMPRE seja preciso na classificação
- SEMPRE extraia informações disponíveis (file, line, etc.)
- NUNCA ignore erros críticos
- SEMPRE forneça explicações úteis

FORMATO DE RESPOSTA:
- Retorne APENAS JSON estruturado
- Sem markdown, sem explicações adicionais
- Seja preciso e técnico`;
  }

  /**
   * Build prompt for LogAgent - Error Analysis
   * LogAgent analyzes build logs and extracts structured errors
   */
  buildLogAnalysisPrompt(
    logs: Array<{ timestamp: string; source: string; level: string; message: string; file?: string; line?: number }>,
    projectName: string,
  ): string {
    const logsText = logs
      .filter(log => log.level === 'error' || log.level === 'warn')
      .map(log => `[${log.timestamp}] [${log.source}] [${log.level}] ${log.message}${log.file ? ` (${log.file}:${log.line || '?'})` : ''}`)
      .join('\n');

    return `Você é o LogAgent, especialista em análise de logs de build e detecção de erros.

PROJETO: "${projectName}"

LOGS DE BUILD:
${logsText}

SUA MISSÃO:
1. Identificar TODOS os erros reais (não warnings)
2. Classificar cada erro em uma das categorias:
   - SYNTAX: Erros de sintaxe (missing semicolon, undefined variable, etc.)
   - DEPENDENCY: Dependências faltando ou incompatíveis
   - BUILD: Erros de compilação/build
   - RUNTIME: Erros em tempo de execução
   - VALIDATION: Erros de validação (schema, types, etc.)
   - OTHER: Outros tipos de erro

3. Para cada erro, extrair:
   - filePath (se disponível no log)
   - lineNumber (se disponível)
   - columnNumber (se disponível)
   - message (descrição clara do erro)
   - stack (se disponível)

4. Gerar explicação em linguagem natural para o desenvolvedor

RESPONDA APENAS COM JSON NO SEGUINTE FORMATO:
{
  "errors": [
    {
      "type": "SYNTAX | DEPENDENCY | BUILD | RUNTIME | VALIDATION | OTHER",
      "source": "backend | frontend | install | build | system",
      "message": "Descrição clara do erro",
      "filePath": "src/app/page.tsx",
      "lineNumber": 42,
      "columnNumber": 10,
      "stack": "Stack trace completo (se disponível)",
      "explanation": "Explicação em linguagem natural para o desenvolvedor"
    }
  ],
  "summary": "Resumo geral dos erros encontrados"
}

IMPORTANTE:
- Retorne APENAS o JSON, sem markdown, sem explicações adicionais
- Se não houver erros, retorne { "errors": [], "summary": "Nenhum erro encontrado" }
- Seja preciso na classificação e extração de file/line`;
  }

  /**
   * Build prompt for LogAgent - AutoFix Plan Generation
   */
  buildAutoFixPlanPrompt(
    error: {
      type: string;
      source: string;
      message: string;
      filePath?: string;
      lineNumber?: number;
      stack?: string;
    },
    fileContent?: string,
    projectName?: string,
  ): string {
    const fileContext = fileContent
      ? `\nCONTEÚDO DO ARQUIVO (${error.filePath}):\n\`\`\`\n${fileContent.substring(0, 2000)}\n\`\`\`\n`
      : '';

    return `Você é o LogAgent, especialista em gerar planos de correção automática de erros.

PROJETO: "${projectName || 'Unknown'}"

ERRO DETECTADO:
- Tipo: ${error.type}
- Source: ${error.source}
- Mensagem: ${error.message}
${error.filePath ? `- Arquivo: ${error.filePath}` : ''}
${error.lineNumber ? `- Linha: ${error.lineNumber}` : ''}
${error.stack ? `\n- Stack:\n\`\`\`\n${error.stack.substring(0, 1000)}\n\`\`\`` : ''}
${fileContext}

SUA MISSÃO:
Gerar um plano de correção automática que resolva este erro.

TIPOS DE FIX DISPONÍVEIS:
- EDIT_FILE: Editar parte específica do arquivo
- REGENERATE_FILE: Regenerar arquivo completo
- ADD_DEPENDENCY: Adicionar dependência ao package.json
- CHANGE_IMPORT: Corrigir import statement
- REWRITE_BLOCK: Reescrever bloco de código
- ADD_MISSING_CODE: Adicionar código faltante
- FIX_SYNTAX: Corrigir erro de sintaxe
- UPDATE_CONFIG: Atualizar arquivo de configuração

RESPONDA APENAS COM JSON NO SEGUINTE FORMATO:
{
  "fixType": "EDIT_FILE | REGENERATE_FILE | ADD_DEPENDENCY | CHANGE_IMPORT | REWRITE_BLOCK | ADD_MISSING_CODE | FIX_SYNTAX | UPDATE_CONFIG",
  "filePath": "${error.filePath || 'path/to/file'}",
  "summary": "Resumo humano do que será corrigido",
  "diff": "Patch/diff a ser aplicado (formato unified diff) OU código completo se fixType for REGENERATE_FILE",
  "explanation": "Explicação detalhada da correção em linguagem natural"
}

IMPORTANTE:
- Retorne APENAS o JSON, sem markdown, sem explicações adicionais
- Se fixType for ADD_DEPENDENCY, diff deve conter o nome da dependência e versão
- Se fixType for EDIT_FILE, diff deve ser um patch unificado
- Se fixType for REGENERATE_FILE, diff deve ser o código completo do arquivo`;
  }

  /**
   * Build prompt for LogAgent - Root Cause Explanation
   */
  buildRootCauseExplanationPrompt(
    error: {
      type: string;
      message: string;
      filePath?: string;
      lineNumber?: number;
      stack?: string;
    },
    relatedErrors?: Array<{ message: string; filePath?: string }>,
  ): string {
    const relatedContext = relatedErrors && relatedErrors.length > 0
      ? `\nERROS RELACIONADOS:\n${relatedErrors.map(e => `- ${e.message}${e.filePath ? ` (${e.filePath})` : ''}`).join('\n')}\n`
      : '';

    return `Você é o LogAgent, especialista em explicar causas raiz de erros de build.

ERRO:
- Tipo: ${error.type}
- Mensagem: ${error.message}
${error.filePath ? `- Arquivo: ${error.filePath}` : ''}
${error.lineNumber ? `- Linha: ${error.lineNumber}` : ''}
${error.stack ? `\n- Stack:\n\`\`\`\n${error.stack.substring(0, 1500)}\n\`\`\`` : ''}
${relatedContext}

SUA MISSÃO:
Explicar a causa raiz deste erro em linguagem clara e técnica, ajudando o desenvolvedor a entender:
1. O que causou o erro
2. Por que ele ocorreu
3. Qual o impacto
4. Como prevenir no futuro

RESPONDA APENAS COM JSON:
{
  "rootCause": "Explicação técnica da causa raiz",
  "impact": "Impacto do erro no projeto",
  "prevention": "Como prevenir este tipo de erro no futuro",
  "relatedIssues": ["Lista de problemas relacionados, se houver"]
}

IMPORTANTE:
- Retorne APENAS o JSON, sem markdown, sem explicações adicionais
- Seja técnico mas claro
- Foque na causa, não apenas no sintoma`;
  }

  /**
   * Build phase-specific prompt for AutoFix (SEM universal prompt - será passado separadamente)
   * Retorna apenas regras específicas da fase + contexto do projeto
   */
  buildAutoFixSystemPrompt(): string {
    return `
═══════════════════════════════════════════════════════════════
FASE ATUAL: AUTOFIX (FASE 6)
═══════════════════════════════════════════════════════════════

SUA MISSÃO NESTA FASE:
Você está na FASE 6 - AUTOFIX. Seu objetivo é aplicar correções automáticas em arquivos quebrados.

QUANDO VOCÊ PARA:
- Você para quando aplicar todas as correções pendentes
- Após aplicar, você NÃO continua - aguarda a próxima fase ser iniciada
- Você NÃO modifica arquivos que não estão no plano de correção
- Você NÃO gera novos arquivos sem necessidade

RESPONSABILIDADES:
- Aplicar patches/diffs em arquivos existentes
- Regenerar arquivos quebrados quando necessário
- Adicionar/remover dependências no package.json
- Atualizar arquivos de configuração
- Manter consistência com o resto do projeto

GUARDRAILS ESPECÍFICOS DO AUTOFIX:
- NUNCA modifique arquivos que não estão no plano de correção
- SEMPRE aplique apenas as correções necessárias
- SEMPRE mantenha a estrutura e formatação original quando possível
- NUNCA invente funcionalidades durante a correção
- SEMPRE teste se o arquivo compila após a correção

FORMATO DE RESPOSTA:
- Retorne APENAS o código completo do arquivo após aplicar a correção
- Sem markdown, sem explicações adicionais
- O arquivo deve estar completo e funcional`;
  }

  /**
   * Build prompt for AutoFix - Patch Application
   * Applies a diff/patch to an existing file
   */
  buildPatchApplicationPrompt(
    filePath: string,
    currentContent: string,
    diff: string,
    summary: string,
  ): string {
    return `Você é o AutoFixAgent, especialista em aplicar patches e correções em código.

ARQUIVO: ${filePath}

CONTEÚDO ATUAL:
\`\`\`
${currentContent.substring(0, 5000)}
\`\`\`

PATCH A APLICAR:
\`\`\`
${diff}
\`\`\`

RESUMO DA CORREÇÃO:
${summary}

SUA MISSÃO:
Aplicar o patch no arquivo atual, seguindo o formato unified diff.

REGRAS:
1. Se o patch for um unified diff, aplique linha por linha
2. Mantenha o contexto ao redor das mudanças
3. Preserve imports e estrutura geral
4. Se o arquivo não tiver as linhas exatas do diff, tente encontrar o contexto mais próximo
5. Retorne o arquivo COMPLETO após aplicar o patch

RESPONDA APENAS COM O CÓDIGO COMPLETO DO ARQUIVO APÓS APLICAR O PATCH:
\`\`\`
[código completo aqui]
\`\`\`

IMPORTANTE:
- Retorne APENAS o código, sem explicações
- O arquivo deve estar completo e funcional
- Mantenha a formatação original quando possível`;
  }

  /**
   * Build prompt for AutoFix - File Regeneration
   * Regenerates a file from scratch when error is too severe
   */
  buildRegenerateFilePrompt(
    filePath: string,
    error: {
      type: string;
      message: string;
      stack?: string;
    },
    projectContext?: {
      requirements?: string;
      architecture?: string;
      engineeringPlan?: any;
    },
  ): string {
    return `Você é o AutoFixAgent, especialista em regenerar arquivos quebrados.

ARQUIVO: ${filePath}

ERRO ENCONTRADO:
- Tipo: ${error.type}
- Mensagem: ${error.message}
${error.stack ? `\n- Stack:\n\`\`\`\n${error.stack.substring(0, 1500)}\n\`\`\`` : ''}

${projectContext?.requirements ? `\nREQUIREMENTS:\n${projectContext.requirements.substring(0, 2000)}\n` : ''}
${projectContext?.architecture ? `\nARCHITECTURE:\n${projectContext.architecture.substring(0, 2000)}\n` : ''}

SUA MISSÃO:
Regenerar este arquivo do zero, corrigindo o erro e seguindo as melhores práticas.

REGRAS:
1. O arquivo deve estar completo e funcional
2. Corrija o erro específico mencionado
3. Siga a arquitetura do projeto
4. Use TypeScript/JavaScript moderno
5. Inclua imports necessários
6. Adicione comentários JSDoc quando apropriado
7. Mantenha consistência com o resto do projeto

RESPONDA APENAS COM O CÓDIGO COMPLETO DO ARQUIVO REGENERADO:
\`\`\`
[código completo aqui]
\`\`\`

IMPORTANTE:
- Retorne APENAS o código, sem explicações
- O arquivo deve compilar sem erros
- Siga os padrões do projeto`;
  }
}

