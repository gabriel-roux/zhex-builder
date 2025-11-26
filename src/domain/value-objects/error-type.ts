/* eslint-disable prettier/prettier */

export enum ErrorTypeEnum {
  SYNTAX = 'SYNTAX',
  DEPENDENCY = 'DEPENDENCY',
  BUILD = 'BUILD',
  RUNTIME = 'RUNTIME',
  VALIDATION = 'VALIDATION',
  OTHER = 'OTHER',
}

export class ErrorType {
  private _value: ErrorTypeEnum;

  constructor(value: ErrorTypeEnum | string) {
    if (typeof value === 'string') {
      const upperValue = value.toUpperCase() as ErrorTypeEnum;
      if (!Object.values(ErrorTypeEnum).includes(upperValue)) {
        throw new Error(`Invalid error type: ${value}`);
      }
      this._value = upperValue;
    } else {
      this._value = value;
    }
  }

  public get value(): ErrorTypeEnum {
    return this._value;
  }

  public toString(): string {
    return this._value;
  }

  public equals(other: ErrorType): boolean {
    return this._value === other._value;
  }

  public isSyntaxError(): boolean {
    return this._value === ErrorTypeEnum.SYNTAX;
  }

  public isDependencyError(): boolean {
    return this._value === ErrorTypeEnum.DEPENDENCY;
  }

  public isBuildError(): boolean {
    return this._value === ErrorTypeEnum.BUILD;
  }

  public isRuntimeError(): boolean {
    return this._value === ErrorTypeEnum.RUNTIME;
  }

  public isValidationError(): boolean {
    return this._value === ErrorTypeEnum.VALIDATION;
  }
}

