/* eslint-disable prettier/prettier */

import { BuilderFile } from '../../domain/entities/builder-file';

/**
 * Dependency Analyzer
 * Analyzes BuilderFile entities to detect imports and generate consolidated package.json
 */
export class DependencyAnalyzer {
  /**
   * Analyze files and extract dependencies
   */
  static analyzeDependencies(files: BuilderFile[]): {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    peerDependencies?: Record<string, string>;
  } {
    const dependencies: Record<string, string> = {};
    const devDependencies: Record<string, string> = {};
    const peerDependencies: Record<string, string> = {};

    // Common dependency mappings based on imports
    const dependencyMap: Record<string, { name: string; version: string; dev?: boolean }> = {
      // NestJS
      '@nestjs/common': { name: '@nestjs/common', version: '^10.0.0' },
      '@nestjs/core': { name: '@nestjs/core', version: '^10.0.0' },
      '@nestjs/platform-express': { name: '@nestjs/platform-express', version: '^10.0.0' },
      '@nestjs/config': { name: '@nestjs/config', version: '^3.0.0' },
      '@nestjs/jwt': { name: '@nestjs/jwt', version: '^10.0.0' },
      '@nestjs/passport': { name: '@nestjs/passport', version: '^10.0.0' },
      '@prisma/client': { name: '@prisma/client', version: '^5.0.0' },
      'prisma': { name: 'prisma', version: '^5.0.0', dev: true },

      // Next.js & React
      'next': { name: 'next', version: '^15.0.0' },
      'react': { name: 'react', version: '^18.0.0' },
      'react-dom': { name: 'react-dom', version: '^18.0.0' },
      '@tanstack/react-query': { name: '@tanstack/react-query', version: '^5.0.0' },
      'framer-motion': { name: 'framer-motion', version: '^11.0.0' },
      'zod': { name: 'zod', version: '^3.22.0' },
      'axios': { name: 'axios', version: '^1.6.0' },
      'class-validator': { name: 'class-validator', version: '^0.14.0' },
      'class-transformer': { name: 'class-transformer', version: '^0.5.1' },

      // TypeScript & Build tools
      'typescript': { name: 'typescript', version: '^5.3.0', dev: true },
      '@types/node': { name: '@types/node', version: '^20.0.0', dev: true },
      '@types/react': { name: '@types/react', version: '^18.0.0', dev: true },
      '@types/react-dom': { name: '@types/react-dom', version: '^18.0.0', dev: true },
      'ts-node': { name: 'ts-node', version: '^10.9.0', dev: true },
      'tsx': { name: 'tsx', version: '^4.7.0', dev: true },
    };

    // Analyze each file
    for (const file of files) {
      const content = file.content;
      const imports = this.extractImports(content);

      for (const importPath of imports) {
        const dep = this.resolveDependency(importPath, dependencyMap);
        if (dep) {
          if (dep.dev) {
            devDependencies[dep.name] = dep.version;
          } else {
            dependencies[dep.name] = dep.version;
          }
        }
      }
    }

    return {
      dependencies,
      devDependencies,
    };
  }

  /**
   * Extract import statements from file content
   */
  private static extractImports(content: string): string[] {
    const imports: string[] = [];

    // Match ES6 imports: import ... from 'module'
    const es6Imports = content.match(/from\s+['"]([^'"]+)['"]/g);
    if (es6Imports) {
      es6Imports.forEach(imp => {
        const match = imp.match(/['"]([^'"]+)['"]/);
        if (match) {
          imports.push(match[1]);
        }
      });
    }

    // Match require: require('module')
    const requireImports = content.match(/require\(['"]([^'"]+)['"]\)/g);
    if (requireImports) {
      requireImports.forEach(imp => {
        const match = imp.match(/['"]([^'"]+)['"]/);
        if (match) {
          imports.push(match[1]);
        }
      });
    }

    return imports;
  }

  /**
   * Resolve import path to dependency name
   */
  private static resolveDependency(
    importPath: string,
    dependencyMap: Record<string, { name: string; version: string; dev?: boolean }>,
  ): { name: string; version: string; dev?: boolean } | null {
    // Direct match
    if (dependencyMap[importPath]) {
      return dependencyMap[importPath];
    }

    // Scoped packages (@nestjs/...)
    if (importPath.startsWith('@nestjs/')) {
      const pkg = importPath.split('/')[0] + '/' + importPath.split('/')[1];
      if (dependencyMap[pkg]) {
        return dependencyMap[pkg];
      }
    }

    // Check if it's a relative import (skip)
    if (importPath.startsWith('.') || importPath.startsWith('/')) {
      return null;
    }

    // Try to extract base package name
    const basePackage = importPath.split('/')[0];
    if (dependencyMap[basePackage]) {
      return dependencyMap[basePackage];
    }

    return null;
  }

  /**
   * Generate package.json content
   */
  static generatePackageJson(
    projectName: string,
    dependencies: Record<string, string>,
    devDependencies: Record<string, string>,
    framework: string = 'nextjs',
  ): string {
    const isNextJS = framework === 'nextjs' || framework === 'next';
    const isNestJS = framework === 'nestjs' || framework === 'nest';

    const packageJson: any = {
      name: projectName.toLowerCase().replace(/\s+/g, '-'),
      version: '1.0.0',
      private: true,
      scripts: {},
      dependencies: dependencies,
      devDependencies: devDependencies,
    };

    // Add scripts based on framework
    if (isNextJS) {
      packageJson.scripts = {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      };
    } else if (isNestJS) {
      packageJson.scripts = {
        build: 'nest build',
        start: 'nest start',
        'start:dev': 'nest start --watch',
        'start:prod': 'node dist/main',
        lint: 'eslint "{src,apps,libs,test}/**/*.ts"',
        test: 'jest',
        'test:watch': 'jest --watch',
      };
    }

    return JSON.stringify(packageJson, null, 2);
  }
}

