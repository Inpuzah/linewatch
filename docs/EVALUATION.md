# LineWatch — Evaluation

Methods, success criteria, and **actual executed results** for the TECH 4800 applied project. All results below were produced by running the commands shown on the working repository; nothing is fabricated. Raw outputs live in [evidence/](./evidence/).

Environment for the recorded runs: Windows, Node.js v24.11.1, npm 11.6.2, Next.js 16.5.0, Vitest 5.1.2 (December 7, 2026).

## How to reproduce

```sh
npm install
npm test       # runs all criteria checks and regenerates docs/evidence/*
npm run build  # production build gate
```

`npm test` regenerates the evidence files on every run, so the saved evidence always reflects the code under test.

## Criterion 1 — KPI accuracy

**Method.** 10 independent fixtures with hand-calculated expected results (verified by hand before use) exercise the pure KPI module ([src/lib/kpi.ts](../src/lib/kpi.ts)). For each fixture the test asserts accepted count, total, rejected count, downtime, operating time, and every KPI (availability, performance, quality, OEE, reject rate). Displayed percentages must agree within 0.005 percentage points plus floating-point epsilon. Fixtures include zero-denominator cases (full downtime, no production) and a non-trivial rounding case.

**Success criterion.** 10/10 fixture datasets pass.

**Actual result: PASS — 10/10 datasets pass** (see `Tests 75 passed` in [evidence/test-output.txt](./evidence/test-output.txt)). Inputs, expected values, actual values, and per-case pass/fail status are saved in [evidence/kpi-fixture-results.json](./evidence/kpi-fixture-results.json). Additional checks passed: zero-denominator convention (ratios report 0), performance > 100% is flagged rather than capped, throughput formula, and the OEE cross-check (availability × performance × quality ≡ accepted × ideal cycle / planned time).

## Criterion 2 — Event logging

**Method.** A scripted fixture with known inspection outcomes (deterministic inspection function injected for tests; production uses seeded randomness): 2-second cycle, bin capacity 2, 4-second clearing, outcomes reject, accept, reject, accept, reject, reject, accept, duration 23 s. The expected sequence of **25 records** was derived independently by hand, and each record is asserted on type, elapsed timestamp, quantity, product ID, and full counter snapshot. Additional tests cover end-of-run partial downtime, clearing exactly at the end boundary, same-time event ordering, reset, reproducibility across playback modes, and all engine invariants (total = accepted + rejected; 0 ≤ bin ≤ capacity; rejected = bin + refeedQueued; 0 ≤ downtime ≤ elapsed; no production during downtime; nondecreasing timestamps; unique event IDs).

**Success criterion.** 100% agreement across at least 20 predetermined records.

**Actual result: PASS — 25/25 records agree (100%).** Per-record expected/actual/pass data is saved in [evidence/event-verification-results.json](./evidence/event-verification-results.json) and the raw fixture log in [evidence/event-fixture-log.csv](./evidence/event-fixture-log.csv). Final fixture counters: total 7, accepted 3, rejected 4, bin 0, refeed queued 4, downtime 8 s — all invariants hold.

## Criterion 3 — Scenario comparison and usability

**Method.** All three main presets (seed 42, 600 s) execute to completion on independent engine states during `npm test`; results are saved as CSV and JSON. Required controls and navigation were verified by scripted browser automation (Playwright through the development server) against the live UI, plus visual inspection of captured screenshots.

**Actual scenario results** (from [evidence/scenario-comparison.csv](./evidence/scenario-comparison.csv), regenerated on every test run):

| Metric | Baseline | High rejection | Improved handling |
|---|---:|---:|---:|
| Total processed | 270 | 211 | 275 |
| Accepted | 255 | 166 | 216 |
| Rejected | 15 | 45 | 59 |
| Refeed queued | 15 | 40 | 50 |
| Downtime (s) | 60 | 178 | 50 |
| Measured reject rate | 5.56% | 21.33% | 21.45% |
| Availability | 90.00% | 70.33% | 91.67% |
| Performance | 100.00% | 100.00% | 100.00% |
| Quality | 94.44% | 78.67% | 78.55% |
| OEE | 85.00% | 55.33% | 72.00% |
| Throughput (u/h) | 1530 | 996 | 1296 |

Note the measured reject rates (5.56%, 21.33%, 21.45%) are reported from actual counters, not the configured probabilities (5%, 20%, 20%).

**Optional single-factor sensitivity runs** (from [evidence/scenario-sensitivity.csv](./evidence/scenario-sensitivity.csv)) decompose the confounded improved-handling change by varying exactly one parameter at a time relative to high rejection:

| Metric | High rejection | Capacity only (5→10) | Clearing only (20→10 s) | Improved handling (both) |
|---|---:|---:|---:|---:|
| Downtime (s) | 178 | 100 | 106 | 50 |
| Availability | 70.33% | 83.33% | 82.33% | 91.67% |
| OEE | 55.33% | 65.00% | 64.00% | 72.00% |

Each factor alone recovers roughly half the availability loss; combined they recover most of it. These remain single-seed (42) illustrative runs.

**Usability checklist** (✅ = actually executed via browser automation on 2026-12-07; screenshots in [evidence/](./evidence/)):

| Check | Status |
|---|---|
| `SIMULATED DATA — NOT CONNECTED TO EQUIPMENT` banner visible | ✅ executed |
| Preset selection populates configuration fields | ✅ executed |
| Start begins playback; simulated clock advances against planned duration | ✅ executed |
| Pause freezes simulated time (verified unchanged after 1.5 s wall time) | ✅ executed |
| Step advances exactly one scheduled transition | ✅ executed |
| Resume / Finish instantly / Reset controls function | ✅ executed |
| Playback speed selection (1×–60×) | ✅ executed |
| Configuration locked during a run; requires reset for a new run | ✅ executed |
| KPI cards reconcile with engine counters (stress run: 14/0/14, downtime 32 s, availability 46.67%) | ✅ executed |
| Conveyor schematic reflects line state, bin level, clearing indication | ✅ executed |
| Virtual PLC indicators derive from emitted events, labeled as simulated | ✅ executed |
| Production and OEE/availability charts render from actual event records | ✅ executed (screenshot) |
| Event table shows timestamps, IDs, types, quantities, product IDs, messages, counter snapshots | ✅ executed |
| Event type filters and reset-filters control | ✅ executed |
| Scenario comparison runs independently of the live simulation (live run unaffected) | ✅ executed |
| Empty states for no-run dashboard, charts, and event log | ✅ executed |
| CSV/JSON export buttons produce correct content | ✅ executed — export clicks captured in-browser (generated download blobs inspected): event CSV had the correct header and 557 rows for a baseline run; scenario CSV had the correct header. The embedded automation browser suppresses the final file-save step, so saving to disk should be spot-checked once in a regular desktop browser |
| Keyboard-only operation of controls | ✅ executed — event-type filter toggled and restored via focus + Enter (aria-pressed verified), Reset operated via keyboard, Tab traversal reaches controls in logical order; all controls are native buttons/inputs/selects with visible focus styles |
| Responsive layout on small screens | ✅ executed — 375 px viewport renders without horizontal overflow (screenshot-mobile-375px.png) |
| Readable contrast | ✅ executed — programmatic WCAG scan over all 960 rendered text elements (foreground vs alpha-composited effective background): worst ratio 6.13:1, zero elements below the 4.5:1 AA threshold. Low-contrast zinc-500/600 secondary text found by the first scan was lightened to zinc-400 before the passing scan |
| Scenario sensitivity toggle shows capacity-only / clearing-only columns | ✅ executed — comparison table showed Baseline, High rejection, Improved handling, Capacity only, Clearing only |

## Failures observed

None in the final recorded runs: 6 test files, 75 tests, all passing; lint, type check (`tsc --noEmit`), and production build all succeed.

## Limitations

- **Refeed is tracked only.** Cleared rejects become "refeed queued" material; they are never re-processed and never counted as output or accepted units (disclosed in the UI).
- **Single seeded runs.** Scenario results use one seed (42); they are illustrative, not statistical validation. No confidence intervals are implied.
- **Confounded improvement scenario.** Improved handling changes bin capacity and clearing time simultaneously. The included single-factor sensitivity runs (capacity-only, clearing-only) decompose the combined effect, but only for a single seed.
- **Integer-second model.** Cycle and clearing times are whole seconds; partial cycles at the end of a run produce no units.
- **No hardware validation.** The model has not been compared against any real conveyor line; all parameters are assumptions.

## Recommendations

1. Spot-check one end-to-end file download in a regular desktop browser (export content was verified in-browser; only the final save-to-disk step could not be observed under automation).
2. Add a refeed-processing mode so queued material re-enters the line, removing the MVP limitation.
3. Add multi-seed batch runs with summary statistics to move from illustrative to statistical comparisons.
