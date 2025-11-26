/* eslint-disable prettier/prettier */

export enum AutoFixApplyStatusEnum {
  PENDING = 'PENDING',
  APPLIED = 'APPLIED',
  FAILED = 'FAILED',
  VERIFIED = 'VERIFIED',
  INVALIDATED = 'INVALIDATED',
}

export class AutoFixApplyStatus {
  private _value: AutoFixApplyStatusEnum;

  constructor(value: AutoFixApplyStatusEnum | string) {
    if (typeof value === 'string') {
      const upperValue = value.toUpperCase() as AutoFixApplyStatusEnum;
      if (!Object.values(AutoFixApplyStatusEnum).includes(upperValue)) {
        throw new Error(`Invalid auto fix apply status: ${value}`);
      }
      this._value = upperValue;
    } else {
      this._value = value;
    }
  }

  public get value(): AutoFixApplyStatusEnum {
    return this._value;
  }

  public toString(): string {
    return this._value;
  }

  public equals(other: AutoFixApplyStatus): boolean {
    return this._value === other._value;
  }

  public isPending(): boolean {
    return this._value === AutoFixApplyStatusEnum.PENDING;
  }

  public isApplied(): boolean {
    return this._value === AutoFixApplyStatusEnum.APPLIED;
  }

  public isFailed(): boolean {
    return this._value === AutoFixApplyStatusEnum.FAILED;
  }

  public isVerified(): boolean {
    return this._value === AutoFixApplyStatusEnum.VERIFIED;
  }

  public isInvalidated(): boolean {
    return this._value === AutoFixApplyStatusEnum.INVALIDATED;
  }

  public canRetry(): boolean {
    return this._value === AutoFixApplyStatusEnum.PENDING || this._value === AutoFixApplyStatusEnum.FAILED;
  }
}

