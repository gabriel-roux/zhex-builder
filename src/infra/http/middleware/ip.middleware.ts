import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class IpMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const cfIP = req.headers['cf-connecting-ip'] as string;
    const forwardedIPs = req.headers['x-forwarded-for'] as string;
    const remoteIP = req.connection.remoteAddress;

    const ip =
      cfIP || (forwardedIPs ? forwardedIPs.split(',')[0] : null) || remoteIP;

    // Anexe o IP ao objeto de solicitação
    req['clientIp'] = ip;

    next();
  }
}
