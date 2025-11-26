import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpModule } from './infra/http/http.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000, // 60 segundos
        limit: 500, // 100 requisições por fingerprint
      },
      {
        name: 'public',
        ttl: 60000, // 60 segundos
        limit: 400, // 60 requisições para endpoints públicos (mais restritivo)
      },
    ]),
    HttpModule,
  ],
})
export class AppModule {}
