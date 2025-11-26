/* eslint-disable prettier/prettier */

export enum AutoFixTypeEnum {
  EDIT_FILE = 'EDIT_FILE',
  REGENERATE_FILE = 'REGENERATE_FILE',
  ADD_DEPENDENCY = 'ADD_DEPENDENCY',
  REMOVE_DEPENDENCY = 'REMOVE_DEPENDENCY',
  CHANGE_IMPORT = 'CHANGE_IMPORT',
  REWRITE_BLOCK = 'REWRITE_BLOCK',
  ADD_MISSING_CODE = 'ADD_MISSING_CODE',
  FIX_SYNTAX = 'FIX_SYNTAX',
  UPDATE_CONFIG = 'UPDATE_CONFIG',
  CREATE_FILE = 'CREATE_FILE',
  DELETE_FILE = 'DELETE_FILE',
  REWRITE_MODULE = 'REWRITE_MODULE',
  REWRITE_SECTION = 'REWRITE_SECTION',
}

export class AutoFixType {
  private _value: AutoFixTypeEnum;

  constructor(value: AutoFixTypeEnum | string) {
    if (typeof value === 'string') {
      const upperValue = value.toUpperCase() as AutoFixTypeEnum;
      if (!Object.values(AutoFixTypeEnum).includes(upperValue)) {
        throw new Error(`Invalid auto fix type: ${value}`);
      }
      this._value = upperValue;
    } else {
      this._value = value;
    }
  }

  public get value(): AutoFixTypeEnum {
    return this._value;
  }

  public toString(): string {
    return this._value;
  }

  public equals(other: AutoFixType): boolean {
    return this._value === other._value;
  }

  public requiresFileEdit(): boolean {
    return [
      AutoFixTypeEnum.EDIT_FILE,
      AutoFixTypeEnum.REWRITE_BLOCK,
      AutoFixTypeEnum.ADD_MISSING_CODE,
      AutoFixTypeEnum.FIX_SYNTAX,
      AutoFixTypeEnum.CHANGE_IMPORT,
    ].includes(this._value);
  }

  public requiresFileRegeneration(): boolean {
    return this._value === AutoFixTypeEnum.REGENERATE_FILE;
  }

  public requiresDependencyChange(): boolean {
    return this._value === AutoFixTypeEnum.ADD_DEPENDENCY;
  }

  public requiresConfigChange(): boolean {
    return this._value === AutoFixTypeEnum.UPDATE_CONFIG;
  }
}

