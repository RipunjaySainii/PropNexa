import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, isAdminRole } from '@propnexa/shared';
import { AppException } from './app.exception';
import type { AuthenticatedUser } from './auth.decorators';

@Injectable()
export class MfaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = req.user;
    if (!user) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Authentication required.',
      );
    }
    if (isAdminRole(user.role) && (!user.mfa_verified || user.tokenType !== 'access')) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.MFA_REQUIRED,
        'Admin accounts must complete TOTP MFA verification before accessing admin routes.',
      );
    }
    return true;
  }
}
