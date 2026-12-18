'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';

interface EnrollResponse {
  secret: string;
  otpauthUri: string;
  qrDataUrl: string;
}

export default function AdminMfaPage() {
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<boolean>(false);
  const [enrollData, setEnrollData] = useState<EnrollResponse | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedPing, setVerifiedPing] = useState<string | null>(null);

  useEffect(() => {
    setTempToken(sessionStorage.getItem('pnx_temp_mfa_token'));
    setEnrolled(sessionStorage.getItem('pnx_mfa_enrolled') === 'true');
  }, []);

  async function handleEnroll() {
    if (!tempToken) return;
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<EnrollResponse>('/auth/mfa/enroll', {
        method: 'POST',
        accessToken: tempToken,
      });
      setEnrollData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start MFA enrollment');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!tempToken) {
      setError('Sign in as an admin first on /login to obtain a temporary MFA token.');
      return;
    }
    setError(null);
    setVerifiedPing(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ accessToken: string }>('/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ tempMfaToken: tempToken, code }),
      });
      sessionStorage.setItem('pnx_access_token', res.accessToken);
      sessionStorage.removeItem('pnx_temp_mfa_token');
      setEnrolled(true);

      const ping = await apiRequest<{ ok: boolean; role: string; mfaVerified: boolean }>(
        '/admin/ping',
        { accessToken: res.accessToken },
      );
      setVerifiedPing(`Verified! /admin/ping returned ok=${ping.ok} (${ping.role}, mfaVerified=${ping.mfaVerified}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TOTP verification failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-[#10243A]">
        Admin TOTP MFA
      </h1>
      <p className="mt-1 text-sm text-[#475569]">
        Mandatory two-factor verification required before accessing any{' '}
        <code className="rounded bg-[#F5F7FA] px-1 text-xs">/api/v1/admin/*</code> endpoint.
      </p>

      {!tempToken && !verifiedPing && (
        <div className="mt-5 rounded-lg border border-[#D97706]/30 bg-[#D97706]/5 p-4 text-sm text-[#D97706]">
          No active MFA session found.{' '}
          <a href="/login" className="font-semibold underline">
            Sign in as admin first
          </a>
          .
        </div>
      )}

      {tempToken && !enrolled && !enrollData && (
        <button
          type="button"
          onClick={handleEnroll}
          disabled={loading}
          className="mt-5 w-full rounded-lg border border-[#10243A] bg-white px-4 py-2.5 text-sm font-medium text-[#10243A] hover:bg-[#F5F7FA] disabled:opacity-60"
        >
          {loading ? 'Generating secret...' : 'Enroll TOTP Authenticator'}
        </button>
      )}

      {enrollData && (
        <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-center">
          <img
            src={enrollData.qrDataUrl}
            alt="TOTP QR code"
            className="mx-auto h-44 w-44 rounded bg-white p-2"
          />
          <p className="mt-2 break-all text-xs font-mono text-[#475569]">
            Secret: {enrollData.secret}
          </p>
        </div>
      )}

      <form onSubmit={handleVerify} className="mt-6 space-y-4">
        <div>
          <label htmlFor="totp" className="block text-sm font-medium text-[#10243A]">
            6-digit Authenticator Code
          </label>
          <input
            id="totp"
            required
            maxLength={6}
            pattern="[0-9]{6}"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-center text-lg tracking-widest tabular-nums outline-none focus:border-[#16A078]"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-[#DC2626]/20 bg-[#DC2626]/5 px-3 py-2 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !tempToken}
          className="w-full rounded-lg bg-[#16A078] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#128966] disabled:opacity-60"
        >
          {loading ? 'Verifying...' : 'Verify TOTP & Unlock Admin'}
        </button>
      </form>

      {verifiedPing && (
        <div className="mt-5 rounded-lg border border-[#16A078]/30 bg-[#16A078]/5 p-4 text-sm text-[#16A078]">
          {verifiedPing}
        </div>
      )}
    </div>
  );
}
