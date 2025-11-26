/* eslint-disable prettier/prettier */

import { randomUUID } from 'crypto';
import { AutoFixType, AutoFixTypeEnum } from '../value-objects/auto-fix-type';
import { AutoFixApplyStatus, AutoFixApplyStatusEnum } from '../value-objects/auto-fix-apply-status';

interface BuilderAutoFixProps {
  projectId: string;
  errorId?: string;
  filePath: string;
  diff: string;
  summary: string;
  fixType: AutoFixType;
  applied?: boolean;
  appliedAt?: Date;
  applyStatus?: AutoFixApplyStatus;
  attempts?: number;
}

export class BuilderAutoFix {
  private _id: string;
  private props: BuilderAutoFixProps;
  private _createdAt: Date;

  constructor(props: BuilderAutoFixProps, id?: string, createdAt?: Date) {
    this._id = id || randomUUID();
    this._createdAt = createdAt || new Date();

    this.props = {
      ...props,
      applied: props.applied ?? false,
      applyStatus: props.applyStatus || new AutoFixApplyStatus(AutoFixApplyStatusEnum.PENDING),
      attempts: props.attempts ?? 0,
    };
  }

  public get id(): string {
    return this._id;
  }

  public get projectId(): string {
    return this.props.projectId;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get errorId(): string | undefined {
    return this.props.errorId;
  }

  public set errorId(errorId: string | undefined) {
    this.props.errorId = errorId;
  }

  public get filePath(): string {
    return this.props.filePath;
  }

  public set filePath(filePath: string) {
    this.props.filePath = filePath;
  }

  public get diff(): string {
    return this.props.diff;
  }

  public set diff(diff: string) {
    this.props.diff = diff;
  }

  public get summary(): string {
    return this.props.summary;
  }

  public set summary(summary: string) {
    this.props.summary = summary;
  }

  public set fixType(fixType: AutoFixTypeEnum | string) {
    this.props.fixType = typeof fixType === 'string' ? new AutoFixType(fixType) : new AutoFixType(fixType);
  }

  public get fixType(): AutoFixTypeEnum {
    return this.props.fixType.value;
  }

  public get fixTypeObject(): AutoFixType {
    return this.props.fixType;
  }

  public get applied(): boolean {
    return this.props.applied ?? false;
  }

  public markAsUnapplied(): void {
    this.props.applied = false;
    this.props.appliedAt = undefined;
  }

  public get appliedAt(): Date | undefined {
    return this.props.appliedAt;
  }

  public set applyStatus(applyStatus: AutoFixApplyStatusEnum | string) {
    this.props.applyStatus = typeof applyStatus === 'string' ? new AutoFixApplyStatus(applyStatus) : new AutoFixApplyStatus(applyStatus);
  }

  public get applyStatus(): AutoFixApplyStatusEnum {
    return this.props.applyStatus.value;
  }

  public get applyStatusObject(): AutoFixApplyStatus {
    return this.props.applyStatus;
  }

  public get attempts(): number {
    return this.props.attempts ?? 0;
  }

  public incrementAttempts(): void {
    this.props.attempts = (this.props.attempts ?? 0) + 1;
  }

  public markAsApplied(): void {
    this.props.applied = true;
    this.props.appliedAt = new Date();
    this.props.applyStatus = new AutoFixApplyStatus(AutoFixApplyStatusEnum.APPLIED);
  }

  public markAsFailed(): void {
    this.props.applyStatus = new AutoFixApplyStatus(AutoFixApplyStatusEnum.FAILED);
    this.incrementAttempts();
  }

  public markAsVerified(): void {
    this.props.applyStatus = new AutoFixApplyStatus(AutoFixApplyStatusEnum.VERIFIED);
  }

  public markAsInvalidated(): void {
    this.props.applyStatus = new AutoFixApplyStatus(AutoFixApplyStatusEnum.INVALIDATED);
  }

  public static create(
    projectId: string,
    filePath: string,
    diff: string,
    summary: string,
    fixType: AutoFixTypeEnum | string,
    options?: {
      errorId?: string;
    },
    id?: string,
  ): BuilderAutoFix {
    return new BuilderAutoFix(
      {
        projectId,
        filePath,
        diff,
        summary,
        fixType: typeof fixType === 'string' ? new AutoFixType(fixType) : new AutoFixType(fixType),
        errorId: options?.errorId,
      },
      id,
    );
  }
}

