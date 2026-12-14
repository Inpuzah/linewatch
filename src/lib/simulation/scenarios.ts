/**
 * Scenario presets and comparison runner.
 *
 * Preset values are model assumptions for a hypothetical line, not real
 * factory measurements. Comparison runs execute on independent states and
 * never mutate a live simulation.
 */

import { SimulationConfig } from './types';
import { createInitialState, runToCompletion, currentDowntimeSec } from './engine';
import { computeKpis, KpiResult } from '../kpi';

export interface ScenarioPreset {
  id: string;
  name: string;
  description: string;
  config: SimulationConfig;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'baseline',
    name: 'Baseline',
    description: 'Nominal operation with a 5% reject probability.',
    config: {
      durationSec: 600,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 0.05,
      binCapacity: 5,
      clearingTimeSec: 20,
      seed: 42,
    },
  },
  {
    id: 'high-rejection',
    name: 'High rejection',
    description: 'Elevated 20% reject probability; same handling as baseline.',
    config: {
      durationSec: 600,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 0.2,
      binCapacity: 5,
      clearingTimeSec: 20,
      seed: 42,
    },
  },
  {
    id: 'improved-handling',
    name: 'Improved handling',
    description:
      'High rejection with doubled bin capacity and halved clearing time. Note: changes two factors at once, so their individual effects cannot be isolated.',
    config: {
      durationSec: 600,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 0.2,
      binCapacity: 10,
      clearingTimeSec: 10,
      seed: 42,
    },
  },
  {
    id: 'stress-demo',
    name: 'Stress demo',
    description: 'Short live-demo preset: 100% rejects force rapid bin-full stoppages.',
    config: {
      durationSec: 60,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 1,
      binCapacity: 3,
      clearingTimeSec: 8,
      seed: 42,
    },
  },
];

/**
 * Optional single-factor sensitivity presets: each changes exactly one
 * parameter relative to the high-rejection scenario, so the individual
 * effects of bin capacity and clearing time can be decomposed.
 */
export const SENSITIVITY_PRESETS: ScenarioPreset[] = [
  {
    id: 'capacity-only',
    name: 'Capacity only',
    description: 'High rejection with doubled bin capacity (10); clearing time unchanged (20 s).',
    config: {
      durationSec: 600,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 0.2,
      binCapacity: 10,
      clearingTimeSec: 20,
      seed: 42,
    },
  },
  {
    id: 'clearing-only',
    name: 'Clearing only',
    description: 'High rejection with halved clearing time (10 s); bin capacity unchanged (5).',
    config: {
      durationSec: 600,
      idealCycleSec: 2,
      actualCycleSec: 2,
      rejectProbability: 0.2,
      binCapacity: 5,
      clearingTimeSec: 10,
      seed: 42,
    },
  },
];

export interface ScenarioResult {
  id: string;
  name: string;
  config: SimulationConfig;
  counters: {
    total: number;
    accepted: number;
    rejected: number;
    bin: number;
    refeedQueued: number;
  };
  downtimeSec: number;
  eventCount: number;
  kpis: KpiResult;
}

/** Runs one configuration to completion on a fresh, independent state. */
export function runScenario(id: string, name: string, config: SimulationConfig): ScenarioResult {
  const finalState = runToCompletion(createInitialState(config));
  const downtimeSec = currentDowntimeSec(finalState);
  const kpis = computeKpis({
    plannedTimeSec: config.durationSec,
    downtimeSec,
    idealCycleSec: config.idealCycleSec,
    totalProcessed: finalState.counters.total,
    accepted: finalState.counters.accepted,
    rejected: finalState.counters.rejected,
  });
  return {
    id,
    name,
    config: { ...config },
    counters: { ...finalState.counters },
    downtimeSec,
    eventCount: finalState.events.length,
    kpis,
  };
}

/** Runs each preset independently; never touches a live simulation state. */
export function compareScenarios(presets: ScenarioPreset[] = SCENARIO_PRESETS): ScenarioResult[] {
  return presets.map((p) => runScenario(p.id, p.name, p.config));
}
