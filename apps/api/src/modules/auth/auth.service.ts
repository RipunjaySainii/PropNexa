import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  isAdminRole,
  isPartnerRole,
  normalizePhoneToE164,
  type LoginInput,
  type PartnerKind,
  type RegisterPartnerInput,
  type SendOtpInput,
  type UserRole,
  type VerifyOtpInput,
} from '@propnexa/shared';
import * as argon2 from 'argon2';
import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import * as jwt from 'jsonwebtoken';
import { generateSecret, generateURI, verify as otplibVerify } from 'otplib';
import * as QRCode from 'qrcode';
import { OTP_SENDER, type OtpSender } from '../../adapters/otp-sender.adapter';
import { AppException } from '../../common/app.exception';
import { AuditService } from '../../common/audit.service';
import type { AuthenticatedUser } from '../../common/auth.decorators';
import {
  constantTimeEqualHex,
  decryptField,
  encryptField,
  generateOpaqueToken,
  generateOtpCode,
  hashOpaqueToken,
  hmacSha256,
} from '../../common/crypto.util';
import { getEnv } from '../../config/env';
import { DRIZZLE_DB, type DrizzleDb } from '../../db/db.module';
import {
  builderMembers,
  otpChallenges,
  partnerProfiles,
  refreshSessions,
  users,
} from '../../db/schema';

export const REFRESH_COOKIE_NAME = 'pnx_refresh';

const OTP_TTL_MINUTES = 10;
const OTP_RATE_LIMIT_MAX = 3;
const OTP_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export interface RequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

function partnerKindToRole(kind: PartnerKind): UserRole {
  switch (kind) {
    case 'FREELANCER':
      return 'INDIVIDUAL_FREELANCER';
    case 'CONSULTANT':
      return 'PROPERTY_CONSULTANT';
    case 'DEALER_ADMIN':
      return 'DEALER_ADMIN';
    case 'AGENCY_MEMBER':
      return 'AGENCY_MEMBER';
  }
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDb,
    @Inject(OTP_SENDER) private readonly otpSender: OtpSender,
    private readonly audit: AuditService,
  ) {}

  private signAccessToken(
    user: { id: string; role: UserRole; email: string | null; phoneE164: string },
    mfaVerified: boolean,
  ): string {
    const env = getEnv();
    const payload: AuthenticatedUser = {
      sub: user.id,
      role: user.role,
      email: user.email,
      phoneE164: user.phoneE164,
      mfa_verified: mfaVerified,
      tokenType: 'access',
    };
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'],
    });
  }

  private signTempMfaToken(user: {
    id: string;
    role: UserRole;
    email: string | null;
    phoneE164: string;
  }): string {
    const env = getEnv();
    const payload: AuthenticatedUser = {
      sub: user.id,
      role: user.role,
      email: user.email,
      phoneE164: user.phoneE164,
      mfa_verified: false,
      tokenType: 'mfa_temp',
    };
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
  }

  private async issueRefreshSession(userId: string, meta: RequestMeta): Promise<string> {
    const env = getEnv();
    const rawToken = generateOpaqueToken(48);
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.db.insert(refreshSessions).values({
      userId,
      tokenHash,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      expiresAt,
    });
    return rawToken;
  }

  private async sanitizeUser(userId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        phoneE164: users.phoneE164,
        fullName: users.fullName,
        role: users.role,
        status: users.status,
        totpEnabled: users.totpEnabled,
        preferredLanguage: users.preferredLanguage,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'User not found.');
    }

    let partnerProfile: {
      partnerKind: string;
      kycStatus: string;
      currentTierCache: string;
    } | null = null;

    if (isPartnerRole(user.role)) {
      const [pp] = await this.db
        .select({
          partnerKind: partnerProfiles.partnerKind,
          kycStatus: partnerProfiles.kycStatus,
          currentTierCache: partnerProfiles.currentTierCache,
        })
        .from(partnerProfiles)
        .where(eq(partnerProfiles.userId, user.id))
        .limit(1);
      partnerProfile = pp ?? null;
    }

    const memberships =
      user.role === 'BUILDER_USER'
        ? await this.db
            .select({
              builderId: builderMembers.builderId,
              memberRole: builderMembers.memberRole,
            })
            .from(builderMembers)
            .where(and(eq(builderMembers.userId, user.id), eq(builderMembers.isActive, true)))
        : [];

    return {
      ...user,
      partnerProfile,
      builderMemberships: memberships,
    };
  }

  async registerPartner(input: RegisterPartnerInput, meta: RequestMeta) {
    const role = partnerKindToRole(input.partnerKind);
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

    // Check uniqueness cleanly before insert
    const [existingPhone] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phoneE164, input.phone))
      .limit(1);
    if (existingPhone) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.VALIDATION_ERROR,
        'An account with this phone number already exists.',
      );
    }

    if (input.email) {
      const [existingEmail] = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);
      if (existingEmail) {
        throw new AppException(
          HttpStatus.CONFLICT,
          ERROR_CODES.VALIDATION_ERROR,
          'An account with this email already exists.',
        );
      }
    }

    const [created] = await this.db.transaction(async (tx) => {
      const rows = await tx
        .insert(users)
        .values({
          fullName: input.fullName,
          phoneE164: input.phone,
          email: input.email ?? null,
          passwordHash,
          role,
          status: 'PENDING_VERIFICATION',
        })
        .returning({
          id: users.id,
          role: users.role,
          phoneE164: users.phoneE164,
          email: users.email,
        });

      await tx.insert(partnerProfiles).values({
        userId: rows[0].id,
        partnerKind: input.partnerKind,
        primaryCityId: input.primaryCityId ?? null,
        kycStatus: 'NOT_SUBMITTED',
      });

      return rows;
    });

    await this.audit.log({
      actorUserId: created.id,
      actorRole: created.role,
      action: 'PARTNER_REGISTERED',
      entityType: 'user',
      entityId: created.id,
      afterJson: { role: created.role, partnerKind: input.partnerKind },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    const otpInfo = await this.sendOtp(
      { phone: input.phone, purpose: 'SIGNUP' },
      meta,
    );

    return {
      userId: created.id,
      role: created.role,
      status: 'PENDING_VERIFICATION',
      otpChallengeId: otpInfo.challengeId,
      expiresAt: otpInfo.expiresAt,
    };
  }

  async sendOtp(input: SendOtpInput, _meta: RequestMeta) {
    const windowStart = new Date(Date.now() - OTP_RATE_LIMIT_WINDOW_MS);
    const recent = await this.db
      .select({ id: otpChallenges.id })
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.phoneE164, input.phone),
          gte(otpChallenges.createdAt, windowStart),
        ),
      );

    if (recent.length >= OTP_RATE_LIMIT_MAX) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        ERROR_CODES.RATE_LIMITED,
        'Too many OTP requests. Please wait before trying again.',
      );
    }

    const code = generateOtpCode();
    const codeHash = hmacSha256(code);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    const [challenge] = await this.db
      .insert(otpChallenges)
      .values({
        purpose: input.purpose,
        phoneE164: input.phone,
        codeHash,
        expiresAt,
      })
      .returning({ id: otpChallenges.id, expiresAt: otpChallenges.expiresAt });

    await this.otpSender.send({
      phoneE164: input.phone,
      purpose: input.purpose,
      code,
      expiresAt,
    });

    return {
      challengeId: challenge.id,
      expiresAt: challenge.expiresAt.toISOString(),
    };
  }

  async verifyOtp(input: VerifyOtpInput, meta: RequestMeta) {
    const [challenge] = await this.db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.phoneE164, input.phone),
          eq(otpChallenges.purpose, input.purpose),
          isNull(otpChallenges.verifiedAt),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);

    if (!challenge || challenge.expiresAt.getTime() < Date.now()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CONSENT_OTP_INVALID,
        'OTP challenge is missing or expired.',
      );
    }

    if (challenge.attemptsCount >= challenge.maxAttempts) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        ERROR_CODES.RATE_LIMITED,
        'Maximum OTP verification attempts exceeded.',
      );
    }

    const expectedHash = hmacSha256(input.code);
    const matches = constantTimeEqualHex(challenge.codeHash, expectedHash);
    if (!matches) {
      await this.db
        .update(otpChallenges)
        .set({ attemptsCount: challenge.attemptsCount + 1 })
        .where(eq(otpChallenges.id, challenge.id));
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CONSENT_OTP_INVALID,
        'Invalid OTP code.',
      );
    }

    await this.db
      .update(otpChallenges)
      .set({ verifiedAt: new Date() })
      .where(eq(otpChallenges.id, challenge.id));

    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.phoneE164, input.phone))
      .limit(1);

    if (!user) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.NOT_FOUND,
        'No user account found for this phone number.',
      );
    }

    if (user.status === 'SUSPENDED' || user.status === 'DELETED') {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN_ROLE,
        'This account is not active.',
      );
    }

    if (isAdminRole(user.role)) {
      const tempMfaToken = this.signTempMfaToken(user);
      return {
        mfaRequired: true,
        enrolled: user.totpEnabled,
        tempMfaToken,
        accessToken: null,
        refreshToken: null,
        user: await this.sanitizeUser(user.id),
      };
    }

    await this.db
      .update(users)
      .set({
        status: user.status === 'PENDING_VERIFICATION' ? 'ACTIVE' : user.status,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const accessToken = this.signAccessToken(user, false);
    const refreshToken = await this.issueRefreshSession(user.id, meta);

    await this.audit.log({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'AUTH_OTP_VERIFIED',
      entityType: 'user',
      entityId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return {
      mfaRequired: false,
      accessToken,
      refreshToken,
      user: await this.sanitizeUser(user.id),
    };
  }

  async login(input: LoginInput, meta: RequestMeta) {
    let userRow: typeof users.$inferSelect | undefined;
    if (input.identifier.includes('@')) {
      const [found] = await this.db
        .select()
        .from(users)
        .where(eq(users.email, input.identifier.toLowerCase()))
        .limit(1);
      userRow = found;
    } else {
      let phoneE164: string;
      try {
        phoneE164 = normalizePhoneToE164(input.identifier);
      } catch {
        throw new AppException(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODES.UNAUTHORIZED,
          'Invalid credentials.',
        );
      }
      const [found] = await this.db
        .select()
        .from(users)
        .where(eq(users.phoneE164, phoneE164))
        .limit(1);
      userRow = found;
    }

    if (!userRow || !userRow.passwordHash) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Invalid credentials.',
      );
    }

    const passwordValid = await argon2.verify(userRow.passwordHash, input.password);
    if (!passwordValid) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Invalid credentials.',
      );
    }

    if (userRow.status === 'SUSPENDED' || userRow.status === 'DELETED') {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN_ROLE,
        'This account is not active.',
      );
    }

    if (isAdminRole(userRow.role)) {
      const tempMfaToken = this.signTempMfaToken(userRow);
      await this.audit.log({
        actorUserId: userRow.id,
        actorRole: userRow.role,
        action: 'ADMIN_LOGIN_MFA_CHALLENGE',
        entityType: 'user',
        entityId: userRow.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
      });
      return {
        mfaRequired: true,
        enrolled: userRow.totpEnabled,
        tempMfaToken,
        accessToken: null,
        refreshToken: null,
        user: await this.sanitizeUser(userRow.id),
      };
    }

    await this.db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, userRow.id));

    const accessToken = this.signAccessToken(userRow, false);
    const refreshToken = await this.issueRefreshSession(userRow.id, meta);

    await this.audit.log({
      actorUserId: userRow.id,
      actorRole: userRow.role,
      action: 'AUTH_LOGIN',
      entityType: 'user',
      entityId: userRow.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return {
      mfaRequired: false,
      accessToken,
      refreshToken,
      user: await this.sanitizeUser(userRow.id),
    };
  }

  async enrollMfa(user: AuthenticatedUser, meta: RequestMeta) {
    if (!isAdminRole(user.role)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN_ROLE,
        'TOTP MFA enrollment is restricted to admin accounts.',
      );
    }

    const [dbUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, user.sub))
      .limit(1);
    if (!dbUser) {
      throw new AppException(HttpStatus.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'User not found.');
    }
    if (dbUser.totpEnabled) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.INVALID_STATE_TRANSITION,
        'TOTP MFA is already enabled for this account.',
      );
    }

    const secret = generateSecret();
    const label = dbUser.email ?? dbUser.phoneE164;
    const otpauthUri = generateURI({
      issuer: 'PropNexa Admin',
      label,
      secret,
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUri);

    await this.db
      .update(users)
      .set({ totpSecretEncrypted: encryptField(secret), totpEnabled: false })
      .where(eq(users.id, dbUser.id));

    await this.audit.log({
      actorUserId: dbUser.id,
      actorRole: dbUser.role,
      action: 'ADMIN_MFA_ENROLL_STARTED',
      entityType: 'user',
      entityId: dbUser.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return {
      secret,
      otpauthUri,
      qrDataUrl,
    };
  }

  async verifyMfa(tokenStr: string, code: string, meta: RequestMeta) {
    let payload: AuthenticatedUser;
    try {
      payload = jwt.verify(tokenStr, getEnv().JWT_ACCESS_SECRET) as AuthenticatedUser;
    } catch {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'MFA session token is invalid or expired.',
      );
    }

    if (!isAdminRole(payload.role)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN_ROLE,
        'TOTP MFA verification is restricted to admin accounts.',
      );
    }

    const [dbUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!dbUser || !dbUser.totpSecretEncrypted) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.MFA_REQUIRED,
        'TOTP MFA has not been enrolled yet.',
      );
    }

    const secret = decryptField(dbUser.totpSecretEncrypted);
    const verifyResult = await otplibVerify({ secret, token: code });
    const isValid =
      typeof verifyResult === 'boolean' ? verifyResult : verifyResult.valid;

    if (!isValid) {
      await this.audit.log({
        actorUserId: dbUser.id,
        actorRole: dbUser.role,
        action: 'ADMIN_MFA_VERIFY_FAILED',
        entityType: 'user',
        entityId: dbUser.id,
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
      });
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.MFA_REQUIRED,
        'Invalid TOTP verification code.',
      );
    }

    await this.db
      .update(users)
      .set({
        totpEnabled: true,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, dbUser.id));

    const accessToken = this.signAccessToken(dbUser, true);
    const refreshToken = await this.issueRefreshSession(dbUser.id, meta);

    await this.audit.log({
      actorUserId: dbUser.id,
      actorRole: dbUser.role,
      action: 'ADMIN_MFA_VERIFIED',
      entityType: 'user',
      entityId: dbUser.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return {
      accessToken,
      refreshToken,
      user: await this.sanitizeUser(dbUser.id),
    };
  }

  async refresh(rawRefreshToken: string | undefined, meta: RequestMeta) {
    if (!rawRefreshToken) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Missing refresh token.',
      );
    }

    const tokenHash = hashOpaqueToken(rawRefreshToken);
    const [session] = await this.db
      .select()
      .from(refreshSessions)
      .where(eq(refreshSessions.tokenHash, tokenHash))
      .limit(1);

    if (!session || session.revokedAt !== null || session.expiresAt.getTime() < Date.now()) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Refresh token is invalid, revoked, or expired.',
      );
    }

    const [dbUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!dbUser || dbUser.status === 'SUSPENDED' || dbUser.status === 'DELETED') {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        'Account is unavailable.',
      );
    }

    if (isAdminRole(dbUser.role) && !dbUser.totpEnabled) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.MFA_REQUIRED,
        'Admin TOTP MFA enrollment is required.',
      );
    }

    // Rotate refresh token atomically
    await this.db
      .update(refreshSessions)
      .set({ revokedAt: new Date() })
      .where(eq(refreshSessions.id, session.id));

    const newRefreshToken = await this.issueRefreshSession(dbUser.id, meta);
    const accessToken = this.signAccessToken(dbUser, isAdminRole(dbUser.role));

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: await this.sanitizeUser(dbUser.id),
    };
  }

  async logout(rawRefreshToken: string | undefined, meta: RequestMeta) {
    if (rawRefreshToken) {
      const tokenHash = hashOpaqueToken(rawRefreshToken);
      const [revoked] = await this.db
        .update(refreshSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshSessions.tokenHash, tokenHash), isNull(refreshSessions.revokedAt)))
        .returning({ userId: refreshSessions.userId });

      if (revoked) {
        await this.audit.log({
          actorUserId: revoked.userId,
          action: 'AUTH_LOGOUT',
          entityType: 'user',
          entityId: revoked.userId,
          requestId: meta.requestId,
          ipAddress: meta.ipAddress,
        });
      }
    }
    return { ok: true };
  }

  async me(user: AuthenticatedUser) {
    return {
      user: await this.sanitizeUser(user.sub),
      mfaVerified: user.mfa_verified,
      tokenType: user.tokenType,
    };
  }
}
