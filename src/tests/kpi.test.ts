import { describe, expect, it } from 'vitest';
import { computeKpis, KpiInput } from '../lib/kpi';

/**
 * Criterion 1 - KPI accuracy.
 *
 * 10 independent fixtures with hand-calculated expected results (percentages
 * rounded to 2 decimals). Each was verified by hand before use:
 *   operating = planned − down
 *   availability = operating / planned
 *   performance = ideal × total / operating
 *   quality = accepted / total
 *   oee = availability × performance × quality
 *   rejectRate = rejected / total
 * Zero-denominator ratios are 0 by convention.
 */

export interface KpiFixture {
  name: string;
  plannedTimeSec: number;
  downtimeSec: number;
  idealCycleSec: number;
  total: number;
  rejected: number;
  expected: {
    operatingTimeSec: number;
    accepted: number;
    availabilityPct: number;
    performancePct: number;
    qualityPct: number;
    oeePct: number;
    rejectRatePct: number;
  };
}

export const KPI_FIXTURES: KpiFixture[] = [
  {
    name: 'Perfect',
    plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, total: 300, rejected: 0,
    expected: { operatingTimeSec: 600, accepted: 300, availabilityPct: 100, performancePct: 100, qualityPct: 100, oeePct: 100, rejectRatePct: 0 },
  },
  {
    name: 'Rejects only',
    plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, total: 300, rejected: 30,
    expected: { operatingTimeSec: 600, accepted: 270, availabilityPct: 100, performancePct: 100, qualityPct: 90, oeePct: 90, rejectRatePct: 10 },
  },
  {
    name: 'Downtime only',
    plannedTimeSec: 600, downtimeSec: 120, idealCycleSec: 2, total: 240, rejected: 0,
    expected: { operatingTimeSec: 480, accepted: 240, availabilityPct: 80, performancePct: 100, qualityPct: 100, oeePct: 80, rejectRatePct: 0 },
  },
  {
    name: 'Slow cycle',
    plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, total: 240, rejected: 0,
    expected: { operatingTimeSec: 600, accepted: 240, availabilityPct: 100, performancePct: 80, qualityPct: 100, oeePct: 80, rejectRatePct: 0 },
  },
  {
    name: 'Combined',
    plannedTimeSec: 600, downtimeSec: 120, idealCycleSec: 2, total: 192, rejected: 24,
    expected: { operatingTimeSec: 480, accepted: 168, availabilityPct: 80, performancePct: 80, qualityPct: 87.5, oeePct: 56, rejectRatePct: 12.5 },
  },
  {
    name: 'All rejects',
    plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, total: 300, rejected: 300,
    expected: { operatingTimeSec: 600, accepted: 0, availabilityPct: 100, performancePct: 100, qualityPct: 0, oeePct: 0, rejectRatePct: 100 },
  },
  {
    name: 'Full downtime',
    plannedTimeSec: 600, downtimeSec: 600, idealCycleSec: 2, total: 0, rejected: 0,
    expected: { operatingTimeSec: 0, accepted: 0, availabilityPct: 0, performancePct: 0, qualityPct: 0, oeePct: 0, rejectRatePct: 0 },
  },
  {
    name: 'No production',
    plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, total: 0, rejected: 0,
    expected: { operatingTimeSec: 600, accepted: 0, availabilityPct: 100, performancePct: 0, qualityPct: 0, oeePct: 0, rejectRatePct: 0 },
  },
  {
    name: 'Small sample',
    plannedTimeSec: 60, downtimeSec: 0, idealCycleSec: 3, total: 10, rejected: 1,
    expected: { operatingTimeSec: 60, accepted: 9, availabilityPct: 100, performancePct: 50, qualityPct: 90, oeePct: 45, rejectRatePct: 10 },
  },
  {
    name: 'Rounding',
    plannedTimeSec: 60, downtimeSec: 12, idealCycleSec: 2, total: 21, rejected: 2,
    expected: { operatingTimeSec: 48, accepted: 19, availabilityPct: 80, performancePct: 87.5, qualityPct: 90.48, oeePct: 63.33, rejectRatePct: 9.52 },
  },
];

/** Displayed percentages must agree within 0.005 pp plus FP epsilon. */
const TOLERANCE_PP = 0.005 + 1e-9;

export function toKpiInput(f: KpiFixture): KpiInput {
  return {
    plannedTimeSec: f.plannedTimeSec,
    downtimeSec: f.downtimeSec,
    idealCycleSec: f.idealCycleSec,
    totalProcessed: f.total,
    accepted: f.total - f.rejected,
    rejected: f.rejected,
  };
}

describe('KPI accuracy fixtures (Criterion 1)', () => {
  for (const f of KPI_FIXTURES) {
    it(`computes all KPIs for "${f.name}"`, () => {
      const input = toKpiInput(f);
      expect(input.accepted).toBe(f.expected.accepted);
      expect(input.totalProcessed).toBe(f.total);
      expect(input.rejected).toBe(f.rejected);
      expect(input.downtimeSec).toBe(f.downtimeSec);

      const r = computeKpis(input);
      expect(r.operatingTimeSec).toBe(f.expected.operatingTimeSec);
      expect(Math.abs(r.availability * 100 - f.expected.availabilityPct)).toBeLessThanOrEqual(TOLERANCE_PP);
      expect(Math.abs(r.performance * 100 - f.expected.performancePct)).toBeLessThanOrEqual(TOLERANCE_PP);
      expect(Math.abs(r.quality * 100 - f.expected.qualityPct)).toBeLessThanOrEqual(TOLERANCE_PP);
      expect(Math.abs(r.oee * 100 - f.expected.oeePct)).toBeLessThanOrEqual(TOLERANCE_PP);
      expect(Math.abs(r.rejectRate * 100 - f.expected.rejectRatePct)).toBeLessThanOrEqual(TOLERANCE_PP);
    });
  }

  it('reports zero for zero-denominator ratios and flags no-data runs', () => {
    const r = computeKpis({ plannedTimeSec: 0, downtimeSec: 0, idealCycleSec: 2, totalProcessed: 0, accepted: 0, rejected: 0 });
    expect(r.availability).toBe(0);
    expect(r.performance).toBe(0);
    expect(r.quality).toBe(0);
    expect(r.oee).toBe(0);
    expect(r.rejectRate).toBe(0);
    expect(r.throughputPerHour).toBe(0);
    expect(r.hasData).toBe(false);
  });

  it('does not cap performance above 100% and flags inconsistent input', () => {
    const r = computeKpis({ plannedTimeSec: 100, downtimeSec: 0, idealCycleSec: 2, totalProcessed: 60, accepted: 60, rejected: 0 });
    expect(r.performance).toBeCloseTo(1.2, 10);
    expect(r.warnings.some((w) => w.includes('exceeds 100%'))).toBe(true);
  });

  it('computes throughput as accepted per planned hour', () => {
    const r = computeKpis({ plannedTimeSec: 600, downtimeSec: 0, idealCycleSec: 2, totalProcessed: 300, accepted: 270, rejected: 30 });
    expect(r.throughputPerHour).toBeCloseTo(1620, 10);
  });
});
