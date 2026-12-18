import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@propnexa/shared';
import * as jwt from 'jsonwebtoken';
import { getEnv } from '../config/env';
import { AppException } from './app.exception';
import type { AuthenticatedUser } from './auth.decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      user?: AuthenticatedUser;
    }>();
    const authHeader = req.headers.authorization;
    const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    if (!raw || !raw.startsWith('Bearer ')) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Missing or invalid authorization header.',
      );
    }
    const token = raw.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Missing access token.',
      );
    }

    try {
      const payload = jwt.verify(token, getEnv().JWT_ACCESS_SECRET) as AuthenticatedUser;
      req.user = payload;
      return true;
    } catch {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Access token is invalid or expired.',
      );
    }
  }
}
