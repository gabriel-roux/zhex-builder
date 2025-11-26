import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { JwtModule } from '../auth';
import { IpMiddleware } from './middleware/ip.middleware';
import { MulterMiddleware } from './middleware/multer.middleware';
import { ProvidersModule } from '../../application/providers/providers.module';
import { AdaptersModule } from '../adapters/adapters.module';
import { BuilderProjectsController } from './controllers/builder-projects.controller';
import { BuilderMessagesController } from './controllers/builder-messages.controller';
import { BuilderSnapshotsController } from './controllers/builder-snapshots.controller';
import { BuilderFilesController } from './controllers/builder-files.controller';
import { BuilderBuildsController } from './controllers/builder-builds.controller';
import { BuilderLogsController } from './controllers/builder-logs.controller';
import { BuilderAutofixController } from './controllers/builder-autofix.controller';
import { BuilderPreviewController } from './controllers/builder-preview.controller';
import { BuilderStatusController } from './controllers/builder-status.controller';
import { EventDispatcher } from '../../shared/events/event-dispatcher';
import { BuilderEventListeners } from '../../shared/events/event-listeners';

@Module({
  imports: [DatabaseModule, JwtModule, ProvidersModule, AdaptersModule],
  providers: [
    IpMiddleware,
    MulterMiddleware,
    EventDispatcher,
    BuilderEventListeners,
  ],
  controllers: [
    BuilderProjectsController,
    BuilderMessagesController,
    BuilderSnapshotsController,
    BuilderFilesController,
    BuilderBuildsController,
    BuilderLogsController,
    BuilderAutofixController,
    BuilderPreviewController,
    BuilderStatusController,
  ],
  exports: [EventDispatcher],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(IpMiddleware)
      .forRoutes('*')
      .apply(MulterMiddleware)
      .forRoutes('*');
  }
}
