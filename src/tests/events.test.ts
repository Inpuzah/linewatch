import { describe, expect, it } from 'vitest';
import { createInitialState, runToCompletion, stepNextEvent } from '../lib/simulation/engine';
import { EventType, InspectionFn, SimulationConfig } from '../lib/simulation/types';

/**
 * Criterion 2 - Event logging against a hand-authored fixture.
 *
 * Scripted scenario from the project specification: 2-second cycle,
 * bin capacity 2, 4-second clearing, deterministic inspection outcomes
 * reject, accept, reject, accept, reject, reject, accept (products 1–7).
 * Duration 23 s so the next product (t = 24) is never produced.
 *
 * Expected sequence derived independently by hand:
 *   t2  P1 ARRIVAL/REJECTED (bin 1)
 *   t4  P2 ARRIVAL/ACCEPTED
 *   t6  P3 ARRIVAL/REJECTED → bin 2 full → BIN_FULL, DOWNTIME_START
 *   t10 BIN_CLEARED(2), REFEED_QUEUED(2), DOWNTIME_END → next product t12
 *   t12 P4 ARRIVAL/ACCEPTED
 *   t14 P5 ARRIVAL/REJECTED (bin 1)
 *   t16 P6 ARRIVAL/REJECTED → full → BIN_FULL, DOWNTIME_START
 *   t20 BIN_CLEARED(2), REFEED_QUEUED(2), DOWNTIME_END → next product t22
 *   t22 P7 ARRIVAL/ACCEPTED
 *   t23 RUN_COMPLETE
 */

const CONFIG: SimulationConfig = {
  durationSec: 23,
  idealCycleSec: 2,
  actualCycleSec: 2,
  rejectProbability: 0, // unused: inspection is injected
  binCapacity: 2,
  clearingTimeSec: 4,
  seed: 1,
};

const OUTCOMES: Record<number, 'ACCEPTED' | 'REJECTED'> = {
  1: 'REJECTED', 2: 'ACCEPTED', 3: 'REJECTED', 4: 'ACCEPTED',
  5: 'REJECTED', 6: 'REJECTED', 7: 'ACCEPTED',
};

const inspect: InspectionFn = (productId) => {
  const outcome = OUTCOMES[productId];
  if (!outcome) throw new Error(`Unexpected product #${productId}: fixture defines only 7 outcomes.`);
  return outcome;
};

/** [type, timeSec, quantity, productId?, [total, accepted, rejected, bin, refeedQueued]] */
type ExpectedRecord = [EventType, number, number, number | undefined, [number, number, number, number, number]];

export const EXPECTED_EVENTS: ExpectedRecord[] = [
  ['ARRIVAL',        2, 1, 1, [1, 0, 0, 0, 0]],
  ['REJECTED',       2, 1, 1, [1, 0, 1, 1, 0]],
  ['ARRIVAL',        4, 1, 2, [2, 0, 1, 1, 0]],
  ['ACCEPTED',       4, 1, 2, [2, 1, 1, 1, 0]],
  ['ARRIVAL',        6, 1, 3, [3, 1, 1, 1, 0]],
  ['REJECTED',       6, 1, 3, [3, 1, 2, 2, 0]],
  ['BIN_FULL',       6, 2, undefined, [3, 1, 2, 2, 0]],
  ['DOWNTIME_START', 6, 0, undefined, [3, 1, 2, 2, 0]],
  ['BIN_CLEARED',   10, 2, undefined, [3, 1, 2, 0, 0]],
  ['REFEED_QUEUED', 10, 2, undefined, [3, 1, 2, 0, 2]],
  ['DOWNTIME_END',  10, 0, undefined, [3, 1, 2, 0, 2]],
  ['ARRIVAL',       12, 1, 4, [4, 1, 2, 0, 2]],
  ['ACCEPTED',      12, 1, 4, [4, 2, 2, 0, 2]],
  ['ARRIVAL',       14, 1, 5, [5, 2, 2, 0, 2]],
  ['REJECTED',      14, 1, 5, [5, 2, 3, 1, 2]],
  ['ARRIVAL',       16, 1, 6, [6, 2, 3, 1, 2]],
  ['REJECTED',      16, 1, 6, [6, 2, 4, 2, 2]],
  ['BIN_FULL',      16, 2, undefined, [6, 2, 4, 2, 2]],
  ['DOWNTIME_START',16, 0, undefined, [6, 2, 4, 2, 2]],
  ['BIN_CLEARED',   20, 2, undefined, [6, 2, 4, 0, 2]],
  ['REFEED_QUEUED', 20, 2, undefined, [6, 2, 4, 0, 4]],
  ['DOWNTIME_END',  20, 0, undefined, [6, 2, 4, 0, 4]],
  ['ARRIVAL',       22, 1, 7, [7, 2, 4, 0, 4]],
  ['ACCEPTED',      22, 1, 7, [7, 3, 4, 0, 4]],
  ['RUN_COMPLETE',  23, 0, undefined, [7, 3, 4, 0, 4]],
];

export function runScriptedFixture() {
  return runToCompletion(createInitialState(CONFIG), inspect);
}

describe('event logging against hand-authored fixture (Criterion 2)', () => {
  it('verifies at least 20 predetermined records', () => {
    expect(EXPECTED_EVENTS.length).toBeGreaterThanOrEqual(20);
  });

  it('emits exactly the expected event sequence', () => {
    const s = runScriptedFixture();
    expect(s.events).toHaveLength(EXPECTED_EVENTS.length);
    s.events.forEach((actual, i) => {
      const [type, timeSec, quantity, productId, [total, accepted, rejected, bin, refeedQueued]] = EXPECTED_EVENTS[i];
      expect(actual.type, `record ${i + 1} type`).toBe(type);
      expect(actual.timeSec, `record ${i + 1} timeSec`).toBe(timeSec);
      expect(actual.quantity, `record ${i + 1} quantity`).toBe(quantity);
      expect(actual.productId, `record ${i + 1} productId`).toBe(productId);
      expect(actual.counters, `record ${i + 1} counters`).toEqual({ total, accepted, rejected, bin, refeedQueued });
      expect(actual.id, `record ${i + 1} id`).toBe(i + 1);
    });
  });

  it('orders same-timestamp records consistently (bin-full cascade, clearing cascade)', () => {
    const s = runScriptedFixture();
    const atSix = s.events.filter((e) => e.timeSec === 6).map((e) => e.type);
    expect(atSix).toEqual(['ARRIVAL', 'REJECTED', 'BIN_FULL', 'DOWNTIME_START']);
    const atTen = s.events.filter((e) => e.timeSec === 10).map((e) => e.type);
    expect(atTen).toEqual(['BIN_CLEARED', 'REFEED_QUEUED', 'DOWNTIME_END']);
  });

  it('accumulates exactly 8 seconds of downtime and final counters', () => {
    const s = runScriptedFixture();
    expect(s.downtimeSec).toBe(8);
    expect(s.counters).toEqual({ total: 7, accepted: 3, rejected: 4, bin: 0, refeedQueued: 4 });
    expect(s.lineState).toBe('COMPLETE');
  });

  it('is reproducible and identical under step-by-step playback', () => {
    const a = runScriptedFixture();
    const b = runScriptedFixture();
    expect(a.events).toEqual(b.events);

    let stepped = createInitialState(CONFIG);
    while (stepped.lineState !== 'COMPLETE') stepped = stepNextEvent(stepped, inspect);
    expect(stepped.events).toEqual(a.events);
  });

  it('never counts refeed-queued material as output or accepted units', () => {
    const s = runScriptedFixture();
    // 7 products entered inspection; refeedQueued (4) is tracked separately.
    expect(s.counters.total).toBe(7);
    expect(s.counters.accepted + s.counters.rejected).toBe(7);
    expect(s.counters.refeedQueued).toBe(4);
  });
});
