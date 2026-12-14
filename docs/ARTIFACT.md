# LineWatch - Final Applied Artifact and Evaluation

*TECH 4800 Assignment 1 submission - Shane Long, Bowling Green State University*

**Completed artifact:**

- Live deployment: <https://linewatch-phi.vercel.app/>
- Source repository: <https://github.com/Inpuzah/linewatch>
- Supporting evaluation evidence: [EVALUATION.md](./EVALUATION.md) and [evidence/](./evidence/)

## What I created

LineWatch is a web-based prototype: a manufacturing reject-tracking and process-performance dashboard built with Next.js, React, TypeScript, Tailwind CSS, Recharts, and Vitest. It models a **hypothetical** food-manufacturing conveyor line - product feed -> entry sensor -> inspection -> reject gate -> accepted output - using an explicitly simulated, deterministic engine. Failed units accumulate in a reject bin; at capacity the conveyor stops, and after a configured clearing delay the bin is emptied, the material is recorded as refeed-queued, and the line resumes.

The artifact consists of:

- a pure, event-driven simulation engine with a seeded PRNG (identical configuration and seed reproduce identical runs at any playback speed);
- a KPI engine computing availability, performance, quality, OEE, reject rate, and throughput from recorded counters;
- an interactive dashboard with playback controls, KPI cards, an SVG process schematic with virtual PLC indicators, time-bucketed production and OEE trend charts, a filterable event log with CSV export, and a scenario comparison panel (including optional single-factor sensitivity runs);
- an automated test suite (75 tests) and regenerated evaluation evidence.

## How it addresses the problem I identified

Food-manufacturing lines lose output to quality rejects and to the downtime created by handling them. Line operators and engineering students need a safe, inexpensive way to *see* how reject probability, reject-handling capacity, and clearing procedures interact to drive Overall Equipment Effectiveness - without access to production equipment. LineWatch provides that visibility through a reproducible simulation: it demonstrates how a higher reject rate degrades not only quality but also availability (through bin-full stoppages), and how handling improvements recover OEE without changing the underlying defect rate.

## How I evaluated my work and whether it met my success criteria

Three pre-registered criteria from the course proposal were evaluated automatically; **all three were met** (methods, raw data, and reproduction steps in [EVALUATION.md](./EVALUATION.md)):

1. **KPI accuracy** (target: 10/10 fixture datasets) - **met**: 10/10 hand-calculated fixture datasets pass within 0.005 percentage points, asserting counts, downtime, operating time, and every KPI.
2. **Event logging** (target: 100% agreement across at least 20 predetermined records) - **met**: 25/25 hand-authored event records match exactly (type, timestamp, quantity, product ID, counter snapshots) for a scripted inspection-outcome fixture.
3. **Scenario comparison and usability** (target: all three presets executed with saved results, controls verified) - **met**: all presets executed and exported (baseline OEE 85.00%, high rejection 55.33%, improved handling 72.00%); single-factor runs decompose the improvement (capacity-only 65.00%, clearing-only 64.00%). Usability checks were executed by scripted browser automation, including keyboard operation, a 375 px responsive layout check, and a WCAG AA contrast scan (960 text elements, worst ratio 6.13:1, zero failures).

Overall quality gates: 75/75 automated tests passing, plus clean TypeScript type check, ESLint, and production build. Evidence files (fixture results, event verification, scenario CSV/JSON, test output, screenshots) are regenerated from the code under test on every `npm test` run.

## Limitations and improvements I would recommend

Limitations:

- All parameters are model assumptions; nothing was validated against real equipment.
- Refeed material is tracked as queued only - never re-processed or counted as output (disclosed in the UI).
- Results use single seeded runs: illustrative, not statistical validation.
- The model uses integer simulated seconds; partial end-of-run cycles produce no units.

Recommended improvements:

1. Add a refeed-processing mode so cleared material re-enters the line, removing the tracking-only limitation.
2. Add multi-seed batch execution with summary statistics (means, ranges) to support statistical rather than illustrative comparisons.
3. Validate model parameters against observed data from an actual line before using results for decision support.
