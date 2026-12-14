'use client';

/**
 * Scenario comparison panel.
 *
 * Executes the three main presets (and optionally the single-factor
 * sensitivity presets) via compareScenarios(), which creates fresh engine
 * states - the live simulation elsewhere on the dashboard is never touched.
 * Results can be exported as CSV or JSON for the evaluation evidence.
 */

import { useState } from 'react';
import { Download, GitCompareArrows } from 'lucide-react';
import { SCENARIO_PRESETS, SENSITIVITY_PRESETS, ScenarioResult, compareScenarios } from '@/lib/simulation/scenarios';
import { downloadFile, scenariosToCsv, scenariosToJson } from '@/lib/export';
import { formatPercent } from '@/lib/kpi';

/**
 * Runs the comparison presets on fresh, independent engine states - never
 * the live simulation shown elsewhere on the dashboard.
 */
export function ScenarioComparison() {
  const [results, setResults] = useState<ScenarioResult[] | null>(null);
  const [includeSensitivity, setIncludeSensitivity] = useState(false);

  // Stress demo is a live-playback preset, not part of the comparison set.
  const mainPresets = SCENARIO_PRESETS.filter((p) => p.id !== 'stress-demo');

  /** Runs all selected presets instantly on independent engine states. */
  const run = (withSensitivity: boolean) =>
    setResults(compareScenarios(withSensitivity ? [...mainPresets, ...SENSITIVITY_PRESETS] : mainPresets));

  return (
    <section aria-label="Scenario comparison" className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Scenario comparison</h3>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-zinc-400">
            <input
              type="checkbox"
              checked={includeSensitivity}
              onChange={(e) => {
                setIncludeSensitivity(e.target.checked);
                if (results) run(e.target.checked);
              }}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            Include single-factor sensitivity runs
          </label>
          <button type="button" onClick={() => run(includeSensitivity)} className="btn-primary text-xs">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden /> Run all scenarios
          </button>
          <button
            type="button"
            onClick={() => results && downloadFile('linewatch-scenarios.csv', scenariosToCsv(results), 'text/csv;charset=utf-8')}
            disabled={!results}
            className="btn-secondary text-xs disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden /> CSV
          </button>
          <button
            type="button"
            onClick={() => results && downloadFile('linewatch-scenarios.json', scenariosToJson(results), 'application/json')}
            disabled={!results}
            className="btn-secondary text-xs disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden /> JSON
          </button>
        </div>
      </div>

      {!results ? (
        <p className="py-4 text-center text-sm text-zinc-400">
          Run the three preset scenarios (instant, independent runs - the live simulation is not affected).
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <caption className="sr-only">Configuration and measured results per scenario</caption>
              <thead className="text-zinc-400">
                <tr>
                  <th scope="col" className="px-2 py-1.5 font-sans">Metric</th>
                  {results.map((r) => (
                    <th scope="col" key={r.id} className="px-2 py-1.5 font-sans text-zinc-300">
                      {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-zinc-300">
                {(
                  [
                    ['Reject probability (config)', (r: ScenarioResult) => String(r.config.rejectProbability)],
                    ['Bin capacity (config)', (r: ScenarioResult) => String(r.config.binCapacity)],
                    ['Clearing time s (config)', (r: ScenarioResult) => String(r.config.clearingTimeSec)],
                    ['Total processed', (r: ScenarioResult) => String(r.counters.total)],
                    ['Accepted', (r: ScenarioResult) => String(r.counters.accepted)],
                    ['Rejected', (r: ScenarioResult) => String(r.counters.rejected)],
                    ['Refeed queued', (r: ScenarioResult) => String(r.counters.refeedQueued)],
                    ['Downtime (s)', (r: ScenarioResult) => String(r.downtimeSec)],
                    ['Measured reject rate', (r: ScenarioResult) => formatPercent(r.kpis.rejectRate)],
                    ['Availability', (r: ScenarioResult) => formatPercent(r.kpis.availability)],
                    ['Performance', (r: ScenarioResult) => formatPercent(r.kpis.performance)],
                    ['Quality', (r: ScenarioResult) => formatPercent(r.kpis.quality)],
                    ['OEE', (r: ScenarioResult) => formatPercent(r.kpis.oee)],
                    ['Throughput (u/h)', (r: ScenarioResult) => r.kpis.throughputPerHour.toFixed(0)],
                  ] as Array<[string, (r: ScenarioResult) => string]>
                ).map(([label, getter]) => (
                  <tr key={label} className="border-t border-zinc-800/60">
                    <th scope="row" className="px-2 py-1 font-sans font-normal text-zinc-400">
                      {label}
                    </th>
                    {results.map((r) => (
                      <td key={r.id} className="px-2 py-1">
                        {getter(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            All scenarios share seed {results[0]?.config.seed} and a {results[0]?.config.durationSec}s duration.{' '}
            {includeSensitivity
              ? 'The capacity-only and clearing-only runs change exactly one parameter relative to high rejection, decomposing the combined improved-handling effect.'
              : 'Note: the improved-handling scenario changes bin capacity and clearing time simultaneously, so their individual effects cannot be isolated from this comparison.'}{' '}
            A single seeded run is illustrative, not statistical validation.
          </p>
        </>
      )}
    </section>
  );
}
