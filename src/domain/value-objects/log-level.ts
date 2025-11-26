/* eslint-disable prettier/prettier */

export enum LogLevelEnum {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL',
}

export class LogLevel {
  private readonly _value: LogLevelEnum;

  constructor(value: LogLevelEnum | string) {
    if (typeof value === 'string') {
      const enumValue = LogLevelEnum[value as keyof typeof LogLevelEnum];
      if (!enumValue) {
        throw new Error(`Nível de log inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): LogLevelEnum {
    return this._value;
  }

  public isError(): boolean {
    return this._value === LogLevelEnum.ERROR || this._value === LogLevelEnum.CRITICAL;
  }

  public isWarning(): boolean {
    return this._value === LogLevelEnum.WARN;
  }

  public isInfo(): boolean {
    return this._value === LogLevelEnum.INFO;
  }

  public isDebug(): boolean {
    return this._value === LogLevelEnum.DEBUG;
  }

  public getPriority(): number {
    const priorities = {
      [LogLevelEnum.DEBUG]: 0,
      [LogLevelEnum.INFO]: 1,
      [LogLevelEnum.WARN]: 2,
      [LogLevelEnum.ERROR]: 3,
      [LogLevelEnum.CRITICAL]: 4,
    };
    return priorities[this._value];
  }

  public equals(other: LogLevel): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): LogLevel {
    return new LogLevel(value);
  }
}

