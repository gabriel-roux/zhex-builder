/* eslint-disable prettier/prettier */

export enum FileStatusEnum {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  NEEDS_UPDATE = 'NEEDS_UPDATE',
  DEPRECATED = 'DEPRECATED',
}

export class FileStatus {
  private readonly _value: FileStatusEnum;

  constructor(value: FileStatusEnum | string) {
    if (typeof value === 'string') {
      const enumValue = FileStatusEnum[value as keyof typeof FileStatusEnum];
      if (!enumValue) {
        throw new Error(`Status de arquivo inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): FileStatusEnum {
    return this._value;
  }

  public isDraft(): boolean {
    return this._value === FileStatusEnum.DRAFT;
  }

  public isApproved(): boolean {
    return this._value === FileStatusEnum.APPROVED;
  }

  public needsUpdate(): boolean {
    return this._value === FileStatusEnum.NEEDS_UPDATE;
  }

  public isDeprecated(): boolean {
    return this._value === FileStatusEnum.DEPRECATED;
  }

  public equals(other: FileStatus): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): FileStatus {
    return new FileStatus(value);
  }
}

