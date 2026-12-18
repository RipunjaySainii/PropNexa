'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api';

interface LoginResponse {
  mfaRequired: boolean;
  enrolled?: boolean;
  tempMfaToken?: string;
  accessToken: string | null;
  user: {
    id: string;
    fullName: string;
    role: string;
    email: string | null;
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<LoginResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSessionInfo(null);
    setLoading(true);
    try {
      const res = await apiRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });

      if (res.mfaRequired && res.tempMfaToken) {
        sessionStorage.setItem('pnx_temp_mfa_token', res.tempMfaToken);
        sessionStorage.setItem('pnx_mfa_enrolled', String(Boolean(res.enrolled)));
        router.push('/admin/mfa');
        return;
      }

      if (res.accessToken) {
        sessionStorage.setItem('pnx_access_token', res.accessToken);
      }
      setSessionInfo(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-[#10243A]">Sign in to PropNexa</h1>
      <p className="mt-1 text-sm text-[#475569]">
        Use your registered email or mobile number. Admin accounts proceed to TOTP MFA.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="identifier" className="block text-sm font-medium text-[#10243A]">
            Email or Phone
          </label>
          <input
            id="identifier"
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="partner.standard@propnexa.local"
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#10243A] outline-none focus:border-[#16A078]"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-[#10243A]">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#10243A] outline-none focus:border-[#16A078]"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-[#DC2626]/20 bg-[#DC2626]/5 px-3 py-2 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#10243A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#10243A]/90 disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      {sessionInfo && (
        <div className="mt-5 rounded-lg border border-[#16A078]/30 bg-[#16A078]/5 p-4 text-sm">
          <p className="font-semibold text-[#16A078]">Signed in successfully</p>
          <p className="mt-1 text-[#10243A]">{sessionInfo.user.fullName}</p>
          <p className="text-xs text-[#475569] tabular-nums">Role: {sessionInfo.user.role}</p>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-[#475569]">
        New partner?{' '}
        <a href="/register" className="font-medium text-[#16A078] hover:underline">
          Create a free account
        </a>
      </p>
    </div>
  );
}
