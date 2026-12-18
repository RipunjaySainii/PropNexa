import { z } from 'zod';
import { SELF_REGISTER_PARTNER_KINDS } from '../enums';
import { normalizePhoneToE164 } from '../phone';

const phoneField = z
  .string()
  .min(10)
  .max(24)
  .transform((val, ctx) => {
    try {
      return normalizePhoneToE164(val);
    } catch (err) {
      ctx.addIssue({
        code: 'custom',
        message: err instanceof Error ? err.message : 'Invalid phone number',
      });
      return z.NEVER;
    }
  });

export const registerPartnerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    phone: phoneField,
    email: z.string().trim().toLowerCase().email().max(255).optional(),
    password: z.string().min(8).max(128),
    partnerKind: z.enum(SELF_REGISTER_PARTNER_KINDS),
    primaryCityId: z.string().uuid().optional(),
  })
  .strict();

export type RegisterPartnerInput = z.infer<typeof registerPartnerSchema>;

export const sendOtpSchema = z
  .object({
    phone: phoneField,
    purpose: z.enum(['SIGNUP', 'LOGIN']),
  })
  .strict();

export type SendOtpInput = z.infer<typeof sendOtpSchema>;

export const verifyOtpSchema = z
  .object({
    phone: phoneField,
    purpose: z.enum(['SIGNUP', 'LOGIN']),
    code: z.string().trim().regex(/^[0-9]{6}$/, 'OTP code must be 6 digits'),
  })
  .strict();

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).max(255),
    password: z.string().min(1).max(128),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const mfaVerifySchema = z
  .object({
    tempMfaToken: z.string().min(10).optional(),
    code: z.string().trim().regex(/^[0-9]{6}$/, 'TOTP code must be 6 digits'),
  })
  .strict();

export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;
