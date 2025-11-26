/* eslint-disable prettier/prettier */

export enum AgentStatusEnum {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export class AgentStatus {
  private readonly _value: AgentStatusEnum;

  constructor(value: AgentStatusEnum | string) {
    if (typeof value === 'string') {
      const enumValue = AgentStatusEnum[value as keyof typeof AgentStatusEnum];
      if (!enumValue) {
        throw new Error(`Status de agente inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): AgentStatusEnum {
    return this._value;
  }

  public isPending(): boolean {
    return this._value === AgentStatusEnum.PENDING;
  }

  public isRunning(): boolean {
    return this._value === AgentStatusEnum.RUNNING;
  }

  public isCompleted(): boolean {
    return this._value === AgentStatusEnum.COMPLETED;
  }

  public isFailed(): boolean {
    return this._value === AgentStatusEnum.FAILED;
  }

  public isCancelled(): boolean {
    return this._value === AgentStatusEnum.CANCELLED;
  }

  public isFinished(): boolean {
    return [
      AgentStatusEnum.COMPLETED,
      AgentStatusEnum.FAILED,
      AgentStatusEnum.CANCELLED,
    ].includes(this._value);
  }

  public canTransitionTo(newStatus: AgentStatus): boolean {
    const validTransitions: Record<AgentStatusEnum, AgentStatusEnum[]> = {
      [AgentStatusEnum.PENDING]: [
        AgentStatusEnum.RUNNING,
        AgentStatusEnum.CANCELLED,
      ],
      [AgentStatusEnum.RUNNING]: [
        AgentStatusEnum.COMPLETED,
        AgentStatusEnum.FAILED,
        AgentStatusEnum.CANCELLED,
      ],
      [AgentStatusEnum.COMPLETED]: [],
      [AgentStatusEnum.FAILED]: [
        AgentStatusEnum.PENDING,
      ],
      [AgentStatusEnum.CANCELLED]: [],
    };

    return validTransitions[this._value]?.includes(newStatus._value) ?? false;
  }

  public equals(other: AgentStatus): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): AgentStatus {
    return new AgentStatus(value);
  }
}

