/**
 * Simulation engine tests: configuration validation, seeded PRNG behavior,
 * determinism across playback modes (step / tick / instant), engine
 * invariants after every transition, duration-boundary edge cases, and
 * playback controls (pause semantics via advanceTo, reset reproducibility).
 */

import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  stepNextEvent,
  advanceTo,
  runToCompletion,
  reset,
  currentDowntimeSec,
  InvalidConfigError,
} from '../lib/simulation/engine';
import { SimulationConfig, SimulationState, validateConfig } from '../lib/simulation/types';
import { nextRandom, seedRng } from '../lib/simulation/random';

const BASE: SimulationConfig = {
  durationSec: 600,
  idealCycleSec: 2,
  actualCycleSec: 2,
  rejectProbability: 0.2,
  binCapacity: 5,
  clearingTimeSec: 20,
  seed: 42,
};

/** Checks every documented engine invariant on a state. */
function assertInvariants(s: SimulationState): void {
  const c = s.counters;
  expect(c.total).toBe(c.accepted + c.rejected);
  expect(c.bin).toBeGreaterThanOrEqual(0);
  expect(c.bin).toBeLessThanOrEqual(s.config.binCapacity);
  expect(c.rejected).toBe(c.bin + c.refeedQueued);
  const downtime = currentDowntimeSec(s);
  expect(downtime).toBeGreaterThanOrEqual(0);
  expect(downtime).toBeLessThanOrEqual(s.timeSec);
  // Timestamps nondecreasing, IDs unique and increasing.
  for (let i = 1; i < s.events.length; i++) {
    expect(s.events[i].timeSec).toBeGreaterThanOrEqual(s.events[i - 1].timeSec);
    expect(s.events[i].id).toBeGreaterThan(s.events[i - 1].id);
  }
  // No production events inside downtime windows.
  const stops = s.events.filter((e) => e.type === 'DOWNTIME_START').map((e) => e.timeSec);
  const ends = s.events.filter((e) => e.type === 'DOWNTIME_END').map((e) => e.timeSec);
  for (const e of s.events) {
    if (e.type !== 'ARRIVAL') continue;
    for (let i = 0; i < stops.length; i++) {
      const end = ends[i] ?? Number.POSITIVE_INFINITY;
      expect(e.timeSec <= stops[i] || e.timeSec >= end).toBe(true);
    }
  }
}

describe('configuration validation', () => {
  it('accepts a valid configuration', () => {
    expect(validateConfig(BASE)).toHaveLength(0);
  });

  it('rejects non-finite, non-positive, and out-of-range values with messages', () => {
    const bad = validateConfig({
      durationSec: 0,
      idealCycleSec: -1,
      actualCycleSec: NaN,
      rejectProbability: 1.5,
      binCapacity: 2.5,
      clearingTimeSec: Infinity,
      seed: 0.5,
    });
    expect(bad.map((i) => i.field).sort()).toEqual(
      ['actualCycleSec', 'binCapacity', 'clearingTimeSec', 'durationSec', 'idealCycleSec', 'rejectProbability', 'seed'].sort()
    );
    for (const issue of bad) expect(issue.message.length).toBeGreaterThan(0);
  });

  it('rejects actual cycle shorter than ideal cycle', () => {
    const bad = validateConfig({ ...BASE, idealCycleSec: 3, actualCycleSec: 2 });
    expect(bad.some((i) => i.field === 'actualCycleSec')).toBe(true);
  });

  it('createInitialState throws InvalidConfigError with useful messages', () => {
    expect(() => createInitialState({ ...BASE, durationSec: -5 })).toThrow(InvalidConfigError);
    expect(() => createInitialState({ ...BASE, durationSec: -5 })).toThrow(/Duration/);
  });
});

describe('seeded PRNG', () => {
  it('is deterministic for a given seed', () => {
    let a = seedRng(42);
    let b = seedRng(42);
    for (let i = 0; i < 100; i++) {
      const ra = nextRandom(a);
      const rb = nextRandom(b);
      expect(ra.value).toBe(rb.value);
      expect(ra.value).toBeGreaterThanOrEqual(0);
      expect(ra.value).toBeLessThan(1);
      a = ra.state;
      b = rb.state;
    }
  });

  it('produces different sequences for different seeds', () => {
    const a = nextRandom(seedRng(1));
    const b = nextRandom(seedRng(2));
    expect(a.value).not.toBe(b.value);
  });
});

describe('engine determinism and playback equivalence', () => {
  it('runToCompletion, stepNextEvent loop, and 1-second advanceTo produce identical runs', () => {
    const full = runToCompletion(createInitialState(BASE));

    let stepped = createInitialState(BASE);
    while (stepped.lineState !== 'COMPLETE') stepped = stepNextEvent(stepped);

    let ticked = createInitialState(BASE);
    for (let t = 1; ticked.lineState !== 'COMPLETE'; t++) ticked = advanceTo(ticked, t);

    for (const other of [stepped, ticked]) {
      expect(other.events).toEqual(full.events);
      expect(other.counters).toEqual(full.counters);
      expect(other.downtimeSec).toBe(full.downtimeSec);
      expect(other.timeSec).toBe(full.timeSec);
    }
  });

  it('identical config + seed reproduce identical event logs', () => {
    const a = runToCompletion(createInitialState(BASE));
    const b = runToCompletion(createInitialState({ ...BASE }));
    expect(a.events).toEqual(b.events);
  });

  it('different seeds change outcomes (sanity)', () => {
    const a = runToCompletion(createInitialState(BASE));
    const b = runToCompletion(createInitialState({ ...BASE, seed: 7 }));
    expect(a.counters.rejected).not.toBe(b.counters.rejected);
  });
});

describe('engine invariants', () => {
  it('hold after every transition for a stochastic run', () => {
    let s = createInitialState(BASE);
    assertInvariants(s);
    while (s.lineState !== 'COMPLETE') {
      s = stepNextEvent(s);
      assertInvariants(s);
    }
    expect(s.timeSec).toBe(BASE.durationSec);
    expect(s.events.at(-1)?.type).toBe('RUN_COMPLETE');
  });

  it('hold for an all-reject stress configuration', () => {
    let s = createInitialState({
      durationSec: 60, idealCycleSec: 2, actualCycleSec: 2,
      rejectProbability: 1, binCapacity: 3, clearingTimeSec: 8, seed: 42,
    });
    while (s.lineState !== 'COMPLETE') {
      s = stepNextEvent(s);
      assertInvariants(s);
    }
    expect(s.counters.accepted).toBe(0);
    expect(s.counters.total).toBe(s.counters.rejected);
    expect(s.downtimeSec).toBeGreaterThan(0);
  });
});

describe('engine boundaries and playback controls', () => {
  it('does not advance past the planned duration and emits RUN_COMPLETE exactly once', () => {
    const s = runToCompletion(createInitialState(BASE));
    expect(s.lineState).toBe('COMPLETE');
    expect(s.events.filter((e) => e.type === 'RUN_COMPLETE')).toHaveLength(1);
    expect(Math.max(...s.events.map((e) => e.timeSec))).toBeLessThanOrEqual(BASE.durationSec);
    // Further stepping is a no-op.
    expect(stepNextEvent(s)).toBe(s);
    expect(advanceTo(s, 10_000)).toBe(s);
  });

  it('includes production scheduled exactly at the end boundary', () => {
    // duration 10, cycle 2 → products at 2,4,6,8,10: the unit at t=10 counts.
    const s = runToCompletion(
      createInitialState({ ...BASE, durationSec: 10, rejectProbability: 0 })
    );
    expect(s.counters.total).toBe(5);
    expect(s.events.filter((e) => e.type === 'ARRIVAL').at(-1)?.timeSec).toBe(10);
  });

  it('partial cycles at the end do not produce units', () => {
    // duration 9, cycle 2 → products at 2,4,6,8 only.
    const s = runToCompletion(
      createInitialState({ ...BASE, durationSec: 9, rejectProbability: 0 })
    );
    expect(s.counters.total).toBe(4);
  });

  it('accounts unfinished downtime at the end of the run', () => {
    // capacity 1, clearing 100 → stop at t=2 lasts beyond duration 10.
    const s = runToCompletion(
      createInitialState({
        durationSec: 10, idealCycleSec: 2, actualCycleSec: 2,
        rejectProbability: 1, binCapacity: 1, clearingTimeSec: 100, seed: 1,
      })
    );
    expect(s.downtimeSec).toBe(8);
    expect(s.counters.bin).toBe(1); // never cleared
    expect(s.counters.rejected).toBe(s.counters.bin + s.counters.refeedQueued);
    expect(s.events.at(-1)?.type).toBe('RUN_COMPLETE');
  });

  it('processes clearing that completes exactly at the end boundary', () => {
    // stop at t=2, clearing 4 → cleared exactly at duration 6.
    const s = runToCompletion(
      createInitialState({
        durationSec: 6, idealCycleSec: 2, actualCycleSec: 2,
        rejectProbability: 1, binCapacity: 1, clearingTimeSec: 4, seed: 1,
      })
    );
    const types = s.events.map((e) => e.type);
    expect(types).toContain('BIN_CLEARED');
    expect(types).toContain('DOWNTIME_END');
    expect(s.downtimeSec).toBe(4);
    expect(s.counters.bin).toBe(0);
    expect(s.counters.refeedQueued).toBe(1);
  });

  it('advanceTo processes nothing while paused mid-interval and reports live downtime', () => {
    let s = createInitialState({
      durationSec: 60, idealCycleSec: 2, actualCycleSec: 2,
      rejectProbability: 1, binCapacity: 1, clearingTimeSec: 10, seed: 1,
    });
    s = advanceTo(s, 5); // stop happened at t=2, clearing at 12
    expect(s.lineState).toBe('STOPPED');
    expect(s.timeSec).toBe(5);
    expect(currentDowntimeSec(s)).toBe(3);
    const frozen = advanceTo(s, 5);
    expect(frozen.events).toEqual(s.events);
  });

  it('reset restores the initial state for the same configuration', () => {
    let s = createInitialState(BASE);
    s = advanceTo(s, 100);
    expect(s.events.length).toBeGreaterThan(0);
    const r = reset(s);
    expect(r.timeSec).toBe(0);
    expect(r.events).toHaveLength(0);
    expect(r.counters).toEqual({ total: 0, accepted: 0, rejected: 0, bin: 0, refeedQueued: 0 });
    // A reset run reproduces the original run.
    expect(runToCompletion(r).events).toEqual(runToCompletion(createInitialState(BASE)).events);
  });
});
