import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ERROR_CODES, type ApiErrorEnvelope, type ErrorCode } from '@propnexa/shared';
import type { Request, Response } from 'express';
import { AppException } from './app.exception';

function statusToCode(status: number): ErrorCode {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return ERROR_CODES.VALIDATION_ERROR;
    case HttpStatus.UNAUTHORIZED:
      return ERROR_CODES.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ERROR_CODES.FORBIDDEN_ROLE;
    case HttpStatus.NOT_FOUND:
      return ERROR_CODES.NOT_FOUND;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ERROR_CODES.RATE_LIMITED;
    default:
      return ERROR_CODES.INTERNAL_ERROR;
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId ?? 'req_unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ErrorCode = ERROR_CODES.INTERNAL_ERROR;
    let message = 'Internal server error';
    let details: Record<string, unknown> = {};

    if (exception instanceof AppException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const obj = body as Record<string, unknown>;
        if (typeof obj.message === 'string') {
          message = obj.message;
        } else if (Array.isArray(obj.message)) {
          message = obj.message.join('; ');
        }
        if (typeof obj.code === 'string' && obj.code in ERROR_CODES) {
          code = obj.code as ErrorCode;
        } else {
          code = statusToCode(status);
        }
        if (obj.details && typeof obj.details === 'object') {
          details = obj.details as Record<string, unknown>;
        }
      } else {
        code = statusToCode(status);
      }
    } else {
      const err = exception as { code?: string; message?: string; stack?: string };
      if (err?.code === '23505') {
        status = HttpStatus.CONFLICT;
        code = ERROR_CODES.DUPLICATE_ACTIVE_LEAD;
        message = 'A conflicting record already exists.';
      } else if (err?.code === '55000') {
        status = HttpStatus.CONFLICT;
        code = ERROR_CODES.IMMUTABLE_RESOURCE;
        message = err.message ?? 'Resource is immutable and cannot be modified.';
      } else {
        this.logger.error(
          `[${requestId}] Unhandled exception: ${err?.message ?? String(exception)}`,
          err?.stack,
        );
      }
    }

    const envelope: ApiErrorEnvelope = {
      error: {
        code,
        message,
        details,
        requestId,
      },
    };

    res.status(status).json(envelope);
  }
}
