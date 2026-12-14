/**
 * Tests for CSV/JSON serialization (src/lib/export.ts) and the scenario
 * comparison runner: field escaping per RFC 4180 conventions, header/row
 * layout, determinism of preset runs, and independence from live state.
 */

import { describe, expect, it } from 'vitest';
import { escapeCsvField, toCsv, eventsToCsv, scenariosToCsv } from '../lib/export';
import { createInitialState, runToCompletion } from '../lib/simulation/engine';
import { compareScenarios, SCENARIO_PRESETS } from '../lib/simulation/scenarios';

describe('CSV escaping', () => {
  it('passes plain fields through unchanged', () => {
    expect(escapeCsvField('hello')).toBe('hello');
    expect(escapeCsvField(42)).toBe('42');
  });

  it('returns empty string for null/undefined', () => {
    expect(escapeCsvField(undefined)).toBe('');
    expect(escapeCsvField(null)).toBe('');
  });

  it('quotes fields containing commas, quotes, and newlines', () => {
    expect(escapeCsvField('a,b')).toBe('"a,b"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvField('line1\nline2')).toBe('"line1\nline2"');
  });

  it('joins rows with CRLF', () => {
    expect(toCsv([['a', 'b'], [1, 2]])).toBe('a,b\r\n1,2');
  });
});

describe('event CSV export', () => {
  it('exports one row per event plus header', () => {
    const s = runToCompletion(
      createInitialState({
        durationSec: 10, idealCycleSec: 2, actualCycleSec: 2,
        rejectProbability: 0, binCapacity: 2, clearingTimeSec: 4, seed: 1,
      })
    );
    const lines = eventsToCsv(s.events).split('\r\n');
    expect(lines[0]).toBe('id,timeSec,type,quantity,productId,message,total,accepted,rejected,bin,refeedQueued');
    expect(lines).toHaveLength(s.events.length + 1);
    expect(lines[1].startsWith('1,2,ARRIVAL,1,1,')).toBe(true);
  });
});

describe('scenario comparison (Criterion 3 support)', () => {
  it('runs all presets independently and deterministically', () => {
    const a = compareScenarios();
    const b = compareScenarios();
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('reports measured counters, not the configured probability', () => {
    const results = compareScenarios(SCENARIO_PRESETS.slice(0, 3));
    for (const r of results) {
      expect(r.counters.total).toBe(r.counters.accepted + r.counters.rejected);
      expect(r.kpis.rejectRate).toBeCloseTo(
        r.counters.total > 0 ? r.counters.rejected / r.counters.total : 0,
        12
      );
    }
    // High rejection must process no more than baseline (downtime steals time).
    const [baseline, high] = results;
    expect(high.downtimeSec).toBeGreaterThan(baseline.downtimeSec);
    expect(high.kpis.oee).toBeLessThan(baseline.kpis.oee);
  });

  it('produces a CSV with one row per scenario', () => {
    const results = compareScenarios(SCENARIO_PRESETS.slice(0, 3));
    const lines = scenariosToCsv(results).split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0].startsWith('scenario,durationSec')).toBe(true);
  });
});
