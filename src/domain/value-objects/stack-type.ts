/* eslint-disable prettier/prettier */

export enum StackTypeEnum {
  FRONTEND_ONLY = 'FRONTEND_ONLY',
  BACKEND_ONLY = 'BACKEND_ONLY',
  FULLSTACK = 'FULLSTACK',
  MOBILE = 'MOBILE',
  DESKTOP = 'DESKTOP',
}

export class StackType {
  private readonly _value: StackTypeEnum;

  constructor(value: StackTypeEnum | string) {
    if (typeof value === 'string') {
      const enumValue = StackTypeEnum[value as keyof typeof StackTypeEnum];
      if (!enumValue) {
        throw new Error(`Tipo de stack inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): StackTypeEnum {
    return this._value;
  }

  public isFullStack(): boolean {
    return this._value === StackTypeEnum.FULLSTACK;
  }

  public isFrontendOnly(): boolean {
    return this._value === StackTypeEnum.FRONTEND_ONLY;
  }

  public isBackendOnly(): boolean {
    return this._value === StackTypeEnum.BACKEND_ONLY;
  }

  public isMobile(): boolean {
    return this._value === StackTypeEnum.MOBILE;
  }

  public isDesktop(): boolean {
    return this._value === StackTypeEnum.DESKTOP;
  }

  public equals(other: StackType): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): StackType {
    return new StackType(value);
  }
}

