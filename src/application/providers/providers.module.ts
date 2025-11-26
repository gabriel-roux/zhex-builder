/* eslint-disable prettier/prettier */

import { Module } from '@nestjs/common';
import { ZhalaPromptsProvider } from './zhala-prompts.provider';
import { XyronPromptsProvider } from './xyron-prompts.provider';

@Module({
  providers: [ZhalaPromptsProvider, XyronPromptsProvider],
  exports: [ZhalaPromptsProvider, XyronPromptsProvider],
})
export class ProvidersModule {}

