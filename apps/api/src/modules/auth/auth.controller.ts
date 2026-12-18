import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ERROR_CODES,
  loginSchema,
  mfaVerifySchema,
  registerPartnerSchema,
  sendOtpSchema,
  verifyOtpSchema,
  type LoginInput,
  type MfaVerifyInput,
  type RegisterPartnerInput,
  type SendOtpInput,
  type VerifyOtpInput,
} from '@propnexa/shared';
import type { CookieOptions, Response } from 'express';
import { AppException } from '../../common/app.exception';
import { CurrentUser, type AuthenticatedUser } from '../../common/auth.decorators';
import { JwtAuthGuard } from '../../common/jwt-auth.guard';
import type { RequestWithId } from '../../common/request-id.middleware';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { getEnv } from '../../config/env';
import { AuthService, REFRESH_COOKIE_NAME, type RequestMeta } from './auth.service';

function extractMeta(req: RequestWithId): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.requestId ?? null,
  };
}

function getRefreshCookieOptions(): CookieOptions {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register/partner')
  registerPartner(
    @Body(new ZodValidationPipe(registerPartnerSchema)) body: RegisterPartnerInput,
    @Req() req: RequestWithId,
  ) {
    return this.authService.registerPartner(body, extractMeta(req));
  }

  @Post('otp/send')
  @HttpCode(HttpStatus.OK)
  sendOtp(
    @Body(new ZodValidationPipe(sendOtpSchema)) body: SendOtpInput,
    @Req() req: RequestWithId,
  ) {
    return this.authService.sendOtp(body, extractMeta(req));
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body(new ZodValidationPipe(verifyOtpSchema)) body: VerifyOtpInput,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyOtp(body, extractMeta(req));
    if (result.refreshToken) {
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    }
    return {
      mfaRequired: result.mfaRequired,
      enrolled: 'enrolled' in result ? result.enrolled : undefined,
      tempMfaToken: 'tempMfaToken' in result ? result.tempMfaToken : undefined,
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body, extractMeta(req));
    if (result.refreshToken) {
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    }
    return {
      mfaRequired: result.mfaRequired,
      enrolled: 'enrolled' in result ? result.enrolled : undefined,
      tempMfaToken: 'tempMfaToken' in result ? result.tempMfaToken : undefined,
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('mfa/enroll')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  enrollMfa(@CurrentUser() user: AuthenticatedUser, @Req() req: RequestWithId) {
    return this.authService.enrollMfa(user, extractMeta(req));
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(
    @Body(new ZodValidationPipe(mfaVerifySchema)) body: MfaVerifyInput,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ) {
    const authHeader = req.header('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : undefined;
    const token = body.tempMfaToken ?? bearerToken;
    if (!token) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Missing temporary MFA token.',
      );
    }
    const result = await this.authService.verifyMfa(token, body.code, extractMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: RequestWithId & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await this.authService.refresh(rawToken, extractMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: RequestWithId & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await this.authService.logout(rawToken, extractMeta(req));
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return result;
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.me(user);
  }
}
