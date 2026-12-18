'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/api';

type PartnerKind = 'FREELANCER' | 'CONSULTANT' | 'DEALER_ADMIN';

export default function RegisterPage() {
  const [step, setStep] = useState<'register' | 'verify' | 'done'>('register');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [partnerKind, setPartnerKind] = useState<PartnerKind>('FREELANCER');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/auth/register/partner', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          phone,
          ...(email.trim() ? { email: email.trim() } : {}),
          password,
          partnerKind,
        }),
      });
      setMessage('Account created. Enter the 6-digit OTP logged in the API console.');
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ accessToken: string; user: { fullName: string; role: string } }>(
        '/auth/otp/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            phone,
            purpose: 'SIGNUP',
            code: otpCode,
          }),
        },
      );
      if (res.accessToken) {
        sessionStorage.setItem('pnx_access_token', res.accessToken);
      }
      setMessage(`Verified ${res.user.fullName} (${res.user.role}).`);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-[#10243A]">
        Partner Registration
      </h1>
      <p className="mt-1 text-sm text-[#475569]">
        Free registration for freelancers, property consultants, and dealers.
      </p>

      {step === 'register' && (
        <form onSubmit={handleRegister} className="mt-6 space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-[#10243A]">
              Full Name
            </label>
            <input
              id="fullName"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#16A078]"
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-[#10243A]">
              Mobile Number (10-digit Indian or E.164)
            </label>
            <input
              id="phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums outline-none focus:border-[#16A078]"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#10243A]">
              Email (optional)
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#16A078]"
            />
          </div>

          <div>
            <label htmlFor="partnerKind" className="block text-sm font-medium text-[#10243A]">
              Partner Category
            </label>
            <select
              id="partnerKind"
              value={partnerKind}
              onChange={(e) => setPartnerKind(e.target.value as PartnerKind)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#16A078]"
            >
              <option value="FREELANCER">Individual Freelancer</option>
              <option value="CONSULTANT">Property Consultant</option>
              <option value="DEALER_ADMIN">Dealer / Agency Admin</option>
            </select>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#10243A]">
              Password (min 8 chars)
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#16A078]"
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
            className="w-full rounded-lg bg-[#16A078] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#128966] disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Create account & send OTP'}
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={handleVerify} className="mt-6 space-y-4">
          {message && (
            <div className="rounded-lg border border-[#D97706]/30 bg-[#D97706]/5 px-3 py-2 text-sm text-[#D97706]">
              {message}
            </div>
          )}
          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-[#10243A]">
              6-digit OTP Code
            </label>
            <input
              id="otp"
              required
              maxLength={6}
              pattern="[0-9]{6}"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm tracking-widest tabular-nums outline-none focus:border-[#16A078]"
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
            {loading ? 'Verifying...' : 'Verify OTP'}
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="mt-6 rounded-lg border border-[#16A078]/30 bg-[#16A078]/5 p-4 text-sm text-[#10243A]">
          <p className="font-semibold text-[#16A078]">Account Verified</p>
          <p className="mt-1">{message}</p>
        </div>
      )}
    </div>
  );
}
