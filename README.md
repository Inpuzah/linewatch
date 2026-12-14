# LineWatch

**Simulated manufacturing reject-tracking and process-performance dashboard.**
Developed by Shane L. as a TECH 4800 applied project at Bowling Green State University.

**Live demo:** <https://linewatch-phi.vercel.app/>

LineWatch models a hypothetical food-manufacturing conveyor line: product feed -> entry sensor -> inspection -> reject gate -> accepted output. Units that fail inspection accumulate in a reject bin; when the bin reaches capacity the conveyor stops, and after a configured clearing delay the bin is emptied, the cleared material is recorded as *refeed queued*, and the line resumes.

> **SIMULATED DATA - NOT CONNECTED TO EQUIPMENT.**
> Every number in this application is produced by a deterministic, seeded simulation. Nothing here has been validated on actual equipment.

![LineWatch dashboard](docs/evidence/screenshot-dashboard-full.png)

## Final Applied Artifact and Evaluation (TECH 4800 Assignment 1)

This repository, together with the live deployment at <https://linewatch-phi.vercel.app/>, is the completed applied artifact. The full submission explanation is in [docs/ARTIFACT.md](docs/ARTIFACT.md); supporting evaluation evidence is in [docs/EVALUATION.md](docs/EVALUATION.md) and [docs/evidence/](docs/evidence/). In brief:

- **What was created.** A web-based prototype: an interactive reject-tracking and OEE dashboard driven by a deterministic simulation of a hypothetical food-manufacturing conveyor line, with playback controls, a live process schematic, charts, a filterable event log with CSV export, and scenario comparison.
- **How it addresses the problem.** Quality rejects cause two compounding losses - the rejected product itself and the downtime created when reject handling saturates. LineWatch makes those dynamics visible and quantifiable without access to production equipment: it shows how a higher reject rate degrades quality *and* availability through bin-full stoppages, and how handling improvements recover OEE without changing the defect rate.
- **How it was evaluated and whether success criteria were met.** Three pre-registered criteria, all met: (1) KPI accuracy - 10/10 hand-calculated fixture datasets pass within 0.005 percentage points; (2) event logging - 25/25 hand-authored records match exactly; (3) scenario comparison and usability - all presets executed and exported (baseline OEE 85.00%, high rejection 55.33%, improved handling 72.00%), with scripted browser checks for controls, keyboard access, responsive layout, and WCAG AA contrast (zero failures across 960 text elements). The full suite is 75/75 passing tests plus clean type check, lint, and production build.
- **Limitations and recommended improvements.** All data is simulated with assumed parameters (no hardware validation); refeed material is tracked but never re-processed; results are single-seed illustrations, not statistics. Recommended next steps: a refeed-processing mode, multi-seed batch runs with summary statistics, and validation of parameters against an actual line before decision use.

## Features

- **Deterministic simulation engine** - pure TypeScript with no React, browser, or timer dependencies. The same configuration and seed produce identical results at any playback speed, whether stepped event by event or run instantly.
- **Live industrial-style dashboard** - KPI cards (total / accepted / rejected, measured reject rate, downtime, throughput, OEE with its availability x performance x quality components), an SVG conveyor schematic, and virtual PLC indicator lamps derived from emitted simulation events.
- **Full playback control** - presets, input validation, start, pause, resume, single-step, reset, run instantly, and playback speeds from 1x to 60x.
- **Charts from real event data** - a time-bucketed accepted/rejected production chart and a cumulative OEE / availability trend, both derived directly from the recorded event log.
- **Event history** - every event with its timestamp, ID, type, quantity, product ID, message, and counter snapshot; filterable by type and exportable as properly escaped CSV.
- **Scenario comparison** - three preset scenarios executed on independent engine states (the live run is never affected), with CSV/JSON export and optional single-factor sensitivity runs that isolate the effect of bin capacity and clearing time.
- **Automated evaluation** - 75 Vitest tests, including 10 hand-calculated KPI fixtures and a 25-record hand-authored event-log fixture, regenerating evaluation evidence on every run.

## Quick start

Try the hosted build at <https://linewatch-phi.vercel.app/> (no install needed), or run locally with Node.js 20 or newer and npm.

```sh
git clone https://github.com/Inpuzah/linewatch
cd linewatch
npm install
npm run dev        # open http://localhost:3000
```

All available scripts:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server at http://localhost:3000 |
| `npm test` | Run the full Vitest suite (also regenerates `docs/evidence/`) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

## Using the dashboard

1. **Pick a preset** (or enter custom values) in the Run configuration panel. Inputs are validated with specific error messages; configuration is locked while a run exists and unlocks on Reset.
2. **Start** plays the run at the selected speed; **Pause** freezes simulated time; **Step** advances exactly one scheduled transition; **Run instantly** completes the run immediately.
3. Watch the conveyor schematic: the entry sensor, inspection verdict, reject gate, bin fill level, and conveyor state all update from emitted events. When the bin fills, the line stops and a simulated manual clearing countdown runs before production resumes.
4. The **event history** table at the bottom reconciles exactly with the KPI cards; filter it by event type or export all records as CSV.
5. **Scenario comparison** runs the three study presets instantly and side by side; enable the sensitivity checkbox to add capacity-only and clearing-only variants.

### Built-in presets

| Parameter | Baseline | High rejection | Improved handling | Stress demo |
|---|---:|---:|---:|---:|
| Duration (s) | 600 | 600 | 600 | 60 |
| Ideal / actual cycle (s) | 2 / 2 | 2 / 2 | 2 / 2 | 2 / 2 |
| Reject probability | 0.05 | 0.20 | 0.20 | 1.00 |
| Bin capacity | 5 | 5 | 10 | 3 |
| Clearing time (s) | 20 | 20 | 10 | 8 |
| Seed | 42 | 42 | 42 | 42 |

Preset values are model assumptions for a hypothetical line, not real factory measurements. With seed 42, the three study scenarios produce OEE of 85.00% (baseline), 55.33% (high rejection), and 72.00% (improved handling).

## KPI definitions

All durations share units (seconds) and ratios are computed without intermediate rounding; percentages are rounded to two decimals for display only.

| KPI | Formula |
|---|---|
| Operating time | planned time - downtime |
| Availability | operating time / planned time |
| Performance | ideal cycle time x total processed / operating time |
| Quality | accepted / total processed |
| OEE | availability x performance x quality |
| Reject rate | rejected / total processed (measured from counters, not configuration) |
| Throughput | accepted / planned time x 3600 (units per hour) |

Conventions: ratios with zero denominators display as 0% (with a clear no-data state); performance above 100% is flagged as inconsistent input rather than capped; live runs use elapsed simulated time as planned time while completed runs use the configured duration.

## Architecture

```text
src/
  app/                    # Next.js App Router shell (single page)
  components/
    dashboard/            # Header, config panel, KPI cards, charts, event table, scenario comparison
    process/              # SVG conveyor schematic and virtual PLC indicators
  lib/
    simulation/
      types.ts            # Domain contracts + configuration validation
      engine.ts           # Pure deterministic state machine (event-driven transitions)
      random.ts           # Seeded PRNG (mulberry32) with serializable state
      scenarios.ts        # Presets, sensitivity presets, comparison runner
    kpi.ts                # Pure KPI calculations and conventions
    chartData.ts          # Event log -> chart series helpers
    export.ts             # CSV/JSON serialization and browser download
  hooks/
    useSimulation.ts      # Client playback: reducer + single interval timer
  tests/                  # KPI fixtures, event-log fixture, invariants, chart and export tests
docs/
  ARCHITECTURE.md         # Design principles, state machine, data flow
  DEMO.md                 # Demonstration walkthrough with expected numbers
  EVALUATION.md           # Methods, success criteria, recorded results
  ARTIFACT.md             # Applied-artifact summary
  REPORT-INPUTS.md        # Draft inputs for the written report
  evidence/               # Regenerated fixture results, scenario CSV/JSON, test output, screenshots
```

Key design rules: the simulation core never imports React or touches timers; the engine appends immutable events with counter snapshots and every view (cards, charts, table, exports) derives from that single log; the UI maps wall-clock ticks onto simulated seconds through one reducer-driven interval that is cleaned up on pause, completion, and unmount. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full technical overview.

## Engine invariants

Verified by tests after every transition:

- total = accepted + rejected
- 0 <= bin occupancy <= bin capacity
- rejected = bin + refeed queued
- 0 <= downtime <= elapsed time, and no production occurs during downtime
- timestamps are nondecreasing and event IDs are unique
- partial cycles at the end of a run produce no units

## Evaluation results

Recorded on the working repository (see [docs/EVALUATION.md](docs/EVALUATION.md) and [docs/evidence/](docs/evidence/) for raw data):

| Criterion | Result |
|---|---|
| KPI accuracy (10 hand-calculated fixtures) | 10/10 pass within 0.005 percentage points |
| Event logging (25 hand-authored records) | 25/25 match on type, time, quantity, product ID, counters |
| Scenario comparison | All presets executed and exported; sensitivity runs decompose the handling improvement |
| Test suite / type check / lint / build | 75/75 tests, all gates clean |
| Accessibility | Keyboard-operable controls; WCAG AA contrast scan of 960 text elements with zero failures; responsive at 375 px |

## Known limitations

- **Refeed is tracked only (MVP).** Cleared rejects become refeed-queued material; they are never re-processed and never counted as output or accepted units. This is disclosed in the UI.
- **Single seeded runs.** Scenario results are illustrative, not statistical validation; no confidence intervals are implied.
- **Integer-second model.** Cycle and clearing times are whole seconds.
- **No hardware validation.** All parameters are assumptions about a hypothetical line.

## Documentation

- [docs/DEMO.md](docs/DEMO.md) - demonstration script with expected visible behaviors and numbers
- [docs/EVALUATION.md](docs/EVALUATION.md) - evaluation methods, success criteria, and recorded results
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - design principles, state machine, data flow, testing strategy
- [docs/ARTIFACT.md](docs/ARTIFACT.md) - applied-artifact explanation
- [docs/REPORT-INPUTS.md](docs/REPORT-INPUTS.md) - draft inputs for the final written report
