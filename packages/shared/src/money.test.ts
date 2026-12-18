import { describe, expect, it } from 'vitest';
import { calculateCommissionSplit, formatPaiseToInr, mulBps } from './money';

describe('mulBps and commission math', () => {
  it('matches exact blueprint examples for ₹1 Cr project', () => {
    const oneCrorePaise = 1_000_000_000n;

    // Platform 3.50% — Standard (10% retention)
    const std = calculateCommissionSplit(oneCrorePaise, 350, 'PLATFORM', 1000);
    expect(std.grossCommissionPaise).toBe(35_000_000n); // ₹3,50,000
    expect(std.platformSharePaise).toBe(3_500_000n); // ₹35,000
    expect(std.partnerGrossSharePaise).toBe(31_500_000n); // ₹3,15,000

    // Platform 3.50% — Gold (7.5% retention)
    const gold = calculateCommissionSplit(oneCrorePaise, 350, 'PLATFORM', 750);
    expect(gold.grossCommissionPaise).toBe(35_000_000n);
    expect(gold.platformSharePaise).toBe(2_625_000n); // ₹26,250
    expect(gold.partnerGrossSharePaise).toBe(32_375_000n); // ₹3,23,750

    // Platform 3.50% — Platinum (5% retention)
    const plat = calculateCommissionSplit(oneCrorePaise, 350, 'PLATFORM', 500);
    expect(plat.grossCommissionPaise).toBe(35_000_000n);
    expect(plat.platformSharePaise).toBe(1_750_000n); // ₹17,500
    expect(plat.partnerGrossSharePaise).toBe(33_250_000n); // ₹3,32,500

    // Direct 2.50% — always 0 platform retention
    const direct = calculateCommissionSplit(oneCrorePaise, 250, 'DIRECT', 1000);
    expect(direct.grossCommissionPaise).toBe(25_000_000n); // ₹2,50,000
    expect(direct.platformSharePaise).toBe(0n);
    expect(direct.partnerGrossSharePaise).toBe(25_000_000n);
  });

  it('rounds half-up correctly with zero floating point', () => {
    expect(mulBps(10001n, 500)).toBe(500n);
    expect(mulBps(100n, 50)).toBe(1n); // 0.5 -> rounds up to 1
    expect(mulBps(99n, 50)).toBe(0n); // 0.495 -> rounds down to 0
  });

  it('formats paise to INR with Indian comma grouping', () => {
    expect(formatPaiseToInr(1_000_000_000n)).toBe('₹1,00,00,000');
    expect(formatPaiseToInr(32_375_000n)).toBe('₹3,23,750');
    expect(formatPaiseToInr(-1_618_800n)).toBe('-₹16,188');
    expect(formatPaiseToInr(12345n)).toBe('₹123.45');
  });
});
