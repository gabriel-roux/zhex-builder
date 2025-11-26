/* eslint-disable prettier/prettier */

export enum MessageRoleEnum {
  USER = 'USER',
  AGENT = 'AGENT',
  SYSTEM = 'SYSTEM',
}

export class MessageRole {
  private readonly _value: MessageRoleEnum;

  constructor(value: MessageRoleEnum | string) {
    if (typeof value === 'string') {
      const enumValue = MessageRoleEnum[value as keyof typeof MessageRoleEnum];
      if (!enumValue) {
        throw new Error(`Role de mensagem inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): MessageRoleEnum {
    return this._value;
  }

  public isUser(): boolean {
    return this._value === MessageRoleEnum.USER;
  }

  public isAgent(): boolean {
    return this._value === MessageRoleEnum.AGENT;
  }

  public isSystem(): boolean {
    return this._value === MessageRoleEnum.SYSTEM;
  }

  public equals(other: MessageRole): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): MessageRole {
    return new MessageRole(value);
  }
}

