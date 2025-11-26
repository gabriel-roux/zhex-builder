import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtUserPayload } from './jwt.payload';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtUserPayload | undefined, ctx: ExecutionContext) => {
    const isHttp = ctx.getType() === 'http';
    const isWs = ctx.getType() === 'ws';

    let user: JwtUserPayload | undefined;

    if (isHttp) {
      const request = ctx
        .switchToHttp()
        .getRequest<{ user?: JwtUserPayload }>();
      user = request.user;
    } else if (isWs) {
      const client = ctx
        .switchToWs()
        .getClient<{ data: { user?: JwtUserPayload } }>();
      user = client.data?.user;
    }

    return data ? user?.[data] : user;
  },
);

// Alias for backward compatibility
export const User = CurrentUser;
