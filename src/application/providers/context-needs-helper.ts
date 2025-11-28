/**
 * Helper to determine if a file needs Requirements/Design/Architecture context
 * Returns true if the file needs full context, false otherwise
 */

export function needsContext(filePath: string, fileType?: string): boolean {
  if (!filePath) return false;

  const pathLower = filePath.toLowerCase();
  const fileName = filePath.split('/').pop()?.toLowerCase() || '';

  // BACKEND: Files that NEED context
  if (
    fileType === 'module' ||
    fileType === 'controller' ||
    fileType === 'service' ||
    fileType === 'repository' ||
    fileType === 'entity' ||
    fileType === 'dto' ||
    pathLower.includes('/modules/') ||
    pathLower.includes('.module.ts') ||
    pathLower.includes('.controller.ts') ||
    pathLower.includes('.service.ts') ||
    pathLower.includes('.repository.ts') ||
    pathLower.includes('.entity.ts') ||
    (pathLower.includes('/dto/') && pathLower.endsWith('.dto.ts'))
  ) {
    return true;
  }

  // FRONTEND: Files that NEED context
  if (
    pathLower.includes('/app/') && (pathLower.endsWith('page.tsx') || pathLower.endsWith('layout.tsx')) ||
    pathLower.includes('/components/') ||
    pathLower.includes('theme-provider') ||
    pathLower.includes('theme.tsx') ||
    (pathLower.includes('/ui/') && !pathLower.includes('/tokens/') && !pathLower.includes('/icons/')) ||
    // API Client e Mock Runtime precisam de contexto de backendEndpoints
    pathLower.includes('/lib/api.ts') ||
    pathLower.includes('/api.ts') ||
    pathLower.includes('/mock/runtime.ts') ||
    pathLower.includes('/mock/runtime.tsx')
  ) {
    return true;
  }

  // Files that DON'T need context
  if (
    // Config files
    fileName === 'package.json' ||
    fileName === 'tsconfig.json' ||
    fileName === 'next.config.js' ||
    fileName === 'nest-cli.json' ||
    fileName === '.env' ||
    fileName === '.env.example' ||
    fileName === '.gitignore' ||
    fileName === '.prettierrc' ||
    fileName === '.eslintrc.json' ||
    fileName === 'postcss.config.js' ||
    fileName === 'tailwind.config.ts' ||
    // Index re-exports
    fileName === 'index.ts' ||
    // Structure files
    pathLower.endsWith('/') ||
    // Tokens (mathematical)
    (pathLower.includes('/tokens/') && (
      pathLower.includes('spacing') ||
      pathLower.includes('radius') ||
      pathLower.includes('typography') ||
      pathLower.includes('scale')
    )) ||
    // Icons
    pathLower.includes('/icons/') ||
    pathLower.endsWith('.svg') ||
    // Simple Prisma schemas (without complex relations)
    (pathLower.includes('schema.prisma') && !pathLower.includes('relation')) ||
    // Empty migrations
    (pathLower.includes('/migrations/') && pathLower.includes('empty'))
  ) {
    return false;
  }

  // Default: if it's a complex component or page, it needs context
  // Otherwise, it doesn't
  if (pathLower.includes('/components/') || pathLower.includes('/pages/') || pathLower.includes('/app/')) {
    return true;
  }

  // Default for backend files: needs context
  if (pathLower.includes('/src/') && (pathLower.includes('/modules/') || pathLower.includes('/domain/'))) {
    return true;
  }

  // Default: doesn't need context
  return false;
}

