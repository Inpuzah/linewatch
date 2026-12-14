/**
 * Domain contracts for the LineWatch conveyor-line simulation.
 *
 * All times are integer simulated seconds. The simulation is explicitly
 * a model of a hypothetical line - it is never connected to equipment.
 */

export interface SimulationConfig {
  /** Planned run duration in seconds (positive integer). */
  durationSec: number;
  /** Ideal (design) cycle time per unit in seconds (positive). */
  idealCycleSec: number;
  /** Actual cycle time per unit in seconds (>= idealCycleSec). */
  actualCycleSec: number;
  /** Probability a unit fails inspection, in [0, 1]. */
  rejectProbability: number;
  /** Reject bin capacity (positive integer). Conveyor stops when full. */
  binCapacity: number;
  /** Simulated manual clearing delay in seconds (positive). */
  clearingTimeSec: number;
  /** PRNG seed for reproducible runs. */
  seed: number;
}

export type LineState = 'RUNNING' | 'STOPPED' | 'COMPLETE';

export type EventType =
  | 'ARRIVAL'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'BIN_FULL'
  | 'DOWNTIME_START'
  | 'BIN_CLEARED'
  | 'REFEED_QUEUED'
  | 'DOWNTIME_END'
  | 'RUN_COMPLETE';

export interface Counters {
  /** Units that completed inspection (accepted + rejected). */
  total: number;
  accepted: number;
  rejected: number;
  /** Current reject-bin occupancy, 0..binCapacity. */
  bin: number;
  /**
   * Cleared rejects queued for refeed. MVP limitation: queued material is
   * tracked only - it is never re-processed, and never counted as output.
   */
  refeedQueued: number;
}

export interface ProductionEvent {
  /** Unique, strictly increasing event ID. */
  id: number;
  /** Simulated elapsed time of the event in seconds (nondecreasing). */
  timeSec: number;
  type: EventType;
  quantity: number;
  /** Present for ARRIVAL / ACCEPTED / REJECTED events. */
  productId?: number;
  message: string;
  /** Counter snapshot immediately after this record was applied. */
  counters: Counters;
}

export interface SimulationState {
  config: SimulationConfig;
  /** Simulated elapsed time in seconds. */
  timeSec: number;
  lineState: LineState;
  /** Time of the next scheduled product completion, or null. */
  nextProductionAtSec: number | null;
  /** Time the current bin clearing completes, or null. */
  clearingCompleteAtSec: number | null;
  /** Start of the in-progress downtime interval, or null when running. */
  downtimeStartSec: number | null;
  /** Cumulative completed downtime in seconds. */
  downtimeSec: number;
  counters: Counters;
  /** Serializable seeded PRNG state. */
  rngState: number;
  events: ProductionEvent[];
  nextEventId: number;
  nextProductId: number;
}

/**
 * Inspection outcome function. Production uses seeded randomness; tests may
 * inject a deterministic function keyed by product ID.
 */
export type InspectionFn = (productId: number) => 'ACCEPTED' | 'REJECTED';

export interface ValidationIssue {
  field: keyof SimulationConfig;
  message: string;
}

/**
 * Validates a simulation configuration. Returns a list of issues; an empty
 * list means the configuration is valid.
 */
export function validateConfig(config: SimulationConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const finite = (v: number) => typeof v === 'number' && Number.isFinite(v);

  if (!finite(config.durationSec) || !Number.isInteger(config.durationSec) || config.durationSec <= 0) {
    issues.push({ field: 'durationSec', message: 'Duration must be a positive whole number of seconds.' });
  }
  if (!finite(config.idealCycleSec) || !Number.isInteger(config.idealCycleSec) || config.idealCycleSec <= 0) {
    issues.push({ field: 'idealCycleSec', message: 'Ideal cycle time must be a positive whole number of seconds.' });
  }
  if (!finite(config.actualCycleSec) || !Number.isInteger(config.actualCycleSec) || config.actualCycleSec <= 0) {
    issues.push({ field: 'actualCycleSec', message: 'Actual cycle time must be a positive whole number of seconds.' });
  } else if (finite(config.idealCycleSec) && config.actualCycleSec < config.idealCycleSec) {
    issues.push({ field: 'actualCycleSec', message: 'Actual cycle time must be at least the ideal cycle time.' });
  }
  if (!finite(config.rejectProbability) || config.rejectProbability < 0 || config.rejectProbability > 1) {
    issues.push({ field: 'rejectProbability', message: 'Reject probability must be between 0 and 1.' });
  }
  if (!finite(config.binCapacity) || !Number.isInteger(config.binCapacity) || config.binCapacity <= 0) {
    issues.push({ field: 'binCapacity', message: 'Bin capacity must be a positive whole number.' });
  }
  if (!finite(config.clearingTimeSec) || !Number.isInteger(config.clearingTimeSec) || config.clearingTimeSec <= 0) {
    issues.push({ field: 'clearingTimeSec', message: 'Clearing time must be a positive whole number of seconds.' });
  }
  if (!finite(config.seed) || !Number.isInteger(config.seed)) {
    issues.push({ field: 'seed', message: 'Seed must be a whole number.' });
  }
  return issues;
}
