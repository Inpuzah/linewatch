'use client';

/**
 * Event history table with per-type filtering and CSV export.
 *
 * Rows render newest-first and are windowed (most recent `limit` records)
 * to keep long runs responsive; "Show older events" widens the window.
 * Filters affect the display only - CSV export always contains every record.
 */

import { useMemo, useState } from 'react';
import { Download, FilterX } from 'lucide-react';
import { EventType, ProductionEvent } from '@/lib/simulation/types';
import { downloadFile, eventsToCsv } from '@/lib/export';

/** All event types, in engine emission order; used for the filter buttons. */
const ALL_TYPES: EventType[] = [
  'ARRIVAL',
  'ACCEPTED',
  'REJECTED',
  'BIN_FULL',
  'DOWNTIME_START',
  'BIN_CLEARED',
  'REFEED_QUEUED',
  'DOWNTIME_END',
  'RUN_COMPLETE',
];

/** Row accent color per event type (color is supplementary to the text label). */
const TYPE_COLOR: Record<EventType, string> = {
  ARRIVAL: 'text-zinc-300',
  ACCEPTED: 'text-emerald-400',
  REJECTED: 'text-red-400',
  BIN_FULL: 'text-amber-400',
  DOWNTIME_START: 'text-amber-400',
  BIN_CLEARED: 'text-sky-400',
  REFEED_QUEUED: 'text-sky-400',
  DOWNTIME_END: 'text-emerald-400',
  RUN_COMPLETE: 'text-zinc-100',
};

export function EventTable({ events }: { events: ProductionEvent[] }) {
  const [activeTypes, setActiveTypes] = useState<Set<EventType>>(new Set(ALL_TYPES));
  const [limit, setLimit] = useState(100);

  const filtered = useMemo(
    () => events.filter((e) => activeTypes.has(e.type)),
    [events, activeTypes]
  );
  // Keep only the newest `limit` matching records, displayed newest-first.
  const visible = filtered.slice(-limit).reverse();
  const filtersActive = activeTypes.size !== ALL_TYPES.length;

  /** Toggles one event type in or out of the active filter set. */
  const toggleType = (t: EventType) => {
    const next = new Set(activeTypes);
    if (next.has(t)) next.delete(t);
    else next.add(t);
    setActiveTypes(next);
  };

  const exportCsv = () => {
    // Export always covers ALL records, independent of active filters.
    downloadFile('linewatch-events.csv', eventsToCsv(events), 'text/csv;charset=utf-8');
  };

  return (
    <section aria-label="Event history" className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          Event history{' '}
          <span className="font-mono text-zinc-400">
            ({filtered.length}{filtersActive ? ` of ${events.length}` : ''} records)
          </span>
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTypes(new Set(ALL_TYPES))}
            disabled={!filtersActive}
            className="btn-secondary text-xs disabled:opacity-40"
          >
            <FilterX className="h-3.5 w-3.5" aria-hidden /> Reset filters
          </button>
          <button type="button" onClick={exportCsv} disabled={events.length === 0} className="btn-secondary text-xs disabled:opacity-40">
            <Download className="h-3.5 w-3.5" aria-hidden /> Export all as CSV
          </button>
        </div>
      </div>

      <fieldset className="mb-3">
        <legend className="mb-1 text-xs font-medium text-zinc-400">Filter by event type</legend>
        <div className="flex flex-wrap gap-1">
          {ALL_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggleType(t)}
              aria-pressed={activeTypes.has(t)}
              className={`rounded border px-2 py-0.5 font-mono text-xs ${
                activeTypes.has(t)
                  ? 'border-zinc-500 bg-zinc-800 text-zinc-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>

      {events.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-400">No events recorded yet - start a run to populate the log.</p>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-400">No events match the current filters.</p>
      ) : (
        <div className="max-h-80 overflow-auto rounded border border-zinc-800">
          <table className="w-full border-collapse text-left font-mono text-xs">
            <caption className="sr-only">
              Production events with timestamps, quantities, and counter snapshots (newest first)
            </caption>
            <thead className="sticky top-0 bg-zinc-950 text-zinc-400">
              <tr>
                <th scope="col" className="px-2 py-1.5">t (s)</th>
                <th scope="col" className="px-2 py-1.5">ID</th>
                <th scope="col" className="px-2 py-1.5">Type</th>
                <th scope="col" className="px-2 py-1.5">Qty</th>
                <th scope="col" className="px-2 py-1.5">Product</th>
                <th scope="col" className="px-2 py-1.5">Message</th>
                <th scope="col" className="px-2 py-1.5" title="total / accepted / rejected / bin / refeed queued">
                  T/A/R/B/Q
                </th>
              </tr>
            </thead>
            <tbody className="text-zinc-300">
              {visible.map((e) => (
                <tr key={e.id} className="border-t border-zinc-800/60">
                  <td className="px-2 py-1">{e.timeSec}</td>
                  <td className="px-2 py-1 text-zinc-400">#{e.id}</td>
                  <td className={`px-2 py-1 font-bold ${TYPE_COLOR[e.type]}`}>{e.type}</td>
                  <td className="px-2 py-1">{e.quantity}</td>
                  <td className="px-2 py-1">{e.productId ?? '-'}</td>
                  <td className="px-2 py-1 font-sans text-zinc-400">{e.message}</td>
                  <td className="px-2 py-1 text-zinc-400">
                    {e.counters.total}/{e.counters.accepted}/{e.counters.rejected}/{e.counters.bin}/{e.counters.refeedQueued}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 200)} className="btn-secondary mt-2 text-xs">
          Show older events ({filtered.length - limit} hidden)
        </button>
      )}
    </section>
  );
}
