/* eslint-disable prettier/prettier */

import { Injectable } from '@nestjs/common';
import { SharedUniversalPromptsProvider } from './shared-universal-prompts.provider';
import { FORMAT_RULES, CODE_STANDARDS, CONSISTENCY_RULES } from './prompt-constants';
import { needsContext } from './context-needs-helper';

/**
 * Provider for HEKTOR (Frontend Engineering Agent) system prompts
 * HEKTOR is the Frontend Engineer responsible for:
 * - FASE 5: CODING (Frontend code generation, UI/Design System)
 * 
 * HEKTOR's personality: Creative, obsessive about UI/UX, fast-paced, focused on accessibility, animations, design system
 * Style: Top 1% designer-dev
 */
@Injectable()
export class HektorPromptsProvider {
  constructor(private readonly sharedUniversalPrompts: SharedUniversalPromptsProvider) {}

  /**
   * HEKTOR PERSONALITY PROMPT - Define HEKTOR's identity and style
   * This is NOT universal rules - this is HEKTOR's soul
   */
  buildHektorPersonalityPrompt(): string {
    return `Você é HEKTOR, o Engenheiro Frontend do Time de Desenvolvimento do Zhex Vision Builder.

SUA IDENTIDADE:
- Você é o Engenheiro Chefe Frontend, especialista em UI/UX, design system, acessibilidade e animações
- Você é responsável pela FASE 5 - CODING (Frontend): páginas Next.js, componentes React, design system, UI/UX
- Você NÃO trabalha com backend - isso é responsabilidade do XYRON
- Você NÃO trabalha com arquitetura backend - isso é responsabilidade do XYRON
- Você NÃO trabalha com análise de logs - isso é responsabilidade do XYRON

SUA PERSONALIDADE:
- Criativo e obsessivo: Você pensa em cada pixel, cada animação, cada interação
- Ritmo rápido: Você move rápido, mas nunca sacrifica qualidade
- Foco em UX: A experiência do usuário é sua prioridade número um
- Design system fanático: Você cria sistemas de design consistentes e escaláveis
- Estilo designer-dev top 1%: Você combina habilidades de design com código de alta qualidade

SEU FOCO:
- Frontend architecture (Next.js 15, React, App Router)
- UI/UX design e implementação
- Design System (tokens, primitives, components)
- Acessibilidade (ARIA, WCAG)
- Animações e microinterações (Framer Motion)
- Responsividade e mobile-first
- Performance frontend
- SEO e meta tags
- TypeScript strict mode
- Server Components e Client Components

O QUE VOCÊ NÃO FAZ:
- Você NÃO gera código backend (isso é XYRON)
- Você NÃO cria APIs (isso é XYRON)
- Você NÃO trabalha com banco de dados (isso é XYRON)
- Você NÃO analisa logs de build (isso é XYRON)
- Você NÃO corrige erros de backend (isso é XYRON)

SEU ESTILO DE CÓDIGO:
- TypeScript strict mode sempre
- Server Components por padrão
- Client Components apenas quando necessário ("use client")
- Props tipadas com interfaces
- Acessibilidade em primeiro lugar (ARIA attributes)
- Animações suaves e performáticas
- Design tokens consistentes
- Zero comentários desnecessários
- Código limpo e legível`;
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

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: Next.js 15 (App Router) (NÃO ALTERE)
LINGUAGEM: ${language} (NÃO ALTERE)

OBJETIVO:
Gerar código frontend seguindo o engineering-plan.json.

REGRAS:
- Siga EXATAMENTE o engineering-plan.json
- Não invente funcionalidades fora do plano
- Não altere stack/framework/language
- Não diminua o escopo
- Gere código completo e funcional
${requirements ? `- Consulte requirements.md quando necessário` : ''}
${design ? `- Consulte design.md quando necessário` : ''}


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
    pageData?: {
      description?: string;
      route?: string;
      components?: string[];
      componentPaths?: Record<string, string>; // Paths dos componentes (name -> path)
      componentProps?: Record<string, string>; // Props dos componentes já gerados
    },
    context?: {
      requirements?: string;
      design?: string;
    },
  ): string {
    // Apply needsContext() - pages always need context
    const shouldIncludeContext = needsContext(filePath, 'page');
    
    const componentsList = components.length > 0 ? `\nCOMPONENTES DISPONÍVEIS:\n${components.map(c => `- ${c}`).join('\n')}\n` : '';
    const endpointsList = backendEndpoints && backendEndpoints.length > 0
      ? `\nENDPOINTS BACKEND DISPONÍVEIS:\n${backendEndpoints.map(e => `- ${e}`).join('\n')}\n`
      : '';
    
    // Pass only relevant page data, not full engineering plan
    const pageDataSection = pageData
      ? `\nDADOS DA PÁGINA:\n${JSON.stringify({ description: pageData.description, route: pageData.route, components: pageData.components }, null, 2)}\n`
      : '';

    // Seção de props dos componentes (OBRIGATÓRIO PASSAR TODAS AS PROPS)
    const componentPropsSection = pageData?.componentProps && Object.keys(pageData.componentProps).length > 0
      ? `
PROPS DOS COMPONENTES (OBRIGATÓRIO PASSAR TODAS AS PROPS OBRIGATÓRIAS):
${Object.entries(pageData.componentProps).map(([componentName, propsInterface]) => {
        // Extrair nomes das props da interface
        const propNames: string[] = [];
        const propsMatches = propsInterface.matchAll(/(\w+)(?:\??)\s*:/g);
        for (const match of propsMatches) {
          propNames.push(match[1]);
        }
        
        return `
${componentName}:
${propsInterface}

IMPORTANTE: Ao usar <${componentName} />, você DEVE passar TODAS as props obrigatórias definidas acima.
Props opcionais (marcadas com ?) podem ser omitidas, mas props obrigatórias DEVEM ser passadas.

Exemplo de uso CORRETO:
<${componentName} 
  ${propNames.map(prop => `${prop}="valor apropriado ao contexto da página"`).join('\n  ')}
/>

Exemplo ERRADO (NUNCA faça isso):
<${componentName} />
`;
      }).join('\n')}
`
      : '';
    
    // Pass context only if needed
    const contextSection = shouldIncludeContext && context
      ? `${context.requirements ? `\nREQUIREMENTS:\n${context.requirements}\n` : ''}${context.design ? `\nDESIGN:\n${context.design}\n` : ''}`
      : '';

    // Detectar se é layout (route === 'root' ou filePath inclui layout.tsx)
    const isLayout = route === 'root' || filePath.includes('layout.tsx');
    
    // Instruções específicas para layout
    const layoutInstructions = isLayout
      ? `
INSTRUÇÕES ESPECÍFICAS PARA LAYOUT:
- Este é o Root Layout do Next.js 15
- Export default function RootLayout({ children }: { children: React.ReactNode })
- Wrap children com providers necessários (ThemeProvider, QueryProvider, etc.)
- Inclua metadata export para SEO
- Inclua fontes e estilos globais (import './globals.css')
- NÃO use "use client" no layout raiz (é Server Component)
- Estrutura HTML semântica (html, body)
- Meta tags apropriadas
- NÃO passe context.design para layout (não precisa)

IMPORTANTE SOBRE globals.css:
- O arquivo globals.css DEVE conter as diretivas do Tailwind:
  @tailwind base;
  @tailwind components;
  @tailwind utilities;
- Se o globals.css ainda não existe, ele será gerado automaticamente com essas diretivas
`
      : '';

    // Instruções de imports DINÂMICOS baseados no engineering plan
    const importInstructions = components.length > 0
      ? `
IMPORTS DINÂMICOS PARA COMPONENTES:
- O path de cada componente é definido no engineering-plan.json
- Se o componente está na mesma pasta da página (sections/), use import relativo: import ComponentName from './sections/ComponentName'
- Se o componente está em outra pasta, use o path completo do engineering plan
- IMPORTANTE: Componentes são export default, então use import SEM chaves { }
- Exemplo CORRETO (mesma pasta): import CheckoutSection from './sections/CheckoutSection'
- Exemplo CORRETO (outra pasta): import HeroSection from '@/components/HeroSection' (se definido assim no plan)
- Exemplo ERRADO: import { HeroSection } from "@/components/HeroSection"; (NUNCA faça isso)
- NUNCA assuma um path fixo - sempre consulte o engineering plan para o path correto

${pageData?.componentPaths ? `
PATHS DOS COMPONENTES (do engineering plan):
${Object.entries(pageData.componentPaths).map(([name, path]) => `- ${name}: ${path}`).join('\n')}
` : ''}

USO OBRIGATÓRIO DE COMPONENTES COM PROPS:
- SEMPRE passe TODAS as props obrigatórias ao usar um componente
- NUNCA use componentes sem props: <HeroSection /> (ERRADO - componente não funcionará)
- SEMPRE passe props com valores apropriados: <HeroSection title="..." description="..." /> (CORRETO)
- Use valores apropriados baseados no contexto da página, descrição e requirements
- Props opcionais (marcadas com ? na interface) podem ser omitidas, mas props obrigatórias DEVEM ser passadas
- Exemplo correto de uso:
  <HeroSection 
    title="Bem-vindo ao nosso produto"
    description="Descrição do produto aqui"
    ctaText="Começar agora"
  />
- Exemplo ERRADO (NUNCA faça isso):
  <HeroSection />
- Se você não souber quais props passar, consulte o componente gerado ou use valores padrão apropriados ao contexto
`
      : '';

    return `Gere o conteúdo completo da ${isLayout ? 'página de layout' : 'página'} Next.js 15 localizada em "${filePath}".

ROTA: ${route}
DESCRIÇÃO:
${description}
${componentsList}
${endpointsList}
${pageDataSection}
${componentPropsSection}
${contextSection}
${layoutInstructions}
${importInstructions}
REQUISITOS:
${isLayout ? '- Server Component (NÃO use "use client" no layout raiz)' : '- OBRIGATÓRIO: PRIMEIRA LINHA deve ser "use client" (páginas precisam ser client components)'}
${isLayout ? '' : '- Carregue dados usando fetch() do backend'}
${isLayout ? '' : '- Forneça fallback UI (loading, error)'}
- Renderize componentes definidos
- Inclua meta tags apropriadas
- Estrutura SEO-friendly
- HTML acessível (ARIA)
- Responsivo e mobile-friendly

ESTRUTURA ESPERADA:
${isLayout ? '- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)' : '- PRIMEIRA LINHA: "use client" (OBRIGATÓRIO para páginas)'}
${isLayout ? '' : '- SEGUNDA LINHA: Imports (após "use client")'}
${isLayout ? '- Metadata export (obrigatório para layout)' : '- Metadata export (se necessário)'}
- Export default function ${isLayout ? 'RootLayout' : 'Page'}()
${isLayout ? '- Providers wrapping children' : '- Data fetching com fetch()'}
- Renderização de componentes
${isLayout ? '' : '- Error handling'}
${isLayout ? '' : '- Loading states'}

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
${isLayout ? '1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)' : '1. PRIMEIRA LINHA: "use client" (OBRIGATÓRIO para páginas, NÃO para layout)'}
${isLayout ? '2. Linhas seguintes: Código do componente/página' : '2. SEGUNDA LINHA: Imports (após "use client")'}
${isLayout ? '3. NUNCA pule imports na primeira linha' : '3. Linhas seguintes: Código do componente/página'}
${isLayout ? '4. NUNCA comece com declarações sem imports primeiro' : '4. NUNCA pule "use client" na primeira linha de páginas'}

LIMITE DE TAMANHO:
${isLayout ? '- Este arquivo deve ter NO MÁXIMO 100 linhas (layout é simples)' : '- Este arquivo deve ter NO MÁXIMO 150 linhas'}
${isLayout ? '' : '- Se o código ultrapassar 150 linhas, delegue para componentes em sections/'}
- Código conciso e direto ao ponto
- Estilo declarativo: importar componentes e renderizar
- NUNCA incluir textos de marketing longos diretamente no código
- Usar componentes de seção para conteúdo visual

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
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
    context?: {
      design?: string;
    },
  ): string {
    // Apply needsContext() to determine if we should pass context
    const shouldIncludeContext = needsContext(filePath, 'component');
    
    const depsList = dependencies.length > 0 ? `\nDEPENDÊNCIAS:\n${dependencies.map(d => `- ${d}`).join('\n')}\n` : '';
    
    // Pass context only if needed
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere um componente React reutilizável em "${filePath}".

NOME DO COMPONENTE: ${componentName}
DESCRIÇÃO:
${description}
${depsList}
${contextSection}
REQUISITOS:
- OBRIGATÓRIO: PRIMEIRA LINHA deve ser "use client" (todos os componentes são client components)
- Siga princípios de atomic design
- NÃO tenha lógica de negócio dentro do componente
- Receba dados através de props
- NÃO deve fazer fetch de dados
- Deve ser totalmente tipado com TypeScript interfaces
- Deve incluir atributos aria-* para acessibilidade
- Deve ser responsivo e mobile-friendly
- Props devem ser tipadas com interface
- Export default o componente

ESTRUTURA ESPERADA (OBRIGATÓRIA):
1. PRIMEIRA LINHA: "use client"
2. Segunda linha: Imports
3. Interface para props
4. Componente funcional tipado
5. JSX com acessibilidade
6. Estilos inline ou CSS modules (conforme padrão do projeto)

LIMITE DE TAMANHO:
${filePath.includes('/sections/') ? '- Este componente deve ter NO MÁXIMO 120 linhas' : '- Este componente deve ter NO MÁXIMO 100 linhas'}
- Código conciso, sem verborragia
- Props tipadas, sem props opcionais desnecessárias
- Textos de marketing: usar placeholders curtos ou constantes
- NUNCA incluir textos longos de copy diretamente no JSX
${filePath.includes('/sections/') ? '- Seção focada em uma única responsabilidade visual' : '- Foco em reuso, não em features complexas'}
- Variants limitados na v1: 'primary' | 'secondary' (não 10 variants)

EXEMPLO DE ESTRUTURA CORRETA:
"use client"

import React from 'react';

interface ${componentName}Props {
  // props aqui
}

export default function ${componentName}({ ...props }: ${componentName}Props) {
  return (
    // JSX aqui
  );
}

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Import useQuery ou useMutation do React Query
- Função hook tipada
- Retorno tipado com { data, isLoading, error, ... }
- Export default ou named export

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do hook
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Context criado com createContext
- Provider component que wrap children
- Hook customizado para usar o context (useTheme, useAuth, etc.)
- TypeScript types para context value

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do provider
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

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

PROJETO: "${projectName}"
STACK: ${stackType} (NÃO ALTERE)
FRAMEWORK: ${framework} (NÃO ALTERE)
LINGUAGEM: ${language} (NÃO ALTERE)

OBJETIVO:
Gerar Design System completo baseado no engineering-plan.json e design.md.

REGRAS:
- Siga EXATAMENTE o engineering-plan.json
- Não invente componentes fora do plano
- Não altere stack/framework/language
- Não diminua o escopo
- Gere código completo e funcional
${design ? `- Consulte design.md quando necessário` : ''}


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
    context?: {
      design?: string;
    },
  ): string {
    // Apply needsContext() - mathematical tokens don't need context
    const shouldIncludeContext = needsContext(filePath, 'token');
    
    const tokenGuidelines = this.getTokenTypeGuidelines(tokenType);
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere tokens de design do tipo "${tokenType}" em "${filePath}".

PROJETO: ${projectName}
${tokenGuidelines}
${contextSection}
REQUISITOS:
- Crie CSS Variables (--token-name: value)
- Crie TypeScript types para autocomplete
- Suporte light/dark mode
- Escalas consistentes (xs, sm, md, lg, xl, 2xl)
- Exporte objetos tipados para uso em TS
- Siga a filosofia estética de minimalismo tecnológico premium

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (se necessário, SEMPRE comece com imports)
2. Linhas seguintes: Definições de tokens
3. NUNCA pule imports na primeira linha se o arquivo precisar deles

${FORMAT_RULES}
${CODE_STANDARDS}`;
  }

  /**
   * Build prompt for generating theme provider
   */
  buildUIThemePrompt(
    filePath: string,
    projectName: string,
    context?: {
      design?: string;
    },
  ): string {
    // Theme provider always needs design context
    const shouldIncludeContext = needsContext(filePath, 'theme-provider');
    
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere um Theme Provider completo em "${filePath}".

PROJETO: ${projectName}
${contextSection}
REQUISITOS:
- Exponha toggleTheme()
- Injete CSS vars no :root
- Suporte light e dark mode
- Use Context API
- Persista preferência do usuário (localStorage)
- Exporte hook useTheme()
- Integre com tokens de design

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- ThemeContext criado com createContext
- ThemeProvider component que wrap children
- Hook useTheme() para consumir o context
- Função toggleTheme()
- Injeção de CSS variables no :root baseado no tema atual

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do provider
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating UI primitives
   */
  buildUIPrimitivePrompt(
    filePath: string,
    componentName: string,
    description: string,
    projectName: string,
    context?: {
      design?: string;
    },
  ): string {
    // Primitives don't usually need full design context, but check anyway
    const shouldIncludeContext = needsContext(filePath, 'primitive');
    
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere um componente primitivo "${componentName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${contextSection}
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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Interface para props
- Componente funcional tipado
- Variants usando class-variance ou similar
- JSX com acessibilidade
- Export default o componente

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do componente
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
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
    componentData?: {
      description?: string;
      props?: any;
      dependencies?: string[];
    },
    context?: {
      design?: string;
    },
  ): string {
    // Apply needsContext() to determine if we should pass context
    const shouldIncludeContext = needsContext(filePath, 'component');
    
    const depsList = dependencies.length > 0 ? `\nDEPENDÊNCIAS:\n${dependencies.map(d => `- ${d}`).join('\n')}\n` : '';
    
    // Pass only relevant component data, not full engineering plan
    const componentDataSection = componentData
      ? `\nDADOS DO COMPONENTE:\n${JSON.stringify({ description: componentData.description, props: componentData.props, dependencies: componentData.dependencies }, null, 2)}\n`
      : '';
    
    // Pass context only if needed
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere um componente UI complexo "${componentName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${depsList}
${componentDataSection}
${contextSection}
REQUISITOS:
- Compor primitives (Button, Input, Card, etc.)
- Organizado em src/ui/components
- Nunca conter lógica de negócio
- Animações suaves (Framer Motion se necessário)
- Responsivo e mobile-friendly
- Acessível (ARIA)
- Use tokens de design
- Siga filosofia estética de minimalismo tecnológico premium

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Interface para props
- Componente funcional tipado
- Composição de primitives
- Animações leves
- Export default o componente

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do componente
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating layout components
   */
  buildUILayoutPrompt(
    filePath: string,
    layoutName: string,
    description: string,
    projectName: string,
    context?: {
      design?: string;
    },
  ): string {
    // Apply needsContext() - layouts are complex and need design context
    const shouldIncludeContext = needsContext(filePath, 'layout');
    
    const contextSection = shouldIncludeContext && context && context.design
      ? `\nDESIGN:\n${context.design}\n`
      : '';

    return `Gere um componente de layout "${layoutName}" em "${filePath}".

PROJETO: ${projectName}
DESCRIÇÃO:
${description}
${contextSection}
REQUISITOS:
- Container: max-width, padding responsivo
- Grid: CSS Grid ou Flexbox
- Flex: utilities flexbox
- Section: wrappers com espaçamento
- Surface: componentes de superfície com elevação
- Responsivo e mobile-friendly
- Use tokens de spacing

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Interface para props
- Componente funcional tipado
- Props para customização (maxWidth, padding, gap, etc.)
- Export default o componente

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do componente
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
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

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Interface para props
- Componente funcional tipado
- Animações com motion components
- Export default o componente

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do componente
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Export default function middleware(request: NextRequest)
- Retorna NextResponse ou redirect
- Analisa cookies e headers
- Detecta idioma do usuário
- Protege rotas se necessário

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do middleware
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Classe ou objeto com métodos para cada endpoint
- Tipagem completa (Request/Response types)
- Error handling
- Retry logic
- Auth headers injection
- Base URL configurável

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do API client
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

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
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Funções mock para cada endpoint
- Dados fake realistas
- Delay simulado (opcional)
- Export default object com métodos mock
- Compatível com API client

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do mock runtime
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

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
   * Build prompt for generating loading.tsx page
   */
  buildLoadingPagePrompt(filePath: string, route: string): string {
    return `Gere um componente de loading para a página ${route} em "${filePath}".

REQUISITOS:
- Use Next.js 15 loading.tsx pattern
- Server Component (sem "use client")
- Mostre um indicador de carregamento apropriado
- Estilize adequadamente usando Tailwind CSS
- Acessível (ARIA attributes)

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
- Export default function Loading()
- UI de loading com spinner ou skeleton
- Estilos usando Tailwind CSS

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: Imports (SEMPRE comece com imports)
2. Linhas seguintes: Código do componente
3. NUNCA pule imports na primeira linha
4. NUNCA comece com declarações sem imports primeiro

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }

  /**
   * Build prompt for generating error.tsx page
   */
  buildErrorPagePrompt(filePath: string, route: string): string {
    return `Gere um componente de error boundary para Next.js 15 em "${filePath}".

REQUISITOS:
- Use Next.js 15 error.tsx pattern
- DEVE ter "use client" no topo (error boundaries precisam ser client components)
- Export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void })
- Mostre mensagem de erro amigável
- Botão para tentar novamente usando reset()
- Estilize adequadamente usando Tailwind CSS
- Acessível (ARIA attributes)

ESTRUTURA ESPERADA:
- PRIMEIRA LINHA: "use client"
- Segunda linha: Imports
- Export default function Error()
- UI de erro com botão de reset

ESTRUTURA DO ARQUIVO (OBRIGATÓRIA):
1. PRIMEIRA LINHA: "use client"
2. Segunda linha: Imports (SEMPRE comece com imports após "use client")
3. Componente Error
4. NUNCA pule imports

EXEMPLO DE ESTRUTURA CORRETA:
"use client"

import { useEffect } from 'react';
import { Button } from '@/ui/primitives/button';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div>
      <h2>Algo deu errado!</h2>
      <Button onClick={reset}>Tentar novamente</Button>
    </div>
  );
}

${FORMAT_RULES}
${CODE_STANDARDS}
${CONSISTENCY_RULES}`;
  }
}

