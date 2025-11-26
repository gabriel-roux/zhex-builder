/* eslint-disable prettier/prettier */

export class FilePath {
  private readonly _value: string;

  constructor(value: string) {
    if (!this.isValidPath(value)) {
      throw new Error('Formato de path inválido. O path deve começar com / e não conter caracteres inválidos.');
    }
    this._value = this.normalizePath(value);
  }

  public get value(): string {
    return this._value;
  }

  public getDirectory(): string {
    const lastSlash = this._value.lastIndexOf('/');
    return lastSlash > 0 ? this._value.substring(0, lastSlash) : '/';
  }

  public getFileName(): string {
    const lastSlash = this._value.lastIndexOf('/');
    return lastSlash >= 0 ? this._value.substring(lastSlash + 1) : this._value;
  }

  public getExtension(): string {
    const fileName = this.getFileName();
    const lastDot = fileName.lastIndexOf('.');
    return lastDot > 0 ? fileName.substring(lastDot) : '';
  }

  public getBaseName(): string {
    const fileName = this.getFileName();
    const lastDot = fileName.lastIndexOf('.');
    return lastDot > 0 ? fileName.substring(0, lastDot) : fileName;
  }

  private isValidPath(path: string): boolean {
    if (!path || path.length === 0) {
      return false;
    }

    // Não deve conter caracteres inválidos
    const invalidChars = /[<>:"|?*\x00-\x1f]/;
    if (invalidChars.test(path)) {
      return false;
    }

    // Não deve terminar com espaço ou ponto (exceto extensão)
    if (path.endsWith(' ') || (path.endsWith('.') && !path.includes('/.') && !path.startsWith('.'))) {
      return false;
    }

    return true;
  }

  private normalizePath(path: string): string {
    // Remove espaços no início/fim
    let normalized = path.trim();
    
    // Normaliza separadores (garante /)
    normalized = normalized.replace(/\\/g, '/');
    
    // Remove barras duplicadas
    normalized = normalized.replace(/\/+/g, '/');
    
    // Garante que começa com / (adiciona se não tiver)
    if (!normalized.startsWith('/')) {
      normalized = '/' + normalized;
    }
    
    // Garante que termina sem barra (exceto se for root)
    if (normalized.length > 1 && normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }

    return normalized;
  }

  public equals(other: FilePath): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }
}

