'use client';

/**
 * Production and trend charts driven entirely by recorded simulation events.
 *
 * - Left: stacked bar chart of accepted/rejected units per time bucket
 *   (bucket size auto-scales with the elapsed horizon, see chartData.ts).
 * - Right: cumulative OEE and availability percentages sampled at bucket
 *   boundaries, so the trend reflects exactly what the event log recorded.
 */

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ProductionEvent } from '@/lib/simulation/types';
import { bucketProduction, oeeTrend } from '@/lib/chartData';

/** Shared axis tick styling for the dark theme. */
const AXIS_STYLE = { fontSize: 11, fill: '#a1a1aa' };

/**
 * @param events        Full event history for the current run.
 * @param elapsedSec    Simulated elapsed time (chart x-axis horizon).
 * @param idealCycleSec Ideal cycle time, needed for the OEE trend samples.
 */
export function Charts({
  events,
  elapsedSec,
  idealCycleSec,
}: {
  events: ProductionEvent[];
  elapsedSec: number;
  idealCycleSec: number;
}) {
  const production = bucketProduction(events, elapsedSec);
  const trend = oeeTrend(events, elapsedSec, idealCycleSec);

  if (production.length === 0) {
    return (
      <section aria-label="Charts" className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-400">
        Charts appear once the simulation has run - no events recorded yet.
      </section>
    );
  }

  return (
    <section aria-label="Charts" className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-zinc-400">
          Production by time bucket (units)
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={production} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" tick={AXIS_STYLE} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={AXIS_STYLE} label={{ value: 'units', angle: -90, position: 'insideLeft', style: AXIS_STYLE }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', fontSize: 12 }}
                labelStyle={{ color: '#e4e4e7' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="accepted" name="Accepted" stackId="p" fill="#34d399" />
              <Bar dataKey="rejected" name="Rejected" stackId="p" fill="#f87171" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-zinc-400">
          Cumulative OEE / availability trend (%)
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis
                dataKey="timeSec"
                tick={AXIS_STYLE}
                label={{ value: 'simulated time (s)', position: 'insideBottom', offset: -2, style: AXIS_STYLE }}
              />
              <YAxis domain={[0, 100]} tick={AXIS_STYLE} label={{ value: '%', angle: -90, position: 'insideLeft', style: AXIS_STYLE }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', fontSize: 12 }}
                labelStyle={{ color: '#e4e4e7' }}
                formatter={(value, name) => [`${value}${String(name).includes('Downtime') ? 's' : '%'}`, name]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="oeePct" name="OEE" stroke="#38bdf8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="availabilityPct" name="Availability" stroke="#fbbf24" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs text-zinc-400">Sampled cumulatively at bucket boundaries from recorded events.</p>
      </div>
    </section>
  );
}
