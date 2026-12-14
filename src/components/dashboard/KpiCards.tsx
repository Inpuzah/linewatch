'use client';

/**
 * KPI card grid: production counters, reject rate, downtime, throughput,
 * OEE, and the three OEE components (availability, performance, quality).
 *
 * This component is purely presentational - all values are computed by the
 * KPI engine (src/lib/kpi.ts) and passed in. KPI warnings (e.g. performance
 * above 100%) render as an alert instead of being silently hidden.
 */

import { AlertTriangle, CheckCircle2, Gauge, Package, Timer, TrendingUp, XCircle } from 'lucide-react';
import { KpiResult, formatPercent } from '@/lib/kpi';
import { Counters } from '@/lib/simulation/types';

/** Single stat card: uppercase label, large monospace value, optional subtext. */
function Card({
  label,
  value,
  sub,
  icon,
  accent = 'text-zinc-100',
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-400">
        {icon}
        {label}
      </div>
      <div className={`mt-1 font-mono text-2xl font-bold ${accent}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-zinc-400">{sub}</div>}
    </div>
  );
}

/**
 * Renders the KPI grid, or a clear no-data state before the first events.
 *
 * @param counters    Live counter snapshot from the simulation state.
 * @param kpis        Computed KPI result for the current elapsed/planned time.
 * @param downtimeSec Downtime including any in-progress stoppage, for display.
 */
export function KpiCards({
  counters,
  kpis,
  downtimeSec,
}: {
  counters: Counters | null;
  kpis: KpiResult | null;
  downtimeSec: number;
}) {
  if (!counters || !kpis || !kpis.hasData) {
    return (
      <section aria-label="Key performance indicators" className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-400">
        No run data yet - configure a run and press Start (or Run instantly) to see KPIs.
      </section>
    );
  }

  return (
    <section aria-label="Key performance indicators" className="space-y-3">
      {kpis.warnings.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded border border-amber-700 bg-amber-950/50 p-2 text-xs text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <ul className="space-y-1">
            {kpis.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Card label="Total processed" value={String(counters.total)} icon={<Package className="h-3.5 w-3.5" aria-hidden />} />
        <Card
          label="Accepted"
          value={String(counters.accepted)}
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          accent="text-emerald-400"
        />
        <Card
          label="Rejected"
          value={String(counters.rejected)}
          sub={`bin ${counters.bin} · refeed queued ${counters.refeedQueued}`}
          icon={<XCircle className="h-3.5 w-3.5" aria-hidden />}
          accent="text-red-400"
        />
        <Card label="Reject rate" value={formatPercent(kpis.rejectRate)} sub="measured from counters" accent="text-red-300" />
        <Card
          label="Downtime"
          value={`${downtimeSec}s`}
          sub={`operating ${kpis.operatingTimeSec}s`}
          icon={<Timer className="h-3.5 w-3.5" aria-hidden />}
          accent="text-amber-300"
        />
        <Card
          label="Throughput"
          value={kpis.throughputPerHour.toFixed(0)}
          sub="accepted units / hour"
          icon={<TrendingUp className="h-3.5 w-3.5" aria-hidden />}
        />
        <Card
          label="OEE"
          value={formatPercent(kpis.oee)}
          sub="availability × performance × quality"
          icon={<Gauge className="h-3.5 w-3.5" aria-hidden />}
          accent="text-sky-300"
        />
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">OEE components</div>
          <dl className="mt-1 space-y-1 font-mono text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Availability</dt>
              <dd className="text-zinc-100">{formatPercent(kpis.availability)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Performance</dt>
              <dd className="text-zinc-100">{formatPercent(kpis.performance)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Quality</dt>
              <dd className="text-zinc-100">{formatPercent(kpis.quality)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <p className="text-xs text-zinc-400">
        Convention: ratios with zero denominators display as 0%. Percentages are rounded to two decimals for display only.
      </p>
    </section>
  );
}
