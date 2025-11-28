/* eslint-disable prettier/prettier */

import { needsContext } from '../../application/providers/context-needs-helper';
import { extractDesignSummary } from './design-summary-extractor';

/**
 * Context Package - Isolamento de contexto por thread paralela
 * Garante que cada thread recebe contexto completo e isolado, evitando race conditions
 */
export interface ContextPackage {
  system: {
    universal: string;
    personality: string;
    phase: string;
  };
  context: {
    needsContext: boolean;
    design?: string;
    requirements?: string;
    backendEndpoints?: string[];
    schemaPrisma?: string;
    engineeringPlan: any; // COMPLETO, não partial
    projectStructure?: any; // ESTRUTURA CANÔNICA
  };
  prompt: string;
  model: string;
}

/**
 * Builds a complete context package for a file generation task
 * This ensures each parallel thread receives isolated and complete context
 * 
 * @param fileType Type of file being generated (e.g., 'component', 'page', 'middleware')
 * @param filePath Path of the file being generated
 * @param project Project entity
 * @param engineeringPlan Engineering plan data
 * @param context Full context object (requirements, design, etc.)
 * @param systemPrompts System prompts (universal, personality, phase)
 * @param prompt File-specific prompt
 * @param model AI model to use
 * @returns Complete context package for the file generation
 */
export function buildContextPackage(
  fileType: string,
  filePath: string,
  project: any,
  engineeringPlan: any,
  context: any,
  systemPrompts: { universal: string; personality: string; phase: string },
  prompt: string,
  model: string,
): ContextPackage {
  const shouldIncludeContext = needsContext(filePath, fileType);
  const projectStructure = engineeringPlan?.projectStructure || null;
  
  // Determinar se deve usar resumo do design ou design completo
  const useDesignSummary = 
    fileType === 'token' ||
    fileType === 'primitive' ||
    filePath.includes('/ui/primitives/') ||
    filePath.includes('/tokens/') ||
    (fileType === 'component' && !filePath.includes('/app/')) ||
    (fileType === 'theme-provider');
  
  // Extrair apenas dados relevantes do engineering plan
  let relevantPlanData: any = null;
  
  if (fileType === 'module' || filePath.includes('/modules/')) {
    const moduleName = filePath.match(/modules\/([^/]+)/)?.[1];
    relevantPlanData = engineeringPlan?.backendModules?.find((m: any) => m.name === moduleName);
  } else if (fileType === 'page' || filePath.includes('/app/')) {
    const pagePath = filePath;
    relevantPlanData = engineeringPlan?.frontendPages?.find((p: any) => p.path === pagePath);
  } else if (fileType === 'component' || filePath.includes('/components/')) {
    const componentName = filePath.match(/\/([^/]+)\.tsx?$/)?.[1];
    relevantPlanData = engineeringPlan?.uiComponents?.find((c: any) => c.name === componentName);
  } else if (fileType === 'primitive' || filePath.includes('/ui/primitives/')) {
    const primitiveName = filePath.match(/\/([^/]+)\.tsx?$/)?.[1];
    relevantPlanData = engineeringPlan?.uiComponents?.find((c: any) => c.name === primitiveName);
  }
  
  // Usar resumo do design quando apropriado
  const designToPass = shouldIncludeContext && context.design
    ? (useDesignSummary ? extractDesignSummary(context.design) : context.design)
    : undefined;
  
  return {
    system: {
      universal: systemPrompts.universal,
      personality: systemPrompts.personality,
      phase: systemPrompts.phase,
    },
    context: {
      needsContext: shouldIncludeContext,
      design: designToPass,
      requirements: shouldIncludeContext ? context.requirements : undefined,
      backendEndpoints: context.backendEndpoints,
      schemaPrisma: context.schemaPrisma,
      engineeringPlan: relevantPlanData || projectStructure, // APENAS dados relevantes
      projectStructure: projectStructure, // SEMPRE necessário
    },
    prompt,
    model,
  };
}

