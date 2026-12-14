import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeKpis } from '../lib/kpi';
import { compareScenarios, SCENARIO_PRESETS, SENSITIVITY_PRESETS } from '../lib/simulation/scenarios';
import { scenariosToCsv, scenariosToJson, eventsToCsv } from '../lib/export';
import { KPI_FIXTURES, toKpiInput } from './kpi.test';
import { EXPECTED_EVENTS, runScriptedFixture } from './events.test';

/**
 * Regenerates docs/evidence/ artifacts on every test run so the saved
 * evaluation evidence always reflects the code under test:
 * - Criterion 1: KPI fixture inputs, expected vs actual, pass/fail.
 * - Criterion 2: scripted event-log verification results.
 * - Criterion 3: scenario comparison CSV/JSON from actual runs.
 */

const EVIDENCE_DIR = join(__dirname, '..', '..', 'docs', 'evidence');
const TOLERANCE_PP = 0.005 + 1e-9;

describe('evaluation evidence generation', () => {
  it('writes KPI fixture results (Criterion 1)', () => {
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const rows = KPI_FIXTURES.map((f) => {
      const r = computeKpis(toKpiInput(f));
      const actual = {
        operatingTimeSec: r.operatingTimeSec,
        accepted: toKpiInput(f).accepted,
        availabilityPct: +(r.availability * 100).toFixed(2),
        performancePct: +(r.performance * 100).toFixed(2),
        qualityPct: +(r.quality * 100).toFixed(2),
        oeePct: +(r.oee * 100).toFixed(2),
        rejectRatePct: +(r.rejectRate * 100).toFixed(2),
      };
      const pass =
        actual.operatingTimeSec === f.expected.operatingTimeSec &&
        actual.accepted === f.expected.accepted &&
        (['availabilityPct', 'performancePct', 'qualityPct', 'oeePct', 'rejectRatePct'] as const).every(
          (k) => Math.abs(actual[k] - f.expected[k]) <= TOLERANCE_PP
        );
      return {
        case: f.name,
        inputs: {
          plannedTimeSec: f.plannedTimeSec,
          downtimeSec: f.downtimeSec,
          idealCycleSec: f.idealCycleSec,
          total: f.total,
          rejected: f.rejected,
        },
        expected: f.expected,
        actual,
        pass,
      };
    });
    const passed = rows.filter((r) => r.pass).length;
    writeFileSync(
      join(EVIDENCE_DIR, 'kpi-fixture-results.json'),
      JSON.stringify({ generatedBy: 'npm test (src/tests/evidence.test.ts)', passed, total: rows.length, results: rows }, null, 2)
    );
    expect(passed).toBe(rows.length);
  });

  it('writes event verification results (Criterion 2)', () => {
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const s = runScriptedFixture();
    const records = s.events.map((actual, i) => {
      const [type, timeSec, quantity, productId, [total, accepted, rejected, bin, refeedQueued]] = EXPECTED_EVENTS[i];
      const pass =
        actual.type === type &&
        actual.timeSec === timeSec &&
        actual.quantity === quantity &&
        actual.productId === productId &&
        actual.counters.total === total &&
        actual.counters.accepted === accepted &&
        actual.counters.rejected === rejected &&
        actual.counters.bin === bin &&
        actual.counters.refeedQueued === refeedQueued;
      return {
        record: i + 1,
        expected: { type, timeSec, quantity, productId, counters: { total, accepted, rejected, bin, refeedQueued } },
        actual: { type: actual.type, timeSec: actual.timeSec, quantity: actual.quantity, productId: actual.productId, counters: actual.counters },
        pass,
      };
    });
    const passed = records.filter((r) => r.pass).length;
    writeFileSync(
      join(EVIDENCE_DIR, 'event-verification-results.json'),
      JSON.stringify(
        {
          generatedBy: 'npm test (src/tests/evidence.test.ts)',
          fixture: '2s cycle, capacity 2, 4s clearing, outcomes R A R A R R A, duration 23s',
          passed,
          total: records.length,
          finalCounters: s.counters,
          downtimeSec: s.downtimeSec,
          records,
        },
        null,
        2
      )
    );
    writeFileSync(join(EVIDENCE_DIR, 'event-fixture-log.csv'), eventsToCsv(s.events));
    expect(passed).toBe(EXPECTED_EVENTS.length);
    expect(passed).toBeGreaterThanOrEqual(20);
  });

  it('writes scenario comparison results (Criterion 3)', () => {
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const results = compareScenarios();
    writeFileSync(join(EVIDENCE_DIR, 'scenario-comparison.csv'), scenariosToCsv(results));
    writeFileSync(join(EVIDENCE_DIR, 'scenario-comparison.json'), scenariosToJson(results));
    expect(results.length).toBeGreaterThanOrEqual(3);
  });

  it('writes single-factor sensitivity results (optional runs)', () => {
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    // High rejection baseline + one-parameter-at-a-time variants.
    const presets = [SCENARIO_PRESETS[1], ...SENSITIVITY_PRESETS, SCENARIO_PRESETS[2]];
    const results = compareScenarios(presets);
    writeFileSync(join(EVIDENCE_DIR, 'scenario-sensitivity.csv'), scenariosToCsv(results));
    writeFileSync(join(EVIDENCE_DIR, 'scenario-sensitivity.json'), scenariosToJson(results));
    // Each sensitivity preset changes exactly one parameter vs high rejection.
    const base = SCENARIO_PRESETS[1].config;
    for (const p of SENSITIVITY_PRESETS) {
      const diffs = (Object.keys(base) as Array<keyof typeof base>).filter((k) => p.config[k] !== base[k]);
      expect(diffs).toHaveLength(1);
    }
    expect(results).toHaveLength(4);
  });
});
