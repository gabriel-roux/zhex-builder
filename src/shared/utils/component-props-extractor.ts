/* eslint-disable prettier/prettier */

/**
 * Component Props Extractor
 * Extrai interfaces de props de componentes TypeScript/TSX gerados
 */
export function extractComponentProps(componentContent: string, componentName: string): string {
  if (!componentContent || typeof componentContent !== 'string') {
    return '';
  }

  // Tentar encontrar interface específica do componente (ex: HeroSectionProps)
  const specificInterfacePattern = new RegExp(
    `(?:interface|type)\\s+${componentName}Props\\s*[={]\\s*([^}]+)}`,
    's'
  );
  const specificMatch = componentContent.match(specificInterfacePattern);
  
  if (specificMatch) {
    return `interface ${componentName}Props ${specificMatch[1]}}`;
  }

  // Tentar encontrar qualquer interface Props no arquivo
  const genericPropsPattern = /(?:interface|type)\s+(\w+Props)\s*[={]\s*([^}]+)}/s;
  const genericMatch = componentContent.match(genericPropsPattern);
  
  if (genericMatch) {
    return `interface ${genericMatch[1]} ${genericMatch[2]}}`;
  }

  // Tentar encontrar props na assinatura da função
  const functionPropsPattern = new RegExp(
    `(?:export\\s+default\\s+function|function|const)\\s+${componentName}\\s*[<(]\\s*\\{([^}]+)\\}\\s*[>)]?\\s*:`,
    's'
  );
  const functionMatch = componentContent.match(functionPropsPattern);
  
  if (functionMatch) {
    const propsString = functionMatch[1].trim();
    // Tentar inferir tipos básicos
    const props = propsString.split(',').map(p => {
      const trimmed = p.trim();
      if (trimmed.includes(':')) {
        return trimmed;
      }
      // Se não tem tipo, assumir string
      return `${trimmed}: string`;
    }).join(', ');
    
    return `interface ${componentName}Props { ${props} }`;
  }

  return '';
}

/**
 * Extrai apenas os nomes das props (sem tipos) para facilitar uso no prompt
 */
export function extractComponentPropsNames(componentContent: string, componentName: string): string[] {
  const propsInterface = extractComponentProps(componentContent, componentName);
  
  if (!propsInterface) {
    return [];
  }

  // Extrair nomes de props da interface
  const propsMatches = propsInterface.matchAll(/(\w+)(?:\??)\s*:/g);
  const propNames: string[] = [];
  
  for (const match of propsMatches) {
    propNames.push(match[1]);
  }

  return propNames;
}

