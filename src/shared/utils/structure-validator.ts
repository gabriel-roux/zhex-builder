/* eslint-disable prettier/prettier */

export interface StructureValidationResult {
  isValid: boolean;
  errors: Array<{
    filePath: string;
    error: string;
    severity: 'error' | 'warning';
  }>;
}

export class StructureValidator {
  static validateFile(filePath: string, projectStructure: any): StructureValidationResult {
    const errors: Array<{ filePath: string; error: string; severity: 'error' | 'warning' }> = [];

    if (filePath.includes("frontend/") && filePath.includes("backend/")) {
      errors.push({
        filePath,
        error: "Arquivo não pode estar em front e back ao mesmo tempo",
        severity: 'error',
      });
    }

    if (filePath.startsWith("src/")) {
      errors.push({
        filePath,
        error: "Nunca gerar arquivos em src/ raiz. Sempre dentro de frontend/src ou backend/src",
        severity: 'error',
      });
    }

    if (filePath.includes("prisma") && !filePath.endsWith("backend/prisma/schema.prisma")) {
      errors.push({
        filePath,
        error: "schema.prisma só pode existir em backend/prisma/schema.prisma",
        severity: 'error',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

