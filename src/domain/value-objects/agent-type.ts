/* eslint-disable prettier/prettier */

export enum AgentTypeEnum {
  INTERVIEWER = 'INTERVIEWER',
  PLANNER = 'PLANNER',
  ENGINEER = 'ENGINEER',
  TASK = 'TASK',
  CODE = 'CODE',
  UX = 'UX',
  INFRA = 'INFRA',
  SUGGEST = 'SUGGEST',
  TEST = 'TEST',
  DOC = 'DOC',
  REVIEW = 'REVIEW',
  MEMORY = 'MEMORY',
}

export class AgentType {
  private readonly _value: AgentTypeEnum;

  constructor(value: AgentTypeEnum | string) {
    if (typeof value === 'string') {
      const enumValue = AgentTypeEnum[value as keyof typeof AgentTypeEnum];
      if (!enumValue) {
        throw new Error(`Tipo de agente inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): AgentTypeEnum {
    return this._value;
  }

  public isInterviewerAgent(): boolean {
    return this._value === AgentTypeEnum.INTERVIEWER;
  }

  public isPlanningAgent(): boolean {
    return this._value === AgentTypeEnum.PLANNER || this._value === AgentTypeEnum.TASK;
  }

  public isEngineeringAgent(): boolean {
    return this._value === AgentTypeEnum.ENGINEER;
  }

  public isCodeGenerationAgent(): boolean {
    return this._value === AgentTypeEnum.CODE || this._value === AgentTypeEnum.UX;
  }

  public isRealTimeAgent(): boolean {
    return this._value === AgentTypeEnum.SUGGEST;
  }

  public equals(other: AgentType): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): AgentType {
    return new AgentType(value);
  }
}

