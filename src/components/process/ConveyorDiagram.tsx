'use client';

import { SimulationState } from '@/lib/simulation/types';
import { deriveIndicators } from './PlcIndicators';

/**
 * SVG schematic of the simulated flow:
 * product feed → entry sensor → inspection → reject gate → accepted output,
 * with a reject accumulation bin below the gate. All indications are
 * simulated (derived from emitted events), not hardware feedback.
 */
export function ConveyorDiagram({ sim }: { sim: SimulationState }) {
  const ind = deriveIndicators(sim);
  const running = sim.lineState === 'RUNNING';
  const stopped = sim.lineState === 'STOPPED';
  const binPct = Math.min(sim.counters.bin / sim.config.binCapacity, 1);
  const beltColor = running ? '#34d399' : stopped ? '#f87171' : '#38bdf8';

  return (
    <figure className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
      <svg viewBox="0 0 640 230" role="img" aria-label="Conveyor line schematic (simulated)" className="w-full">
        <title>Simulated conveyor line: feed, entry sensor, inspection, reject gate, accepted output, reject bin</title>

        {/* Belt */}
        <rect x="20" y="100" width="600" height="18" rx="4" fill="#27272a" stroke="#3f3f46" />
        <rect x="20" y="100" width="600" height="4" fill={beltColor} opacity="0.7">
          {running && (
            <animate attributeName="opacity" values="0.4;0.9;0.4" dur="1.2s" repeatCount="indefinite" />
          )}
        </rect>

        {/* Product feed */}
        <rect x="20" y="58" width="76" height="34" rx="4" fill="#18181b" stroke="#52525b" />
        <text x="58" y="79" textAnchor="middle" fill="#d4d4d8" fontSize="11">Feed</text>
        <path d="M58 92 L58 100" stroke="#71717a" strokeWidth="2" markerEnd="url(#arrow)" />

        {/* Entry sensor */}
        <circle cx="180" cy="86" r="8" fill={ind.entrySensor ? '#34d399' : '#3f3f46'} stroke="#52525b" />
        <line x1="180" y1="94" x2="180" y2="100" stroke="#52525b" strokeWidth="2" />
        <text x="180" y="70" textAnchor="middle" fill="#a1a1aa" fontSize="10">
          Entry sensor {ind.entrySensor ? '(TRIG)' : ''}
        </text>

        {/* Inspection station */}
        <rect x="280" y="52" width="90" height="40" rx="4" fill="#18181b" stroke={ind.inspectionFail ? '#f87171' : ind.inspectionPass ? '#34d399' : '#52525b'} strokeWidth="2" />
        <text x="325" y="69" textAnchor="middle" fill="#d4d4d8" fontSize="11">Inspection</text>
        <text x="325" y="84" textAnchor="middle" fill={ind.inspectionFail ? '#f87171' : ind.inspectionPass ? '#34d399' : '#a1a1aa'} fontSize="10">
          {ind.inspectionFail ? 'FAIL' : ind.inspectionPass ? 'PASS' : 'idle'}
        </text>
        <line x1="325" y1="92" x2="325" y2="100" stroke="#52525b" strokeWidth="2" />

        {/* Reject gate / actuator */}
        <rect x="430" y="58" width="80" height="34" rx="4" fill="#18181b" stroke={ind.rejectActuator ? '#fbbf24' : '#52525b'} strokeWidth="2" />
        <text x="470" y="74" textAnchor="middle" fill="#d4d4d8" fontSize="11">Reject gate</text>
        <text x="470" y="86" textAnchor="middle" fill={ind.rejectActuator ? '#fbbf24' : '#a1a1aa'} fontSize="9">
          {ind.rejectActuator ? 'DIVERT' : 'pass-through'}
        </text>
        <line x1="470" y1="92" x2="470" y2="100" stroke="#52525b" strokeWidth="2" />

        {/* Divert path to bin */}
        <path d="M470 118 L470 140" stroke={ind.rejectActuator ? '#fbbf24' : '#3f3f46'} strokeWidth="2" markerEnd="url(#arrow)" />

        {/* Reject bin with fill level */}
        <rect x="438" y="142" width="64" height="56" rx="3" fill="#18181b" stroke={sim.counters.bin >= sim.config.binCapacity ? '#f87171' : '#52525b'} strokeWidth="2" />
        <rect
          x="441"
          y={195 - 50 * binPct}
          width="58"
          height={50 * binPct}
          fill={binPct >= 1 ? '#f87171' : '#fbbf24'}
          opacity="0.8"
        />
        <text x="470" y="173" textAnchor="middle" fill="#fafafa" fontSize="11" fontWeight="bold">
          {sim.counters.bin}/{sim.config.binCapacity}
        </text>
        <text x="470" y="212" textAnchor="middle" fill="#a1a1aa" fontSize="10">Reject bin</text>

        {/* Clearing indication */}
        {ind.clearingActive && (
          <text x="470" y="132" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold">
            CLEARING (simulated)…
          </text>
        )}

        {/* Accepted output */}
        <rect x="548" y="58" width="72" height="34" rx="4" fill="#18181b" stroke="#34d399" />
        <text x="584" y="74" textAnchor="middle" fill="#d4d4d8" fontSize="11">Accepted</text>
        <text x="584" y="86" textAnchor="middle" fill="#34d399" fontSize="10" fontWeight="bold">
          {sim.counters.accepted}
        </text>

        {/* Line state label */}
        <text x="20" y="145" fill={beltColor} fontSize="12" fontWeight="bold">
          Conveyor: {sim.lineState}
        </text>
        <text x="20" y="162" fill="#a1a1aa" fontSize="10">
          Downtime so far: {sim.downtimeSec + (sim.downtimeStartSec !== null ? sim.timeSec - sim.downtimeStartSec : 0)}s
        </text>
        <text x="20" y="179" fill="#a1a1aa" fontSize="10">
          Refeed queued: {sim.counters.refeedQueued} (tracked only - not re-processed in MVP)
        </text>

        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6" fill="none" stroke="#71717a" />
          </marker>
        </defs>
      </svg>
      <figcaption className="mt-1 text-xs text-zinc-400">
        Simulated process schematic - indications derive from emitted simulation events, not hardware feedback.
      </figcaption>
    </figure>
  );
}
