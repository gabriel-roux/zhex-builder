/**
 * Context Slicer - Fatiamento inteligente de contexto por arquivo
 * Reduz drasticamente tokens enviados para IA, enviando apenas contexto relevante
 */

/**
 * Slice context by file path and type
 * Returns only the relevant subset of engineering plan and context
 */
export function sliceContextByPath(
  filePath: string,
  fileType: string,
  engineeringPlan: any,
  context: any,
): any {
  if (!engineeringPlan) {
    return { projectStructure: null };
  }

  const projectStructure = engineeringPlan.projectStructure || null;

  // Backend modules
  if (filePath.startsWith('backend/src/modules/')) {
    const moduleMatch = filePath.match(/modules\/([^/]+)/);
    const moduleName = moduleMatch ? moduleMatch[1] : null;
    
    if (moduleName) {
      const module = engineeringPlan.backendModules?.find((m: any) => m.name === moduleName);
      return {
        module: module || null,
        projectStructure: projectStructure?.backend || null,
        importAliases: projectStructure?.importAliases?.backend || null,
        schemaPrisma: context.schemaPrisma, // Apenas se relevante
      };
    }
    
    return {
      projectStructure: projectStructure?.backend || null,
      importAliases: projectStructure?.importAliases?.backend || null,
    };
  }

  // Frontend pages
  if (filePath.startsWith('frontend/src/app/') && filePath.endsWith('page.tsx')) {
    const page = engineeringPlan.frontendPages?.find((p: any) => p.path === filePath);
    
    if (page) {
      return {
        page: {
          route: page.route,
          components: page.components, // apenas nomes
        },
        projectStructure: projectStructure?.frontend || null,
        importAliases: projectStructure?.importAliases?.frontend || null,
        backendEndpoints: context.backendEndpoints, // Apenas endpoints usados pela página
      };
    }
    
    return {
      projectStructure: projectStructure?.frontend || null,
      importAliases: projectStructure?.importAliases?.frontend || null,
    };
  }

  // Frontend section components
  if (filePath.startsWith('frontend/src/app/') && filePath.includes('/sections/')) {
    const componentName = filePath.match(/\/([^/]+)\.tsx?$/)?.[1];
    const pagePath = filePath.replace(/\/sections\/.*$/, '/page.tsx');
    const page = engineeringPlan.frontendPages?.find((p: any) => p.path === pagePath);
    
    return {
      componentName,
      pageRoute: page?.route || null,
      projectStructure: projectStructure?.frontend || null,
      importAliases: projectStructure?.importAliases?.frontend || null,
    };
  }

  // UI primitives and components
  if (filePath.startsWith('frontend/src/ui/')) {
    const componentName = filePath.match(/\/([^/]+)\.tsx?$/)?.[1];
    const uiComponent = engineeringPlan.uiComponents?.find((c: any) => c.name === componentName);
    
    return {
      component: uiComponent || null,
      projectStructure: projectStructure?.frontend || null,
      importAliases: projectStructure?.importAliases?.frontend || null,
      // NÃO enviar: backendModules, frontendPages, design completo
    };
  }

  // Backend infrastructure
  if (filePath.startsWith('backend/src/infra/')) {
    return {
      projectStructure: projectStructure?.backend || null,
      importAliases: projectStructure?.importAliases?.backend || null,
    };
  }

  // Root structure files (configs)
  if (filePath.includes('package.json') || 
      filePath.includes('tsconfig.json') || 
      filePath.includes('next.config') ||
      filePath.includes('tailwind.config') ||
      filePath.includes('postcss.config') ||
      filePath.includes('.env')) {
    return {
      projectStructure: projectStructure || null,
      // Mínimo possível para configs
    };
  }

  // Default: mínimo possível
  return {
    projectStructure: projectStructure || null,
  };
}

