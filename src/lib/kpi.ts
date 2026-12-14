/**
 * Pure KPI calculations.
 *
 * Conventions (disclosed in the UI and documentation):
 * - All durations share units (seconds); ratios are computed without
 *   intermediate rounding. Round only for display.
 * - Any ratio with a zero denominator is reported as 0 and `hasData` lets
 *   the UI show a clear no-data state.
 * - Performance above 100% is NOT capped; it is flagged as inconsistent
 *   input via `warnings`.
 */

export interface KpiInput {
  /** Planned time: elapsed simulated time for live runs; configured duration for completed runs. */
  plannedTimeSec: number;
  /** Cumulative downtime within the planned time. */
  downtimeSec: number;
  idealCycleSec: number;
  totalProcessed: number;
  accepted: number;
  rejected: number;
}

export interface KpiResult {
  operatingTimeSec: number;
  /** Ratios in [0, 1] unless input is inconsistent. */
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  rejectRate: number;
  /** Accepted units per hour of planned time. */
  throughputPerHour: number;
  /** False when no time has elapsed and nothing was processed. */
  hasData: boolean;
  warnings: string[];
}

function ratio(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

export function computeKpis(input: KpiInput): KpiResult {
  const { plannedTimeSec, downtimeSec, idealCycleSec, totalProcessed, accepted, rejected } = input;
  const warnings: string[] = [];

  const operatingTimeSec = Math.max(0, plannedTimeSec - downtimeSec);
  const availability = ratio(operatingTimeSec, plannedTimeSec);
  const performance = ratio(idealCycleSec * totalProcessed, operatingTimeSec);
  const quality = ratio(accepted, totalProcessed);
  const oee = availability * performance * quality;
  const rejectRate = ratio(rejected, totalProcessed);
  const throughputPerHour = ratio(accepted, plannedTimeSec) * 3600;

  if (performance > 1 + 1e-9) {
    warnings.push(
      `Performance exceeds 100% (${(performance * 100).toFixed(2)}%): processed units require more ideal time than the operating time available. Check cycle times and downtime.`
    );
  }
  if (accepted + rejected !== totalProcessed) {
    warnings.push('Inconsistent counters: accepted + rejected does not equal total processed.');
  }
  if (downtimeSec > plannedTimeSec) {
    warnings.push('Inconsistent input: downtime exceeds planned time.');
  }

  // Cross-check: OEE must equal accepted × ideal cycle / planned time.
  if (plannedTimeSec > 0 && operatingTimeSec > 0 && totalProcessed > 0) {
    const crossCheck = (accepted * idealCycleSec) / plannedTimeSec;
    if (Math.abs(crossCheck - oee) > 1e-9) {
      warnings.push('OEE cross-check failed: availability × performance × quality deviates from accepted × ideal cycle / planned time.');
    }
  }

  return {
    operatingTimeSec,
    availability,
    performance,
    quality,
    oee,
    rejectRate,
    throughputPerHour,
    hasData: plannedTimeSec > 0 || totalProcessed > 0,
    warnings,
  };
}

/** Formats a 0–1 ratio as a percentage string with two decimals, for display only. */
export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}
