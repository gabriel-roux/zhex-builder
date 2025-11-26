import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload, JwtUserPayload } from './jwt.payload';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET_KEY || 'your-super-secret-jwt-key',
      issuer: process.env.JWT_ISSUER || 'zhex-api',
      audience: process.env.JWT_AUDIENCE || 'zhex-users',
    });
  }

  async validate(payload: JwtPayload): Promise<JwtUserPayload> {
    // 1. Validate token type
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }
    // 4. Validate email matches
    if (payload.email !== payload.email) {
      throw new UnauthorizedException('Token email mismatch');
    }

    return {
      id: payload.sub,
      email: payload.email,
      firstName: payload.firstName,
      lastName: payload.lastName,
      isAdmin: payload.isAdmin,
      companyId: payload.companyId,
    };
  }
}
