import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import * as jwt from 'jsonwebtoken';
import { generate as generateTotp } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { GlobalExceptionFilter } from '../src/common/http-exception.filter';
import { requestIdMiddleware } from '../src/common/request-id.middleware';
import { getEnv } from '../src/config/env';

const DEV_PASSWORD = 'PropNexa@Dev2026';
const DEV_SUPER_ADMIN_TOTP_SECRET = 'PROPNEXADEVMFA23PROPNEXADEVMFA23';

describe('Milestone 1 Auth, RBAC & Admin TOTP MFA (real Postgres)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports healthy database connection on GET /api/v1/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('blocks SUPER_ADMIN from /api/v1/admin/ping before TOTP MFA verification', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'superadmin@propnexa.local', password: DEV_PASSWORD })
      .expect(200);

    expect(loginRes.body.mfaRequired).toBe(true);
    expect(loginRes.body.enrolled).toBe(true);
    expect(loginRes.body.accessToken).toBeNull();
    expect(typeof loginRes.body.tempMfaToken).toBe('string');
    expect(loginRes.headers['set-cookie']).toBeUndefined();

    // Temp MFA token must be blocked with 401 MFA_REQUIRED
    const blockedTemp = await request(app.getHttpServer())
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${loginRes.body.tempMfaToken}`)
      .expect(401);
    expect(blockedTemp.body.error.code).toBe('MFA_REQUIRED');
    expect(blockedTemp.body.error.requestId).toMatch(/^req_/);

    // Even an access-typed JWT with mfa_verified: false must be blocked with 401 MFA_REQUIRED
    const unverifiedAdminJwt = jwt.sign(
      {
        sub: '10000000-0000-4000-8000-000000000001',
        role: 'SUPER_ADMIN',
        email: 'superadmin@propnexa.local',
        phoneE164: '+919000000001',
        mfa_verified: false,
        tokenType: 'access',
      },
      getEnv().JWT_ACCESS_SECRET,
      { expiresIn: '5m' },
    );
    const blockedAccess = await request(app.getHttpServer())
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${unverifiedAdminJwt}`)
      .expect(401);
    expect(blockedAccess.body.error.code).toBe('MFA_REQUIRED');

    // Now verify with valid TOTP code and prove access is granted
    const code = await generateTotp({ secret: DEV_SUPER_ADMIN_TOTP_SECRET });
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/mfa/verify')
      .send({ tempMfaToken: loginRes.body.tempMfaToken, code })
      .expect(200);

    expect(typeof verifyRes.body.accessToken).toBe('string');
    const cookies = verifyRes.headers['set-cookie'] as string[];
    expect(cookies?.some((c) => c.startsWith('pnx_refresh=') && c.includes('HttpOnly'))).toBe(true);

    const pingRes = await request(app.getHttpServer())
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(200);
    expect(pingRes.body.ok).toBe(true);
    expect(pingRes.body.mfaVerified).toBe(true);
  });

  it('blocks OPS_ADMIN who has not enrolled MFA from /api/v1/admin/ping', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'opsadmin@propnexa.local', password: DEV_PASSWORD })
      .expect(200);

    expect(loginRes.body.mfaRequired).toBe(true);
    expect(loginRes.body.enrolled).toBe(false);

    const blocked = await request(app.getHttpServer())
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${loginRes.body.tempMfaToken}`)
      .expect(401);
    expect(blocked.body.error.code).toBe('MFA_REQUIRED');
  });

  it('blocks PARTNER from /api/v1/admin/ping with 403 FORBIDDEN_ROLE', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'partner.standard@propnexa.local', password: DEV_PASSWORD })
      .expect(200);

    expect(loginRes.body.mfaRequired).toBe(false);
    expect(typeof loginRes.body.accessToken).toBe('string');

    const forbidden = await request(app.getHttpServer())
      .get('/api/v1/admin/ping')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('rotates refresh tokens and rejects invalid or replayed tokens with 401 UNAUTHORIZED', async () => {
    // Invalid cookie
    const badRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', ['pnx_refresh=invalid-token-value'])
      .expect(401);
    expect(badRes.body.error.code).toBe('UNAUTHORIZED');

    // Valid login -> capture cookie
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'partner.standard@propnexa.local', password: DEV_PASSWORD })
      .expect(200);

    const initialCookie = (loginRes.headers['set-cookie'] as string[])[0].split(';')[0];

    // Rotate once -> succeeds
    const rotated = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [initialCookie])
      .expect(200);
    expect(typeof rotated.body.accessToken).toBe('string');

    // Replay old cookie -> must fail cleanly
    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [initialCookie])
      .expect(401);
    expect(replay.body.error.code).toBe('UNAUTHORIZED');
  });
});
