/**
 * CSV/JSON serialization for event logs and scenario comparisons.
 */

import { ProductionEvent } from './simulation/types';
import { ScenarioResult } from './simulation/scenarios';

/** Escapes a CSV field: quotes fields containing commas, quotes, or newlines. */
export function escapeCsvField(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(rows: Array<Array<string | number | undefined | null>>): string {
  return rows.map((row) => row.map(escapeCsvField).join(',')).join('\r\n');
}

export function eventsToCsv(events: ProductionEvent[]): string {
  const header = [
    'id',
    'timeSec',
    'type',
    'quantity',
    'productId',
    'message',
    'total',
    'accepted',
    'rejected',
    'bin',
    'refeedQueued',
  ];
  const rows = events.map((e) => [
    e.id,
    e.timeSec,
    e.type,
    e.quantity,
    e.productId,
    e.message,
    e.counters.total,
    e.counters.accepted,
    e.counters.rejected,
    e.counters.bin,
    e.counters.refeedQueued,
  ]);
  return toCsv([header, ...rows]);
}

export function scenariosToCsv(results: ScenarioResult[]): string {
  const header = [
    'scenario',
    'durationSec',
    'idealCycleSec',
    'actualCycleSec',
    'rejectProbability',
    'binCapacity',
    'clearingTimeSec',
    'seed',
    'total',
    'accepted',
    'rejected',
    'refeedQueued',
    'downtimeSec',
    'availabilityPct',
    'performancePct',
    'qualityPct',
    'oeePct',
    'rejectRatePct',
    'throughputPerHour',
  ];
  const rows = results.map((r) => [
    r.name,
    r.config.durationSec,
    r.config.idealCycleSec,
    r.config.actualCycleSec,
    r.config.rejectProbability,
    r.config.binCapacity,
    r.config.clearingTimeSec,
    r.config.seed,
    r.counters.total,
    r.counters.accepted,
    r.counters.rejected,
    r.counters.refeedQueued,
    r.downtimeSec,
    (r.kpis.availability * 100).toFixed(2),
    (r.kpis.performance * 100).toFixed(2),
    (r.kpis.quality * 100).toFixed(2),
    (r.kpis.oee * 100).toFixed(2),
    (r.kpis.rejectRate * 100).toFixed(2),
    r.kpis.throughputPerHour.toFixed(2),
  ]);
  return toCsv([header, ...rows]);
}

export function scenariosToJson(results: ScenarioResult[]): string {
  return JSON.stringify(results, null, 2);
}

/** Triggers a client-side file download (browser only). */
export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
