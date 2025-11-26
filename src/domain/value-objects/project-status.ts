/* eslint-disable prettier/prettier */

export enum ProjectStatusEnum {
  PLANNING = 'PLANNING',
  DESIGNING = 'DESIGNING',
  CODING_PREP = 'CODING_PREP',
  CODING = 'CODING',
  TESTING = 'TESTING',
  REVIEWING = 'REVIEWING',
  DEPLOYING = 'DEPLOYING',
  COMPLETED = 'COMPLETED',
  PAUSED = 'PAUSED',
  ERROR = 'ERROR',
}

export class ProjectStatus {
  private readonly _value: ProjectStatusEnum;

  constructor(value: ProjectStatusEnum | string) {
    if (typeof value === 'string') {
      const enumValue = ProjectStatusEnum[value as keyof typeof ProjectStatusEnum];
      if (!enumValue) {
        throw new Error(`Status de projeto inválido: ${value}`);
      }
      this._value = enumValue;
    } else {
      this._value = value;
    }
  }

  public get value(): ProjectStatusEnum {
    return this._value;
  }

  public isActive(): boolean {
    return [
      ProjectStatusEnum.PLANNING,
      ProjectStatusEnum.DESIGNING,
      ProjectStatusEnum.CODING_PREP,
      ProjectStatusEnum.CODING,
      ProjectStatusEnum.TESTING,
      ProjectStatusEnum.REVIEWING,
      ProjectStatusEnum.DEPLOYING,
    ].includes(this._value);
  }

  public isCompleted(): boolean {
    return this._value === ProjectStatusEnum.COMPLETED;
  }

  public isPaused(): boolean {
    return this._value === ProjectStatusEnum.PAUSED;
  }

  public hasError(): boolean {
    return this._value === ProjectStatusEnum.ERROR;
  }

  public canTransitionTo(newStatus: ProjectStatus): boolean {
    // Lógica de transição de estados
    const validTransitions: Record<ProjectStatusEnum, ProjectStatusEnum[]> = {
      [ProjectStatusEnum.PLANNING]: [
        ProjectStatusEnum.DESIGNING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.DESIGNING]: [
        ProjectStatusEnum.CODING_PREP,
        ProjectStatusEnum.CODING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.CODING_PREP]: [
        ProjectStatusEnum.CODING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.CODING]: [
        ProjectStatusEnum.TESTING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.TESTING]: [
        ProjectStatusEnum.REVIEWING,
        ProjectStatusEnum.CODING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.REVIEWING]: [
        ProjectStatusEnum.DEPLOYING,
        ProjectStatusEnum.CODING,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.DEPLOYING]: [
        ProjectStatusEnum.COMPLETED,
        ProjectStatusEnum.PAUSED,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.COMPLETED]: [],
      [ProjectStatusEnum.PAUSED]: [
        ProjectStatusEnum.PLANNING,
        ProjectStatusEnum.DESIGNING,
        ProjectStatusEnum.CODING_PREP,
        ProjectStatusEnum.CODING,
        ProjectStatusEnum.ERROR,
      ],
      [ProjectStatusEnum.ERROR]: [
        ProjectStatusEnum.PLANNING,
        ProjectStatusEnum.PAUSED,
      ],
    };

    return validTransitions[this._value]?.includes(newStatus._value) ?? false;
  }

  public equals(other: ProjectStatus): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }

  public static fromString(value: string): ProjectStatus {
    return new ProjectStatus(value);
  }
}

