'use client';

import { ProductionEvent, SimulationState } from '@/lib/simulation/types';

/**
 * Virtual PLC indicator states derived purely from emitted events and the
 * current simulated time. These are simulated indications, not hardware
 * feedback: a sensor/actuator lamp is "active" when its corresponding event
 * occurred within the last two simulated seconds.
 */
export interface IndicatorStates {
  entrySensor: boolean;
  inspectionPass: boolean;
  inspectionFail: boolean;
  rejectActuator: boolean;
  clearingActive: boolean;
  conveyorRunning: boolean;
}

const RECENT_WINDOW_SEC = 2;

export function deriveIndicators(sim: SimulationState): IndicatorStates {
  const recent = (type: ProductionEvent['type']) =>
    sim.events.some((e) => e.type === type && sim.timeSec - e.timeSec < RECENT_WINDOW_SEC && e.timeSec <= sim.timeSec);
  return {
    entrySensor: recent('ARRIVAL'),
    inspectionPass: recent('ACCEPTED'),
    inspectionFail: recent('REJECTED'),
    rejectActuator: recent('REJECTED'),
    clearingActive: sim.lineState === 'STOPPED' && sim.clearingCompleteAtSec !== null,
    conveyorRunning: sim.lineState === 'RUNNING',
  };
}

function Lamp({ on, label, onColor = 'bg-emerald-400', onText }: { on: boolean; label: string; onColor?: string; onText?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden
        className={`inline-block h-3 w-3 rounded-full border ${
          on ? `${onColor} border-transparent shadow-[0_0_6px_currentColor]` : 'border-zinc-600 bg-zinc-800'
        }`}
      />
      <span className="text-xs text-zinc-300">
        {label}: <span className="font-mono font-bold">{on ? (onText ?? 'ON') : 'off'}</span>
      </span>
    </div>
  );
}

export function PlcIndicators({ sim }: { sim: SimulationState }) {
  const ind = deriveIndicators(sim);
  return (
    <div aria-label="Virtual PLC indicators (simulated)" role="group" className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
        Virtual PLC indicators <span className="font-normal normal-case text-zinc-400">(derived from simulated events)</span>
      </h4>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <Lamp on={ind.conveyorRunning} label="Conveyor" onText="RUNNING" />
        <Lamp on={ind.entrySensor} label="Entry sensor" />
        <Lamp on={ind.inspectionPass} label="Inspection pass" />
        <Lamp on={ind.inspectionFail} label="Inspection fail" onColor="bg-red-400" />
        <Lamp on={ind.rejectActuator} label="Reject actuator" onColor="bg-amber-400" />
        <Lamp on={ind.clearingActive} label="Manual clearing" onColor="bg-sky-400" onText="IN PROGRESS" />
      </div>
    </div>
  );
}
