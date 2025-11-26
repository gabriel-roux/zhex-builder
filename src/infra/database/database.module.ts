/* eslint-disable prettier/prettier */

import { Module } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { IBuilderProjectRepository } from '../../application/repositories/builder-project.repository.interface';
import { IBuilderContextRepository } from '../../application/repositories/builder-context.repository.interface';
import { IBuilderFileRepository } from '../../application/repositories/builder-file.repository.interface';
import { IBuilderAgentRunRepository } from '../../application/repositories/builder-agent-run.repository.interface';
import { IBuilderConversationRepository } from '../../application/repositories/builder-conversation.repository.interface';
import { IBuilderSnapshotRepository } from '../../application/repositories/builder-snapshot.repository.interface';
import { IBuilderLogRepository } from '../../application/repositories/builder-log.repository.interface';
import { IBuilderErrorRepository } from '../../application/repositories/builder-error.repository.interface';
import { IBuilderAutoFixRepository } from '../../application/repositories/builder-auto-fix.repository.interface';
import { IBuilderPreviewRepository } from '../../application/repositories/builder-preview.repository.interface';
import { PrismaBuilderProjectRepository } from './prisma/repositories/prisma-builder-project-repository';
import { PrismaBuilderContextRepository } from './prisma/repositories/prisma-builder-context-repository';
import { PrismaBuilderFileRepository } from './prisma/repositories/prisma-builder-file-repository';
import { PrismaBuilderAgentRunRepository } from './prisma/repositories/prisma-builder-agent-run-repository';
import { PrismaBuilderConversationRepository } from './prisma/repositories/prisma-builder-conversation-repository';
import { PrismaBuilderSnapshotRepository } from './prisma/repositories/prisma-builder-snapshot-repository';
import { PrismaBuilderLogRepository } from './prisma/repositories/prisma-builder-log-repository';
import { PrismaBuilderErrorRepository } from './prisma/repositories/prisma-builder-error-repository';
import { PrismaBuilderAutoFixRepository } from './prisma/repositories/prisma-builder-auto-fix-repository';
import { PrismaBuilderPreviewRepository } from './prisma/repositories/prisma-builder-preview-repository';

@Module({
  providers: [
    PrismaService,
    {
      provide: IBuilderProjectRepository,
      useClass: PrismaBuilderProjectRepository,
    },
    {
      provide: IBuilderContextRepository,
      useClass: PrismaBuilderContextRepository,
    },
    {
      provide: IBuilderFileRepository,
      useClass: PrismaBuilderFileRepository,
    },
    {
      provide: IBuilderAgentRunRepository,
      useClass: PrismaBuilderAgentRunRepository,
    },
    {
      provide: IBuilderConversationRepository,
      useClass: PrismaBuilderConversationRepository,
    },
    {
      provide: IBuilderSnapshotRepository,
      useClass: PrismaBuilderSnapshotRepository,
    },
    {
      provide: IBuilderLogRepository,
      useClass: PrismaBuilderLogRepository,
    },
    {
      provide: IBuilderErrorRepository,
      useClass: PrismaBuilderErrorRepository,
    },
    {
      provide: IBuilderAutoFixRepository,
      useClass: PrismaBuilderAutoFixRepository,
    },
    {
      provide: IBuilderPreviewRepository,
      useClass: PrismaBuilderPreviewRepository,
    },
  ],
  exports: [
    PrismaService,
    IBuilderProjectRepository,
    IBuilderContextRepository,
    IBuilderFileRepository,
    IBuilderAgentRunRepository,
    IBuilderConversationRepository,
    IBuilderSnapshotRepository,
    IBuilderLogRepository,
    IBuilderErrorRepository,
    IBuilderAutoFixRepository,
    IBuilderPreviewRepository,
  ],
})
export class DatabaseModule {}

