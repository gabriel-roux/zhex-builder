import { Injectable } from '@nestjs/common';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import {
  JwtPayload,
} from './jwt.payload';

@Injectable()
export class JwtService {
  constructor(private readonly nestJwtService: NestJwtService) {}

  isTokenExpired(token: string): boolean {
    try {
      const decoded = this.nestJwtService.decode(token) as JwtPayload;
      if (!decoded.exp) {
        return true;
      }

      const currentTime = Math.floor(Date.now() / 1000);
      return decoded.exp < currentTime;
    } catch (error) {
      return true;
    }
  }

  getTokenExpirationTime(token: string): Date | null {
    try {
      const decoded = this.nestJwtService.decode(token) as JwtPayload;
      if (!decoded.exp) {
        return null;
      }

      return new Date(decoded.exp * 1000);
    } catch (error) {
      return null;
    }
  }

  getTokenIssuedTime(token: string): Date | null {
    try {
      const decoded = this.nestJwtService.decode(token) as JwtPayload;
      if (!decoded.iat) {
        return null;
      }

      return new Date(decoded.iat * 1000);
    } catch (error) {
      return null;
    }
  }

  getTokenType(token: string): string | null {
    try {
      const decoded = this.nestJwtService.decode(token) as JwtPayload;
      return decoded.type || null;
    } catch (error) {
      return null;
    }
  }

  getTokenUserId(token: string): string | null {
    try {
      const decoded = this.nestJwtService.decode(token) as JwtPayload;
      return decoded.sub || null;
    } catch (error) {
      return null;
    }
  }
}
