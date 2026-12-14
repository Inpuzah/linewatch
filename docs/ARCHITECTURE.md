# LineWatch - Architecture

Technical overview of the codebase for contributors and graders. See the
[README](../README.md) for setup and [EVALUATION.md](./EVALUATION.md) for the
evaluation methodology.

## Design principles

1. **Pure simulation core.** Everything under `src/lib/` is plain TypeScript
   with no React, browser, or timer dependencies. This makes the domain logic
   unit-testable and guarantees the UI can never influence results.
2. **Determinism.** A run is fully determined by its `SimulationConfig`
   (including the seed). The PRNG state is a serializable integer carried
   inside the simulation state, so stepping one event at a time, ticking one
   second at a time, or running instantly all produce byte-identical event
   logs.
3. **Event sourcing.** The engine appends immutable `ProductionEvent` records
   with counter snapshots. Charts, the event table, and CSV exports are all
   derived from this single log, so every view reconciles by construction.
4. **Honest data.** All data is simulated and labeled as such; measured
   values (e.g. reject rate) are always computed from recorded counters,
   never echoed from configuration.

## Module map

```text
src/lib/simulation/types.ts    Domain contracts + validateConfig()
src/lib/simulation/random.ts   Seeded PRNG (mulberry32), pure functions
src/lib/simulation/engine.ts   State machine: createInitialState, stepNextEvent,
                               advanceTo, runToCompletion, reset
src/lib/simulation/scenarios.ts Presets (main + sensitivity) and compareScenarios()
src/lib/kpi.ts                 computeKpis(): OEE and friends, zero-denominator rules
src/lib/chartData.ts           Event log -> chart series (buckets, OEE trend)
src/lib/export.ts              CSV/JSON serialization + browser download helper

src/hooks/useSimulation.ts     Reducer + single interval timer mapping wall-clock
                               ticks to simulated seconds (pause/resume/step/speed)

src/components/dashboard/      Header, ConfigPanel, KpiCards, Charts,
                               EventTable, ScenarioComparison, Dashboard (root)
src/components/process/        ConveyorDiagram (SVG schematic),
                               PlcIndicators (virtual lamps from events)

src/app/                       Next.js App Router shell (single page)
src/tests/                     Vitest suites + evidence generator
```

## Simulation state machine

States: `RUNNING -> STOPPED -> RUNNING -> ... -> COMPLETE`.

Scheduled transitions (the engine always jumps to the next scheduled time):

| Trigger | Emitted records | Effect |
|---|---|---|
| Product completes a cycle | `ARRIVAL`, then `ACCEPTED` or `REJECTED` | total+1; accepted+1 or rejected+1 and bin+1 |
| Bin reaches capacity (same timestamp) | `BIN_FULL`, `DOWNTIME_START` | line STOPPED; production canceled; clearing scheduled |
| Clearing completes | `BIN_CLEARED`, `REFEED_QUEUED`, `DOWNTIME_END` | bin emptied into refeedQueued; line RUNNING; fresh cycle scheduled |
| Planned duration reached | `RUN_COMPLETE` | unfinished downtime folded in; line COMPLETE; no further transitions |

Invariants (asserted in tests after every transition):
`total = accepted + rejected`; `0 <= bin <= capacity`;
`rejected = bin + refeedQueued`; `0 <= downtime <= elapsed`;
no production during downtime; nondecreasing timestamps; unique event IDs.

**Refeed limitation (MVP):** cleared rejects are only *tracked* as queued
material; they never re-enter production and never count as output.

## Data flow

```text
ConfigPanel (draft strings) -> validateConfig -> useSimulation reducer
  -> engine (pure transitions) -> SimulationState
       -> Dashboard: computeKpis(state) -> KpiCards
       -> chartData(state.events)      -> Charts
       -> state.events                 -> EventTable -> eventsToCsv
       -> deriveIndicators(state)      -> ConveyorDiagram / PlcIndicators
ScenarioComparison -> compareScenarios(presets) on fresh states (isolated)
```

Playback: the hook's single `setInterval` dispatches one `TICK` per interval,
and each tick calls `advanceTo(timeSec + 1)`. Pausing stops the interval, so
simulated time cannot move while paused; `STEP` applies exactly one scheduled
engine transition. The interval is re-created when speed changes and cleared
on unmount, preventing duplicate timers.

## KPI conventions

- Live runs use elapsed simulated time as planned time; completed runs use the
  configured duration (identical at the moment of completion).
- Ratios with zero denominators report 0 (disclosed in the UI); `hasData`
  drives the no-data empty state.
- Performance above 100% is flagged as a warning, never capped.
- Percentages are rounded to two decimals for display only; internal math is
  unrounded. OEE is cross-checked against accepted x ideal cycle / planned time.

## Testing strategy

| Suite | Covers |
|---|---|
| `kpi.test.ts` | 10 hand-calculated fixtures (Criterion 1), conventions, warnings |
| `events.test.ts` | 25-record hand-authored sequence with injected inspection outcomes (Criterion 2) |
| `engine.test.ts` | Validation, PRNG, playback-mode determinism, invariants, boundary cases |
| `chartData.test.ts` | Bucketing, downtime accumulation, trend reconciliation |
| `export.test.ts` | CSV escaping, export layout, scenario runner independence |
| `evidence.test.ts` | Regenerates `docs/evidence/` artifacts from the code under test |

Tests inject a deterministic `InspectionFn` where scripted outcomes are
needed; production code always uses the seeded PRNG.
