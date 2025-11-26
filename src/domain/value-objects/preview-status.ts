/* eslint-disable prettier/prettier */

export enum PreviewStatusEnum {
  PENDING = 'PENDING',
  STARTING = 'STARTING',
  RUNNING = 'RUNNING',
  RESTARTING = 'RESTARTING',
  FAILED = 'FAILED',
  STOPPED = 'STOPPED',
}

export class PreviewStatus {
  private _value: PreviewStatusEnum;

  constructor(value: PreviewStatusEnum | string) {
    if (typeof value === 'string') {
      const upperValue = value.toUpperCase() as PreviewStatusEnum;
      if (!Object.values(PreviewStatusEnum).includes(upperValue)) {
        throw new Error(`Invalid preview status: ${value}`);
      }
      this._value = upperValue;
    } else {
      this._value = value;
    }
  }

  public get value(): PreviewStatusEnum {
    return this._value;
  }

  public toString(): string {
    return this._value;
  }

  public equals(other: PreviewStatus): boolean {
    return this._value === other._value;
  }

  public isPending(): boolean {
    return this._value === PreviewStatusEnum.PENDING;
  }

  public isStarting(): boolean {
    return this._value === PreviewStatusEnum.STARTING;
  }

  public isRunning(): boolean {
    return this._value === PreviewStatusEnum.RUNNING;
  }

  public isRestarting(): boolean {
    return this._value === PreviewStatusEnum.RESTARTING;
  }

  public isFailed(): boolean {
    return this._value === PreviewStatusEnum.FAILED;
  }

  public isStopped(): boolean {
    return this._value === PreviewStatusEnum.STOPPED;
  }

  public canStart(): boolean {
    return this._value === PreviewStatusEnum.PENDING || this._value === PreviewStatusEnum.STOPPED || this._value === PreviewStatusEnum.FAILED;
  }

  public canStop(): boolean {
    return this._value === PreviewStatusEnum.RUNNING || this._value === PreviewStatusEnum.STARTING;
  }
}

