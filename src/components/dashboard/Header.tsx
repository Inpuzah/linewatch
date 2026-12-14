'use client';

/**
 * Dashboard header: simulated-data warning banner, application title, line
 * status badge, playback status, and the simulated clock (elapsed vs planned).
 *
 * All indications here reflect simulation state only - there is no hardware.
 */

import { AlertTriangle, Factory } from 'lucide-react';
import { LineState } from '@/lib/simulation/types';
import { PlaybackStatus } from '@/hooks/useSimulation';

/** Formats whole seconds as m:ss for the simulated clock (e.g. 90 -> "1:30"). */
function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Badge text and colors for each engine line state. */
const LINE_BADGE: Record<LineState, { label: string; className: string }> = {
  RUNNING: { label: 'LINE RUNNING', className: 'bg-emerald-900/60 text-emerald-300 border-emerald-700' },
  STOPPED: { label: 'LINE STOPPED', className: 'bg-red-900/60 text-red-300 border-red-700' },
  COMPLETE: { label: 'RUN COMPLETE', className: 'bg-sky-900/60 text-sky-300 border-sky-700' },
};

/** Human-readable labels for the playback hook's status values. */
const STATUS_LABEL: Record<PlaybackStatus, string> = {
  idle: 'Idle',
  running: 'Playing',
  paused: 'Paused',
  complete: 'Finished',
};

/**
 * Renders the top banner and status strip.
 *
 * @param lineState  Engine line state, or null before any run exists.
 * @param status     Playback status from useSimulation.
 * @param elapsedSec Simulated elapsed seconds, or null before any run.
 * @param plannedSec Configured run duration in seconds, or null before any run.
 */
export function Header({
  lineState,
  status,
  elapsedSec,
  plannedSec,
}: {
  lineState: LineState | null;
  status: PlaybackStatus;
  elapsedSec: number | null;
  plannedSec: number | null;
}) {
  const badge = lineState ? LINE_BADGE[lineState] : null;
  // A reset/initial run exists but playback hasn't started: show READY
  // instead of RUNNING so the badge matches reality.
  const idleReady = status === 'idle' && lineState === 'RUNNING';
  return (
    <header className="border-b border-zinc-800 bg-zinc-950">
      <div
        className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-1 text-center text-xs font-bold tracking-wider text-black"
        role="note"
      >
        <AlertTriangle className="h-4 w-4" aria-hidden />
        SIMULATED DATA - NOT CONNECTED TO EQUIPMENT
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Factory className="h-7 w-7 text-amber-400" aria-hidden />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">LineWatch</h1>
            <p className="text-xs text-zinc-400">Manufacturing reject tracking &amp; process performance - Developed by Shane L.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {badge ? (
            <span className={`rounded border px-2 py-1 font-mono text-xs font-bold ${idleReady ? 'border-zinc-600 bg-zinc-900 text-zinc-300' : badge.className}`}>
              {idleReady ? 'LINE READY' : badge.label}
            </span>
          ) : (
            <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs font-bold text-zinc-400">
              NO RUN
            </span>
          )}
          <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300">
            Playback: {STATUS_LABEL[status]}
          </span>
          <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-zinc-300">
            {elapsedSec !== null && plannedSec !== null
              ? `t = ${formatClock(elapsedSec)} / ${formatClock(plannedSec)} (sim)`
              : 'no simulated time'}
          </span>
        </div>
      </div>
    </header>
  );
}
