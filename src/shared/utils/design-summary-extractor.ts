/* eslint-disable prettier/prettier */

/**
 * Design Summary Extractor
 * Extrai apenas o essencial do design para reduzir tokens
 * Retorna apenas: cores principais, tipografia, espaçamento básico
 */
export function extractDesignSummary(design: string): string {
  if (!design || typeof design !== 'string') {
    return '';
  }

  const lines = design.split('\n');
  const summaryLines: string[] = [];

  // Seções relevantes para extrair
  const relevantSections = [
    'colors', 'colour', 'cor', 'palette', 'paleta',
    'typography', 'font', 'fonte', 'text',
    'spacing', 'espaçamento', 'scale', 'gap', 'padding', 'margin',
    'border-radius', 'radius', 'border', 'rounded',
    'shadow', 'sombra', 'elevation',
  ];

  let inRelevantSection = false;
  let currentSection = '';
  let sectionContent: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineLower = line.toLowerCase().trim();

    // Verificar se é início de seção relevante
    const isSectionHeader = lineLower.match(/^(#{1,3})\s+(.+)/);
    if (isSectionHeader) {
      // Salvar seção anterior se estava em seção relevante
      if (inRelevantSection && sectionContent.length > 0) {
        summaryLines.push(`\n## ${currentSection}`);
        summaryLines.push(...sectionContent.slice(0, 20)); // Limitar a 20 linhas por seção
        sectionContent = [];
      }

      const sectionTitle = isSectionHeader[2];
      inRelevantSection = relevantSections.some(keyword => 
        sectionTitle.includes(keyword)
      );

      if (inRelevantSection) {
        currentSection = sectionTitle;
      }
    }

    // Coletar conteúdo de seções relevantes
    if (inRelevantSection && line.trim()) {
      // Limitar tamanho do conteúdo
      if (sectionContent.length < 30) {
        sectionContent.push(line);
      }
    }
  }

  // Adicionar última seção se houver
  if (inRelevantSection && sectionContent.length > 0) {
    summaryLines.push(`\n## ${currentSection}`);
    summaryLines.push(...sectionContent.slice(0, 20));
  }

  // Se não encontrou seções específicas, tentar extrair informações chave
  if (summaryLines.length === 0) {
    // Procurar por padrões de cores (hex, rgb, etc)
    const colorMatches = design.match(/#[0-9a-fA-F]{3,6}|rgb\([^)]+\)|rgba\([^)]+\)/g);
    if (colorMatches && colorMatches.length > 0) {
      summaryLines.push('## Cores Principais');
      summaryLines.push(...colorMatches.slice(0, 10).map(c => `- ${c}`));
    }

    // Procurar por fontes
    const fontMatches = design.match(/font-?(family|size|weight)?[:\s]+([^;\n]+)/gi);
    if (fontMatches && fontMatches.length > 0) {
      summaryLines.push('\n## Tipografia');
      summaryLines.push(...fontMatches.slice(0, 5).map(f => `- ${f.trim()}`));
    }
  }

  const summary = summaryLines.join('\n').trim();

  // Limitar tamanho total do resumo (máximo ~2000 caracteres)
  if (summary.length > 2000) {
    return summary.substring(0, 2000) + '\n\n... (resumo truncado)';
  }

  return summary || design.substring(0, 500); // Fallback: primeiros 500 caracteres
}

