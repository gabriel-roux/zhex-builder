import { Module } from '@nestjs/common';
import { JwtModule as NestJwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { DatabaseModule } from '../database/database.module';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtService } from './jwt.service';

@Module({
  imports: [
    DatabaseModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    NestJwtModule.register({
      secret: process.env.JWT_SECRET_KEY || 'your-super-secret-jwt-key',
      verifyOptions: {
        issuer: process.env.JWT_ISSUER || 'zhex-api',
        audience: process.env.JWT_AUDIENCE || 'zhex-users',
        algorithms: ['HS256'],
      },
    }),
  ],
  providers: [JwtStrategy, JwtAuthGuard, JwtService],
  exports: [JwtAuthGuard, NestJwtModule, JwtStrategy, JwtService],
})
export class JwtModule {}
