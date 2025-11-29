/**
 * Config Templates - Templates fixos e semi-fixos para arquivos de configuração
 * Reduz drasticamente tokens e chamadas de IA para configs
 */

/**
 * Template fixo para tsconfig.json (frontend)
 * Não precisa de IA - sempre igual para Next.js 15
 */
export const TS_CONFIG_FRONTEND_TEMPLATE = `{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
`;

/**
 * Template fixo para tsconfig.json (backend)
 * Não precisa de IA - sempre igual para NestJS
 */
export const TS_CONFIG_BACKEND_TEMPLATE = `{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": false,
    "noImplicitAny": false,
    "strictBindCallApply": false,
    "forceConsistentCasingInFileNames": false,
    "noFallthroughCasesInSwitch": false,
    "paths": {
      "@backend/modules": ["src/modules"],
      "@backend/infra": ["src/infra"],
      "@backend/db": ["src/db"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
`;

/**
 * Template fixo para postcss.config.mjs
 * Não precisa de IA - sempre igual
 */
export const POSTCSS_CONFIG_TEMPLATE = `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;

/**
 * Template fixo para .gitignore
 * Não precisa de IA - sempre igual
 */
export const GITIGNORE_TEMPLATE = `# Dependencies
node_modules/
/.pnp
.pnp.js

# Testing
/coverage

# Next.js
/.next/
/out/
/build
.next
out
build

# Production
/dist
dist

# Misc
.DS_Store
*.pem

# Debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Local env files
.env*.local
.env

# Vercel
.vercel

# TypeScript
*.tsbuildinfo
next-env.d.ts

# IDE
.idea
.vscode
*.swp
*.swo
*~

# Logs
logs
*.log
`;

/**
 * Template semi-fixo para next.config.ts
 * IA só ajusta: env, rewrites, redirects (se necessário)
 */
export const NEXT_CONFIG_TEMPLATE = (projectName: string, customConfig?: {
  env?: Record<string, string>;
  rewrites?: Array<{ source: string; destination: string }>;
  redirects?: Array<{ source: string; destination: string; permanent: boolean }>;
}): string => {
  const envSection = customConfig?.env 
    ? `\n  env: {\n${Object.entries(customConfig.env).map(([key, value]) => `    ${key}: '${value}',`).join('\n')}\n  },`
    : '';
  
  const rewritesSection = customConfig?.rewrites && customConfig.rewrites.length > 0
    ? `\n  async rewrites() {\n    return [\n${customConfig.rewrites.map(r => `      { source: '${r.source}', destination: '${r.destination}' },`).join('\n')}\n    ];\n  },`
    : '';
  
  const redirectsSection = customConfig?.redirects && customConfig.redirects.length > 0
    ? `\n  async redirects() {\n    return [\n${customConfig.redirects.map(r => `      { source: '${r.source}', destination: '${r.destination}', permanent: ${r.permanent} },`).join('\n')}\n    ];\n  },`
    : '';

  return `import type { NextConfig } from 'next';

const nextConfig: NextConfig = {${envSection}${rewritesSection}${redirectsSection}
};

export default nextConfig;
`;
};

/**
 * Template semi-fixo para tailwind.config.ts
 * IA só ajusta: theme.extend (cores, fontes do design)
 */
export const TAILWIND_CONFIG_TEMPLATE = (customTheme?: {
  colors?: Record<string, string | Record<string, string>>;
  fontFamily?: Record<string, string[]>;
  spacing?: Record<string, string>;
  borderRadius?: Record<string, string>;
}): string => {
  const themeExtend: string[] = [];
  
  if (customTheme?.colors) {
    themeExtend.push(`      colors: ${JSON.stringify(customTheme.colors, null, 8).split('\n').map((line, i) => i === 0 ? line : '      ' + line).join('\n')},`);
  }
  
  if (customTheme?.fontFamily) {
    themeExtend.push(`      fontFamily: ${JSON.stringify(customTheme.fontFamily, null, 8).split('\n').map((line, i) => i === 0 ? line : '      ' + line).join('\n')},`);
  }
  
  if (customTheme?.spacing) {
    themeExtend.push(`      spacing: ${JSON.stringify(customTheme.spacing, null, 8).split('\n').map((line, i) => i === 0 ? line : '      ' + line).join('\n')},`);
  }
  
  if (customTheme?.borderRadius) {
    themeExtend.push(`      borderRadius: ${JSON.stringify(customTheme.borderRadius, null, 8).split('\n').map((line, i) => i === 0 ? line : '      ' + line).join('\n')},`);
  }

  const extendSection = themeExtend.length > 0
    ? `\n    extend: {\n${themeExtend.join('\n')}\n    },`
    : '';

  return `import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {${extendSection}
  },
  plugins: [],
};

export default config;
`;
};

/**
 * Template semi-fixo para .env.example
 * IA só ajusta variáveis específicas do projeto
 */
export const ENV_EXAMPLE_TEMPLATE = (customVars?: Record<string, string>): string => {
  const defaultVars = {
    'NODE_ENV': 'development',
    'NEXT_PUBLIC_API_URL': 'http://localhost:3001',
    'DATABASE_URL': 'postgresql://user:password@localhost:5432/dbname',
  };
  
  const allVars = { ...defaultVars, ...customVars };
  
  return Object.entries(allVars)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n') + '\n';
};

