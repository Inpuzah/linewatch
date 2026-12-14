import { describe, expect, it } from 'vitest';
import { bucketProduction, downtimeUpTo, oeeTrend, pickBucketSizeSec } from '../lib/chartData';
import { createInitialState, runToCompletion } from '../lib/simulation/engine';
import { InspectionFn, SimulationConfig } from '../lib/simulation/types';

/** Scripted run (same fixture as events.test.ts): 25 events over 23 s. */
const CONFIG: SimulationConfig = {
  durationSec: 23,
  idealCycleSec: 2,
  actualCycleSec: 2,
  rejectProbability: 0,
  binCapacity: 2,
  clearingTimeSec: 4,
  seed: 1,
};
const OUTCOMES: Record<number, 'ACCEPTED' | 'REJECTED'> = {
  1: 'REJECTED', 2: 'ACCEPTED', 3: 'REJECTED', 4: 'ACCEPTED', 5: 'REJECTED', 6: 'REJECTED', 7: 'ACCEPTED',
};
const inspect: InspectionFn = (id) => OUTCOMES[id];

function scriptedRun() {
  return runToCompletion(createInitialState(CONFIG), inspect);
}

describe('pickBucketSizeSec', () => {
  it('scales bucket size with the horizon', () => {
    expect(pickBucketSizeSec(60)).toBe(5);
    expect(pickBucketSizeSec(300)).toBe(15);
    expect(pickBucketSizeSec(600)).toBe(30);
    expect(pickBucketSizeSec(3600)).toBe(60);
  });
});

describe('bucketProduction', () => {
  it('returns an empty series before any time has elapsed', () => {
    expect(bucketProduction([], 0)).toEqual([]);
  });

  it('assigns accepted/rejected units to the covering bucket', () => {
    const s = scriptedRun();
    // 5-second buckets over 23 s → 5 buckets.
    // Outcomes: t2 R, t4 A | t6 R | t12 A, t14 R | t16 R, t20* | t22 A
    // (t16 REJECTED in (15,20]; clearing events carry no units)
    const buckets = bucketProduction(s.events, 23, 5);
    expect(buckets).toHaveLength(5);
    expect(buckets.map((b) => [b.accepted, b.rejected])).toEqual([
      [1, 1], // t2 R, t4 A
      [0, 1], // t6 R
      [1, 1], // t12 A, t14 R
      [0, 1], // t16 R
      [1, 0], // t22 A
    ]);
    // Totals reconcile with final counters.
    const accepted = buckets.reduce((n, b) => n + b.accepted, 0);
    const rejected = buckets.reduce((n, b) => n + b.rejected, 0);
    expect(accepted).toBe(s.counters.accepted);
    expect(rejected).toBe(s.counters.rejected);
  });

  it('includes events exactly on a bucket boundary in that bucket', () => {
    const s = scriptedRun();
    const buckets = bucketProduction(s.events, 23, 2);
    // t=2 REJECTED belongs to the (0,2] bucket.
    expect(buckets[0].rejected).toBe(1);
  });
});

describe('downtimeUpTo', () => {
  it('accumulates completed intervals and clips in-progress downtime', () => {
    const s = scriptedRun();
    // Downtime windows: [6,10] and [16,20].
    expect(downtimeUpTo(s.events, 5)).toBe(0);
    expect(downtimeUpTo(s.events, 8)).toBe(2); // mid first window
    expect(downtimeUpTo(s.events, 10)).toBe(4);
    expect(downtimeUpTo(s.events, 15)).toBe(4);
    expect(downtimeUpTo(s.events, 18)).toBe(6); // mid second window
    expect(downtimeUpTo(s.events, 23)).toBe(8);
    expect(downtimeUpTo(s.events, 23)).toBe(s.downtimeSec);
  });
});

describe('oeeTrend', () => {
  it('samples cumulative KPIs that match a direct final computation', () => {
    const s = scriptedRun();
    const trend = oeeTrend(s.events, 23, CONFIG.idealCycleSec, 5);
    expect(trend.at(-1)?.timeSec).toBe(23);
    // Final point: planned 23, downtime 8, operating 15, total 7, accepted 3.
    // availability = 15/23; performance = 14/15; quality = 3/7
    const availability = 15 / 23;
    const performance = 14 / 15;
    const quality = 3 / 7;
    expect(trend.at(-1)?.availabilityPct).toBeCloseTo(availability * 100, 2);
    expect(trend.at(-1)?.oeePct).toBeCloseTo(availability * performance * quality * 100, 2);
    expect(trend.at(-1)?.downtimeSec).toBe(8);
    // Monotone time axis.
    for (let i = 1; i < trend.length; i++) expect(trend[i].timeSec).toBeGreaterThan(trend[i - 1].timeSec);
  });

  it('handles empty runs', () => {
    expect(oeeTrend([], 0, 2)).toEqual([]);
  });
});
