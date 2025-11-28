/**
 * Utility functions for cleaning AI-generated code content
 */

/**
 * Remove markdown code fences from AI-generated content
 * Handles various formats: ```typescript, ```javascript, ```json, ```, etc.
 */
export function cleanMarkdownFences(content: string): string {
  if (!content || typeof content !== 'string') {
    return content;
  }

  let cleaned = content.trim();

  // Remove opening markdown fences (```typescript, ```javascript, ```json, ```ts, ```js, etc.)
  // Matches: ```typescript, ```javascript, ```json, ```ts, ```js, ```, etc.
  // Also handles cases with filename: ```typescript filename.ts
  cleaned = cleaned.replace(/^```[\w]*\s*[\w\.\/-]*\n?/gm, '');

  // Remove closing markdown fences (```)
  cleaned = cleaned.replace(/```\n?$/gm, '');
  cleaned = cleaned.replace(/\n?```$/gm, '');

  // Remove any remaining markdown fences in the middle (shouldn't happen, but just in case)
  cleaned = cleaned.replace(/```[\w]*\s*[\w\.\/-]*\n?/g, '');
  cleaned = cleaned.replace(/\n?```/g, '');

  // Clean up any extra whitespace at the beginning/end
  cleaned = cleaned.trim();

  // GARANTIR que a primeira linha não seja vazia ou removida incorretamente
  // Se a primeira linha está vazia após limpeza, pode ter sido removida incorretamente
  let lines = cleaned.split('\n');
  if (lines.length > 0) {
    // Remover apenas linhas vazias do início, mas preservar a primeira linha não-vazia
    let firstNonEmptyIndex = 0;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim().length > 0) {
        firstNonEmptyIndex = i;
        break;
      }
    }
    // Se encontrou uma linha não-vazia, usar a partir dela
    // IMPORTANTE: Se a primeira linha não-vazia começa com "export", NUNCA remover
    if (firstNonEmptyIndex > 0) {
      const firstNonEmptyLine = lines[firstNonEmptyIndex].trim();
      // Se a primeira linha não-vazia começa com "export", preservar desde o início (incluindo linhas vazias antes)
      // Isso garante que "export default" não seja removido
      if (firstNonEmptyLine.startsWith('export')) {
        // Não remover nada - preservar tudo desde o início
        // Apenas remover linhas vazias do final se necessário
      } else {
        // Para outros casos, remover linhas vazias do início normalmente
        lines = lines.slice(firstNonEmptyIndex);
        cleaned = lines.join('\n');
      }
    }
  }

  // CORRIGIR imports incompletos (linhas que parecem imports mas não têm "import")
  // Detecta padrões como: "React from 'react'" ou "{ useState } from 'react'"
  // IMPORTANTE: NUNCA remover ou modificar linhas que começam com "export"
  const fixedLines = lines.map((line, index) => {
    const trimmed = line.trim();
    // NUNCA modificar linhas que começam com "export" - preservar exatamente como estão
    if (trimmed.startsWith('export')) {
      return line;
    }
    // Apenas corrigir nas primeiras 10 linhas (provavelmente são imports)
    if (index < 10 && trimmed && !trimmed.startsWith('import') && !trimmed.startsWith('export') && !trimmed.startsWith('//') && !trimmed.startsWith('/*')) {
      // Verifica se parece um import: contém "from" e aspas
      if (/from\s+['"]/.test(trimmed)) {
        return line.replace(/^(\s*)/, `$1import `);
      }
    }
    return line;
  });
  cleaned = fixedLines.join('\n');

  // Garantir que não removemos a primeira linha não-vazia
  cleaned = cleaned.trimStart();

  return cleaned;
}

