import { Injectable, Logger } from '@nestjs/common';
import type { OtpPurpose } from '@propnexa/shared';

export const OTP_SENDER = Symbol('OTP_SENDER');

export interface OtpDispatchPayload {
  phoneE164: string;
  purpose: OtpPurpose;
  code: string;
  expiresAt: Date;
}

export interface OtpSender {
  send(payload: OtpDispatchPayload): Promise<void>;
}

@Injectable()
export class ConsoleOtpSender implements OtpSender {
  private readonly logger = new Logger(ConsoleOtpSender.name);
  readonly lastDispatched = new Map<string, OtpDispatchPayload>();

  async send(payload: OtpDispatchPayload): Promise<void> {
    this.lastDispatched.set(`${payload.purpose}:${payload.phoneE164}`, payload);
    this.logger.log(
      `[DEV OTP] purpose=${payload.purpose} phone=${payload.phoneE164} code=${payload.code} expiresAt=${payload.expiresAt.toISOString()}`,
    );
  }
}
