'use client';

/**
 * Top-level dashboard composition (the whole single-page application).
 *
 * Owns the one live simulation via useSimulation() and fans its state out to
 * the presentational sections: header, config/controls, process schematic,
 * virtual PLC indicators, KPI cards, charts, event log, and the independent
 * scenario comparison. KPIs are recomputed from engine counters on every
 * render so the displayed numbers always reconcile with the event log.
 */

import { useSimulation } from '@/hooks/useSimulation';
import { computeKpis } from '@/lib/kpi';
import { currentDowntimeSec } from '@/lib/simulation/engine';
import { Header } from './Header';
import { ConfigPanel } from './ConfigPanel';
import { KpiCards } from './KpiCards';
import { Charts } from './Charts';
import { EventTable } from './EventTable';
import { ScenarioComparison } from './ScenarioComparison';
import { ConveyorDiagram } from '../process/ConveyorDiagram';
import { PlcIndicators } from '../process/PlcIndicators';

export function Dashboard() {
  const { sim, status, speed, configErrors, start, pause, resume, step, runInstantly, reset, setSpeed } = useSimulation();

  const downtimeSec = sim ? currentDowntimeSec(sim) : 0;
  // Live runs use elapsed simulated time as planned time; completed runs use
  // the configured duration (equal at completion since time ends at duration).
  const kpis = sim
    ? computeKpis({
        plannedTimeSec: sim.lineState === 'COMPLETE' ? sim.config.durationSec : sim.timeSec,
        downtimeSec,
        idealCycleSec: sim.config.idealCycleSec,
        totalProcessed: sim.counters.total,
        accepted: sim.counters.accepted,
        rejected: sim.counters.rejected,
      })
    : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Header
        lineState={sim?.lineState ?? null}
        status={status}
        elapsedSec={sim?.timeSec ?? null}
        plannedSec={sim?.config.durationSec ?? null}
      />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-4">
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <ConfigPanel
              status={status}
              speed={speed}
              engineErrors={configErrors}
              onStart={start}
              onPause={pause}
              onResume={resume}
              onStep={step}
              onReset={reset}
              onRunInstantly={runInstantly}
              onSetSpeed={setSpeed}
            />
            {sim && <PlcIndicators sim={sim} />}
          </div>
          <div className="space-y-4">
            {sim ? (
              <ConveyorDiagram sim={sim} />
            ) : (
              <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
                Configure and start a run to see the simulated conveyor line.
              </div>
            )}
            <KpiCards counters={sim?.counters ?? null} kpis={kpis} downtimeSec={downtimeSec} />
          </div>
        </div>
        <Charts events={sim?.events ?? []} elapsedSec={sim?.timeSec ?? 0} idealCycleSec={sim?.config.idealCycleSec ?? 1} />
        <EventTable events={sim?.events ?? []} />
        <ScenarioComparison />
        <footer className="border-t border-zinc-800 pt-3 pb-6 text-xs text-zinc-400">
          <p>
            LineWatch - TECH 4800 applied project (Bowling Green State University). All data shown is produced by a
            deterministic simulation of a hypothetical food-manufacturing conveyor line. No equipment is connected.
            Known MVP limitation: refeed-queued material is tracked but not re-processed, and is never counted as
            output or accepted units.
          </p>
        </footer>
      </main>
    </div>
  );
}
