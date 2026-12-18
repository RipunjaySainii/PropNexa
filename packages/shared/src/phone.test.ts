import { describe, expect, it } from 'vitest';
import { isValidE164, normalizePhoneToE164 } from './phone';

describe('normalizePhoneToE164', () => {
  it('normalizes Indian 10-digit, 0-prefixed, and 91-prefixed numbers', () => {
    expect(normalizePhoneToE164('9876543210')).toBe('+919876543210');
    expect(normalizePhoneToE164('098765 43210')).toBe('+919876543210');
    expect(normalizePhoneToE164('91-98765-43210')).toBe('+919876543210');
    expect(normalizePhoneToE164('+91 98765 43210')).toBe('+919876543210');
  });

  it('validates strict E.164 international numbers', () => {
    expect(normalizePhoneToE164('+14155552671')).toBe('+14155552671');
    expect(isValidE164('+919876543210')).toBe(true);
    expect(isValidE164('9876543210')).toBe(false);
    expect(() => normalizePhoneToE164('12345')).toThrow();
  });
});
