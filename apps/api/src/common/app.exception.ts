import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@propnexa/shared';

export class AppException extends HttpException {
  readonly code: ErrorCode;
  readonly details: Record<string, unknown>;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super({ code, message, details }, status);
    this.code = code;
    this.details = details;
  }
}
