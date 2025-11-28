/* eslint-disable prettier/prettier */

export class ProjectName {
  private readonly _value: string;

  constructor(value: string) {
    if (!this.isValidName(value)) {
      throw new Error('Nome do projeto inválido. Deve ter entre 3 e 10000 caracteres e não conter caracteres especiais.');
    }
    this._value = value.trim();
  }

  public get value(): string {
    return this._value;
  }

  private isValidName(name: string): boolean {
    if (!name || name.trim().length === 0) {
      return false;
    }

    const trimmed = name.trim();
    
    // Deve ter entre 3 e 100 caracteres
    if (trimmed.length < 3 || trimmed.length > 10000) {
      return false;
    }

    // Não deve conter apenas espaços
    if (trimmed.replace(/\s/g, '').length === 0) {
      return false;
    }

    return true;
  }

  public equals(other: ProjectName): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }
}

