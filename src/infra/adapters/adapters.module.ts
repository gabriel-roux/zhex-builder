/* eslint-disable prettier/prettier */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AIAdapterFactory } from '../../application/factories/ai-adapter.factory';

@Module({
  imports: [ConfigModule],
  providers: [AIAdapterFactory],
  exports: [AIAdapterFactory],
})
export class AdaptersModule {}

