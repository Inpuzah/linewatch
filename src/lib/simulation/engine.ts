/**
 * Pure, deterministic, event-driven simulation engine.
 *
 * No React, browser timers, or wall-clock time: all transitions are driven
 * by simulated scheduled times. Every public function returns a new state
 * (immutable updates), so identical configuration + seed always produce
 * identical results regardless of playback granularity.
 *
 * Counter semantics within a product-completion transition:
 *   ARRIVAL increments `total`; the following ACCEPTED/REJECTED record
 *   increments `accepted` or `rejected` (and `bin` on rejection). Counter
 *   snapshots are taken after each individual record is applied.
 */

import {
  Counters,
  InspectionFn,
  ProductionEvent,
  SimulationConfig,
  SimulationState,
  validateConfig,
} from './types';
import { nextRandom, seedRng } from './random';

export class InvalidConfigError extends Error {
  readonly issues: ReturnType<typeof validateConfig>;
  constructor(issues: ReturnType<typeof validateConfig>) {
    super(`Invalid simulation configuration: ${issues.map((i) => i.message).join(' ')}`);
    this.name = 'InvalidConfigError';
    this.issues = issues;
  }
}

function emptyCounters(): Counters {
  return { total: 0, accepted: 0, rejected: 0, bin: 0, refeedQueued: 0 };
}

/** Creates the initial state. Throws InvalidConfigError on bad input. */
export function createInitialState(config: SimulationConfig): SimulationState {
  const issues = validateConfig(config);
  if (issues.length > 0) throw new InvalidConfigError(issues);
  return {
    config: { ...config },
    timeSec: 0,
    lineState: 'RUNNING',
    // First product completes after one actual cycle.
    nextProductionAtSec: config.actualCycleSec,
    clearingCompleteAtSec: null,
    downtimeStartSec: null,
    downtimeSec: 0,
    counters: emptyCounters(),
    rngState: seedRng(config.seed),
    events: [],
    nextEventId: 1,
    nextProductId: 1,
  };
}

/** Resets to the initial state for the same configuration. */
export function reset(state: SimulationState): SimulationState {
  return createInitialState(state.config);
}

/** Time of the next scheduled transition, or null if none remains. */
export function nextScheduledTimeSec(state: SimulationState): number | null {
  if (state.lineState === 'COMPLETE') return null;
  const candidates: number[] = [];
  if (state.nextProductionAtSec !== null && state.nextProductionAtSec <= state.config.durationSec) {
    candidates.push(state.nextProductionAtSec);
  }
  if (state.clearingCompleteAtSec !== null && state.clearingCompleteAtSec <= state.config.durationSec) {
    candidates.push(state.clearingCompleteAtSec);
  }
  // The run-complete boundary is itself a scheduled transition.
  candidates.push(state.config.durationSec);
  return Math.min(...candidates);
}

interface Draft {
  state: SimulationState;
  events: ProductionEvent[];
}

function emit(
  draft: Draft,
  timeSec: number,
  type: ProductionEvent['type'],
  quantity: number,
  message: string,
  productId?: number
): void {
  const ev: ProductionEvent = {
    id: draft.state.nextEventId,
    timeSec,
    type,
    quantity,
    ...(productId !== undefined ? { productId } : {}),
    message,
    counters: { ...draft.state.counters },
  };
  draft.state = { ...draft.state, nextEventId: draft.state.nextEventId + 1 };
  draft.events.push(ev);
}

/** Applies the single scheduled transition at `t`. */
function applyTransitionAt(draft: Draft, t: number, inspect?: InspectionFn): void {
  const s = draft.state;
  const cfg = s.config;

  if (s.clearingCompleteAtSec === t) {
    // Bin clearing completes: clear bin, queue refeed, end downtime, resume.
    const cleared = s.counters.bin;
    draft.state = {
      ...s,
      timeSec: t,
      counters: { ...s.counters, bin: 0 },
    };
    emit(draft, t, 'BIN_CLEARED', cleared, `Reject bin cleared (${cleared} unit${cleared === 1 ? '' : 's'} removed).`);

    draft.state = {
      ...draft.state,
      counters: { ...draft.state.counters, refeedQueued: draft.state.counters.refeedQueued + cleared },
    };
    emit(
      draft,
      t,
      'REFEED_QUEUED',
      cleared,
      `${cleared} cleared unit${cleared === 1 ? '' : 's'} queued for refeed (tracked only - not re-processed in MVP).`
    );

    const downtimeStart = draft.state.downtimeStartSec ?? t;
    draft.state = {
      ...draft.state,
      lineState: 'RUNNING',
      clearingCompleteAtSec: null,
      downtimeStartSec: null,
      downtimeSec: draft.state.downtimeSec + (t - downtimeStart),
      nextProductionAtSec: t + cfg.actualCycleSec,
    };
    emit(draft, t, 'DOWNTIME_END', 0, `Conveyor resumed after ${t - downtimeStart}s of downtime.`);
    return;
  }

  if (s.nextProductionAtSec === t) {
    // Product completes its cycle: arrival, inspection, possible bin-full stop.
    const productId = s.nextProductId;
    draft.state = {
      ...s,
      timeSec: t,
      nextProductId: productId + 1,
      counters: { ...s.counters, total: s.counters.total + 1 },
    };
    emit(draft, t, 'ARRIVAL', 1, `Product #${productId} reached inspection.`, productId);

    let outcome: 'ACCEPTED' | 'REJECTED';
    if (inspect) {
      outcome = inspect(productId);
    } else {
      const { value, state: rngState } = nextRandom(draft.state.rngState);
      draft.state = { ...draft.state, rngState };
      outcome = value < cfg.rejectProbability ? 'REJECTED' : 'ACCEPTED';
    }

    if (outcome === 'ACCEPTED') {
      draft.state = {
        ...draft.state,
        counters: { ...draft.state.counters, accepted: draft.state.counters.accepted + 1 },
        nextProductionAtSec: t + cfg.actualCycleSec,
      };
      emit(draft, t, 'ACCEPTED', 1, `Product #${productId} passed inspection.`, productId);
      return;
    }

    draft.state = {
      ...draft.state,
      counters: {
        ...draft.state.counters,
        rejected: draft.state.counters.rejected + 1,
        bin: draft.state.counters.bin + 1,
      },
    };
    emit(draft, t, 'REJECTED', 1, `Product #${productId} failed inspection → reject bin.`, productId);

    if (draft.state.counters.bin >= cfg.binCapacity) {
      draft.state = { ...draft.state, nextProductionAtSec: null };
      emit(draft, t, 'BIN_FULL', draft.state.counters.bin, `Reject bin full (${draft.state.counters.bin}/${cfg.binCapacity}).`);
      draft.state = {
        ...draft.state,
        lineState: 'STOPPED',
        downtimeStartSec: t,
        clearingCompleteAtSec: t + cfg.clearingTimeSec,
      };
      emit(draft, t, 'DOWNTIME_START', 0, `Conveyor stopped; simulated manual clearing takes ${cfg.clearingTimeSec}s.`);
    } else {
      draft.state = { ...draft.state, nextProductionAtSec: t + cfg.actualCycleSec };
    }
    return;
  }

  // Planned duration boundary: account for unfinished downtime and finish.
  const d = cfg.durationSec;
  draft.state = { ...s, timeSec: d };
  if (draft.state.downtimeStartSec !== null) {
    draft.state = {
      ...draft.state,
      downtimeSec: draft.state.downtimeSec + (d - draft.state.downtimeStartSec),
      downtimeStartSec: null,
    };
  }
  draft.state = {
    ...draft.state,
    lineState: 'COMPLETE',
    nextProductionAtSec: null,
    clearingCompleteAtSec: null,
  };
  emit(draft, d, 'RUN_COMPLETE', 0, `Planned run of ${d}s complete.`);
}

function commit(draft: Draft): SimulationState {
  return { ...draft.state, events: [...draft.state.events, ...draft.events] };
}

/**
 * Executes exactly one scheduled transition (which may emit several log
 * records). No-op once the run is complete.
 */
export function stepNextEvent(state: SimulationState, inspect?: InspectionFn): SimulationState {
  const t = nextScheduledTimeSec(state);
  if (t === null) return state;
  const draft: Draft = { state, events: [] };
  applyTransitionAt(draft, t, inspect);
  return commit(draft);
}

/**
 * Advances simulated time to `targetTimeSec`, processing every scheduled
 * transition up to and including that boundary (clamped to the planned
 * duration). Events exactly at the boundary are included.
 */
export function advanceTo(state: SimulationState, targetTimeSec: number, inspect?: InspectionFn): SimulationState {
  if (!Number.isFinite(targetTimeSec)) return state;
  const target = Math.min(targetTimeSec, state.config.durationSec);
  let current = state;
  for (;;) {
    const t = nextScheduledTimeSec(current);
    if (t === null || t > target) break;
    current = stepNextEvent(current, inspect);
  }
  if (current.lineState !== 'COMPLETE' && target > current.timeSec) {
    current = { ...current, timeSec: target };
  }
  return current;
}

/**
 * Total downtime including any in-progress downtime interval, for live KPI
 * display. Completed runs have already folded this into `downtimeSec`.
 */
export function currentDowntimeSec(state: SimulationState): number {
  const inProgress = state.downtimeStartSec !== null ? state.timeSec - state.downtimeStartSec : 0;
  return state.downtimeSec + inProgress;
}

/** Runs every remaining transition through the planned duration. */
export function runToCompletion(state: SimulationState, inspect?: InspectionFn): SimulationState {
  let current = state;
  while (current.lineState !== 'COMPLETE') {
    current = stepNextEvent(current, inspect);
  }
  return current;
}
