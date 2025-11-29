/**
 * Shared constants for prompts across all agents
 * These constants are injected once into system prompts to avoid repetition
 */

export const FORMAT_RULES = `Retorne APENAS código, sem markdown, sem explicações.
NUNCA inclua markdown fences (\\\`\\\`\\\`typescript, \\\`\\\`\\\`json, etc.).
O código deve estar pronto para ser salvo diretamente no arquivo.

ESTRUTURA OBRIGATÓRIA DO ARQUIVO:
- SEMPRE comece o arquivo com imports na PRIMEIRA LINHA
- SEMPRE use "import" no início: "import React from 'react'" (NUNCA apenas "React from 'react'")
- NUNCA pule imports na primeira linha
- NUNCA comece direto com declarações sem imports primeiro

EXEMPLO CORRETO:
import React from 'react';
import { Controller } from '@nestjs/common';

EXTENSÕES OBRIGATÓRIAS:
- NestJS: .ts
- Next.js/React: .tsx
- Prisma: .schema.prisma
- Docs: .md
Nunca gere arquivos sem extensão.

REGRAS DE TAMANHO E SIMPLICIDADE:
- Código conciso e direto ao ponto
- NUNCA incluir textos de marketing longos diretamente no código
- NUNCA adicionar comentários explicativos longos
- Comentários apenas para lógica complexa (máximo 1-2 linhas)
- Se precisar de texto longo, usar constantes ou arquivos separados`;

export const CODE_STANDARDS = `TypeScript strict mode sempre.
Imports relativos corretos.
Siga as convenções do projeto.`;

export const CONSISTENCY_RULES = `Siga o engineering-plan à risca.
Não invente funcionalidades não especificadas.
Mantenha consistência com o código existente.`;

