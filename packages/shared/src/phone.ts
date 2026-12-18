export const E164_REGEX = /^\+[1-9][0-9]{7,14}$/;

/**
 * Normalize a raw phone string to strict E.164 format.
 * - Strips spaces, dashes, parentheses, and dots.
 * - 10-digit numbers default to India (+91).
 * - 11-digit numbers starting with 0 strip leading 0 and prepend +91.
 * - 12-digit numbers starting with 91 prepend +.
 * - Already prefixed + numbers are validated strictly against E.164.
 */
export function normalizePhoneToE164(raw: string): string {
  if (typeof raw !== 'string') {
    throw new Error('Phone number must be a string');
  }
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    throw new Error('Phone number is required');
  }

  let candidate: string;
  if (cleaned.startsWith('+')) {
    candidate = cleaned;
  } else if (/^[0-9]{10}$/.test(cleaned)) {
    candidate = `+91${cleaned}`;
  } else if (/^0[0-9]{10}$/.test(cleaned)) {
    candidate = `+91${cleaned.slice(1)}`;
  } else if (/^91[0-9]{10}$/.test(cleaned)) {
    candidate = `+${cleaned}`;
  } else if (/^00[1-9][0-9]{7,14}$/.test(cleaned)) {
    candidate = `+${cleaned.slice(2)}`;
  } else {
    throw new Error('Invalid phone number format; expected 10-digit Indian number or E.164');
  }

  if (!E164_REGEX.test(candidate)) {
    throw new Error(`Normalized phone number does not match E.164: ${candidate}`);
  }
  return candidate;
}

export function isValidE164(value: string): boolean {
  return E164_REGEX.test(value);
}
