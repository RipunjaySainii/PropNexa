import type { CommissionRoute } from './enums';

/**
 * Multiply an integer paise amount by basis points (1% = 100 bps)
 * using exact BigInt arithmetic with round-half-up. Zero floating point.
 */
export function mulBps(amountPaise: bigint, bps: number): bigint {
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) {
    throw new RangeError(`bps must be an integer between 0 and 10000, received ${bps}`);
  }
  if (amountPaise < 0n) {
    const abs = -amountPaise;
    return -((abs * BigInt(bps) + 5000n) / 10000n);
  }
  return (amountPaise * BigInt(bps) + 5000n) / 10000n;
}

export interface CommissionSplit {
  grossCommissionPaise: bigint;
  platformSharePaise: bigint;
  partnerGrossSharePaise: bigint;
}

/**
 * Exact blueprint commission split calculation.
 * Invariant: platformSharePaise + partnerGrossSharePaise === grossCommissionPaise
 */
export function calculateCommissionSplit(
  saleValuePaise: bigint,
  builderCommissionBps: number,
  route: CommissionRoute,
  appliedRetentionBps: number,
): CommissionSplit {
  if (saleValuePaise <= 0n) {
    throw new RangeError('saleValuePaise must be strictly positive');
  }
  const grossCommissionPaise = mulBps(saleValuePaise, builderCommissionBps);
  const platformSharePaise =
    route === 'DIRECT' ? 0n : mulBps(grossCommissionPaise, appliedRetentionBps);
  const partnerGrossSharePaise = grossCommissionPaise - platformSharePaise;
  return {
    grossCommissionPaise,
    platformSharePaise,
    partnerGrossSharePaise,
  };
}

/**
 * Convert integer paise (bigint or decimal integer string) to INR formatted string.
 * Pure string/BigInt formatting — no floating point conversion.
 */
export function formatPaiseToInr(paise: bigint | string): string {
  const value = typeof paise === 'string' ? BigInt(paise) : paise;
  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;
  const rupees = abs / 100n;
  const remPaise = abs % 100n;

  const rupeesStr = rupees.toString();
  const lastThree = rupeesStr.slice(-3);
  const rest = rupeesStr.slice(0, -3);
  const formattedRupees =
    rest.length > 0 ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}` : lastThree;

  const sign = isNegative ? '-' : '';
  if (remPaise === 0n) {
    return `${sign}₹${formattedRupees}`;
  }
  return `${sign}₹${formattedRupees}.${remPaise.toString().padStart(2, '0')}`;
}
