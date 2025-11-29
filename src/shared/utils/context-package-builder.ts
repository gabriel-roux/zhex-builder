/* eslint-disable prettier/prettier */

import { needsContext } from '../../application/providers/context-needs-helper';
import { extractDesignSummary } from './design-summary-extractor';
import { sliceContextByPath } from './context-slicer';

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
  
  // Fatiar contexto usando context slicer
  const slicedContext = sliceContextByPath(filePath, fileType, engineeringPlan, context);
  
  // Determinar se deve usar resumo do design ou design completo
  const useDesignSummary = 
    fileType === 'token' ||
    fileType === 'primitive' ||
    filePath.includes('/ui/primitives/') ||
    filePath.includes('/tokens/') ||
    (fileType === 'component' && !filePath.includes('/app/')) ||
    (fileType === 'theme-provider');
  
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
      requirements: shouldIncludeContext && (fileType === 'module' || filePath.includes('/modules/')) 
        ? context.requirements 
        : undefined,
      backendEndpoints: slicedContext.backendEndpoints || context.backendEndpoints,
      schemaPrisma: slicedContext.schemaPrisma || context.schemaPrisma,
      // Usar contexto fatiado ao invés de engineering plan completo
      ...slicedContext,
      projectStructure: projectStructure, // SEMPRE necessário
    },
    prompt,
    model,
  };
}

