/* eslint-disable prettier/prettier */

import { Module } from '@nestjs/common';
import { ZhalaPromptsProvider } from './zhala-prompts.provider';
import { XyronPromptsProvider } from './xyron-prompts.provider';
import { SharedUniversalPromptsProvider } from './shared-universal-prompts.provider';
import { HektorPromptsProvider } from './hektor-prompts.provider';

@Module({
  providers: [
    ZhalaPromptsProvider,
    XyronPromptsProvider,
    SharedUniversalPromptsProvider,
    HektorPromptsProvider,
  ],
  exports: [
    ZhalaPromptsProvider,
    XyronPromptsProvider,
    SharedUniversalPromptsProvider,
    HektorPromptsProvider,
  ],
})
export class ProvidersModule {}

