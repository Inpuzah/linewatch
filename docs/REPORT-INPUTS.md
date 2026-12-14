# LineWatch — Inputs for the Final Written Report

Draft content blocks for the TECH 4800 written report, grounded in the implemented artifact and the recorded evaluation evidence ([EVALUATION.md](./EVALUATION.md), [evidence/](./evidence/)).

> **Citations note:** the Research section must use the student's original research citations from the course proposal. No references are invented here; insert the existing citation list where marked.

## Executive Summary (draft)

LineWatch is a web-based dashboard that simulates reject tracking and process performance on a hypothetical food-manufacturing conveyor line. A deterministic, seeded simulation engine models production, inspection, reject-bin accumulation, bin-full stoppages, and manual clearing; a KPI engine reports availability, performance, quality, OEE, reject rate, and throughput from recorded counters. Automated evaluation met all pre-registered criteria: 10/10 hand-calculated KPI fixtures passed, 25/25 hand-authored event-log records matched exactly, and all preset scenarios executed with exported results. Under the model's assumptions, raising reject probability from 5% to 20% cut OEE from 85.00% to 55.33% — driven by quality *and* availability losses — while improved reject handling (larger bin, faster clearing) recovered OEE to 72.00% without changing the defect rate. All data are simulated; no equipment was involved.

## Problem and Background (draft)

Quality rejects on food-manufacturing lines create two compounding losses: the rejected product itself (quality loss) and the downtime incurred when reject-handling equipment saturates (availability loss). These interactions are difficult to observe safely on production equipment and difficult to reason about from static spreadsheets. The project goal was a functional, demonstrable software artifact that makes these dynamics visible and quantifiable for a hypothetical line, using industry-standard OEE decomposition (availability × performance × quality).

## Research

*(Insert the student's original research citations and literature discussion from the course proposal here — preserved, not generated.)*

## Methods (actual)

- **Artifact.** Next.js/React/TypeScript dashboard; pure event-driven simulation engine with a seeded PRNG (mulberry32) kept independent of React and timers; KPI calculations performed without intermediate rounding; percentages rounded to two decimals for display only; zero-denominator ratios reported as 0 by disclosed convention.
- **Criterion 1 — KPI accuracy.** 10 independent fixtures with hand-calculated expected values covering perfect runs, rejects-only, downtime-only, slow cycle, combined losses, boundary cases (all rejects, full downtime, no production), a small sample, and a rounding case. Tolerance: 0.005 percentage points plus floating-point epsilon.
- **Criterion 2 — Event logging.** Scripted fixture with a deterministic injected inspection function (2 s cycle, bin capacity 2, 4 s clearing, outcomes R-A-R-A-R-R-A, 23 s duration); 25 expected records derived by hand and asserted on type, timestamp, quantity, product ID, and counter snapshots; additional tests for end-of-run partial downtime, boundary clearing, same-time ordering, reset, reproducibility, and engine invariants.
- **Criterion 3 — Scenario comparison and usability.** Baseline / high-rejection / improved-handling presets (seed 42, 600 s) executed on independent engine states with CSV/JSON export; optional single-factor sensitivity runs (capacity-only, clearing-only); usability verified by scripted browser automation (controls, keyboard operation, 375 px responsive check, WCAG contrast scan).

## Results (actual, recorded 2026-12-07)

- Test suite: 6 files, 75 tests, all passing; type check, lint, and production build clean.
- Criterion 1: **10/10** fixture datasets passed ([evidence/kpi-fixture-results.json](./evidence/kpi-fixture-results.json)).
- Criterion 2: **25/25** records matched (100%); fixture totals 7 processed / 3 accepted / 4 rejected, downtime 8 s ([evidence/event-verification-results.json](./evidence/event-verification-results.json)).
- Criterion 3 scenario results ([evidence/scenario-comparison.csv](./evidence/scenario-comparison.csv)):

| Metric | Baseline | High rejection | Improved handling |
|---|---:|---:|---:|
| Total processed | 270 | 211 | 275 |
| Accepted | 255 | 166 | 216 |
| Rejected | 15 | 45 | 59 |
| Downtime (s) | 60 | 178 | 50 |
| Measured reject rate | 5.56% | 21.33% | 21.45% |
| Availability | 90.00% | 70.33% | 91.67% |
| Quality | 94.44% | 78.67% | 78.55% |
| OEE | 85.00% | 55.33% | 72.00% |
| Throughput (u/h) | 1530 | 996 | 1296 |

- Single-factor sensitivity ([evidence/scenario-sensitivity.csv](./evidence/scenario-sensitivity.csv)): relative to high rejection (OEE 55.33%), doubling bin capacity alone yields 65.00%; halving clearing time alone yields 64.00%; both together yield 72.00%.
- Accessibility scan: 960 rendered text elements, worst contrast ratio 6.13:1, zero WCAG AA failures.

## Recommendations (draft)

1. Extend the model to re-process refeed-queued material, removing the MVP tracking-only limitation.
2. Add multi-seed batch execution with summary statistics (means, ranges) to support statistical rather than illustrative comparisons.
3. Validate model parameters against observed data from an actual line before using results for decision support.
4. Complete the one remaining manual usability check (end-to-end file download in a regular desktop browser).

## Limitations (draft)

- Simulated model only; parameters are assumptions, not factory measurements, and no hardware validation occurred.
- Single seeded runs per scenario; no confidence intervals.
- The improved-handling preset changes two factors at once; the included sensitivity runs decompose this for one seed only.
- Integer-second event model; partial end-of-run cycles produce no units; refeed material is never re-processed or counted as output.
