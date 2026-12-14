/**
 * Pure helpers that derive chart series from the event log.
 */

import { ProductionEvent } from './simulation/types';
import { computeKpis } from './kpi';

export interface ProductionBucket {
  /** Bucket end time in seconds; covers (endSec - sizeSec, endSec]. */
  endSec: number;
  label: string;
  accepted: number;
  rejected: number;
}

/** Picks a readable bucket size for a given elapsed horizon. */
export function pickBucketSizeSec(horizonSec: number): number {
  if (horizonSec <= 60) return 5;
  if (horizonSec <= 300) return 15;
  if (horizonSec <= 900) return 30;
  return 60;
}

/** Buckets ACCEPTED/REJECTED events into fixed time windows. */
export function bucketProduction(events: ProductionEvent[], elapsedSec: number, bucketSizeSec?: number): ProductionBucket[] {
  if (elapsedSec <= 0) return [];
  const size = bucketSizeSec ?? pickBucketSizeSec(elapsedSec);
  const bucketCount = Math.ceil(elapsedSec / size);
  const buckets: ProductionBucket[] = Array.from({ length: bucketCount }, (_, i) => ({
    endSec: (i + 1) * size,
    label: `${i * size}–${Math.min((i + 1) * size, elapsedSec)}s`,
    accepted: 0,
    rejected: 0,
  }));
  for (const e of events) {
    if (e.type !== 'ACCEPTED' && e.type !== 'REJECTED') continue;
    const idx = Math.min(Math.max(Math.ceil(e.timeSec / size) - 1, 0), bucketCount - 1);
    if (e.type === 'ACCEPTED') buckets[idx].accepted += e.quantity;
    else buckets[idx].rejected += e.quantity;
  }
  return buckets;
}

export interface TrendPoint {
  timeSec: number;
  oeePct: number;
  availabilityPct: number;
  downtimeSec: number;
}

/** Downtime accumulated from DOWNTIME_START/END events up to time t. */
export function downtimeUpTo(events: ProductionEvent[], t: number): number {
  let total = 0;
  let openStart: number | null = null;
  for (const e of events) {
    if (e.timeSec > t) break;
    if (e.type === 'DOWNTIME_START') openStart = e.timeSec;
    else if (e.type === 'DOWNTIME_END' && openStart !== null) {
      total += e.timeSec - openStart;
      openStart = null;
    }
  }
  if (openStart !== null) total += t - openStart;
  return total;
}

/** Cumulative OEE/availability/downtime sampled at bucket boundaries. */
export function oeeTrend(events: ProductionEvent[], elapsedSec: number, idealCycleSec: number, bucketSizeSec?: number): TrendPoint[] {
  if (elapsedSec <= 0) return [];
  const size = bucketSizeSec ?? pickBucketSizeSec(elapsedSec);
  const points: TrendPoint[] = [];
  for (let t = size; t - size < elapsedSec; t += size) {
    const at = Math.min(t, elapsedSec);
    let accepted = 0;
    let rejected = 0;
    for (const e of events) {
      if (e.timeSec > at) break;
      if (e.type === 'ACCEPTED') accepted += e.quantity;
      else if (e.type === 'REJECTED') rejected += e.quantity;
    }
    const downtimeSec = downtimeUpTo(events, at);
    const k = computeKpis({
      plannedTimeSec: at,
      downtimeSec,
      idealCycleSec,
      totalProcessed: accepted + rejected,
      accepted,
      rejected,
    });
    points.push({
      timeSec: at,
      oeePct: +(k.oee * 100).toFixed(2),
      availabilityPct: +(k.availability * 100).toFixed(2),
      downtimeSec,
    });
  }
  return points;
}
