# LineWatch — Demonstration Guide

> All behavior described here is **simulated**. LineWatch is not connected to any equipment; sensor and actuator indications are derived from simulation events.

## Model assumptions

The demonstration uses the following preset configurations. These are **model assumptions for a hypothetical food-manufacturing line, not real factory measurements**.

| Parameter | Baseline | High rejection | Improved handling | Stress demo |
|---|---:|---:|---:|---:|
| Duration (s) | 600 | 600 | 600 | 60 |
| Ideal cycle (s) | 2 | 2 | 2 | 2 |
| Actual cycle (s) | 2 | 2 | 2 | 2 |
| Reject probability | 0.05 | 0.20 | 0.20 | 1.00 |
| Bin capacity | 5 | 5 | 10 | 3 |
| Clearing time (s) | 20 | 20 | 10 | 8 |
| Seed | 42 | 42 | 42 | 42 |

## Setup

```sh
npm install
npm run dev
```

Open http://localhost:3000. You should see the amber **SIMULATED DATA — NOT CONNECTED TO EQUIPMENT** banner, the run configuration panel, and empty-state placeholders for the conveyor, KPIs, charts, and event log.

## Part 1 — Live stress demonstration (~2 minutes)

1. In **Preset**, choose **Stress demo** (60 s, 2 s cycle, 100% rejects, capacity 3, 8 s clearing).
2. Choose playback speed **2×** or **5×**, then press **Start**.
3. Expected visible behavior:
   - Products arrive every 2 simulated seconds; every unit fails inspection (Inspection shows **FAIL**, reject gate shows **DIVERT**).
   - The reject bin fills to **3/3**; the line banner switches to **LINE STOPPED**, the belt indicator turns red, and the schematic shows **CLEARING (simulated)…**.
   - After 8 simulated seconds the bin empties, a `REFEED_QUEUED` event is logged, and the conveyor resumes.
   - This cycle repeats until *t* = 1:00; the run ends with **RUN COMPLETE**.
4. Try **Pause** — simulated time freezes (no KPI/time changes while paused). **Step** advances exactly one scheduled transition. **Resume** continues playback. **Reset** returns to *t* = 0 with an empty log.
5. Final expected numbers for this preset (seed 42): total 14, accepted 0, rejected 14 (bin 2, refeed queued 12), downtime 32 s, availability 46.67%, performance 100%, quality 0%, OEE 0%.

## Part 2 — Scenario comparison (~2 minutes)

1. Scroll to **Scenario comparison** and press **Run all scenarios**. The three main presets run instantly on independent engine states (the live run above is not affected).
2. Expected results (seed 42 — deterministic, reproduced on every machine):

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

3. Talking points:
   - High rejection vs baseline: quality and availability both fall (more bin-full stoppages), dropping OEE from 85% to 55.33%.
   - Improved handling restores most availability (91.67%) without changing the reject probability — OEE recovers to 72%.
   - **Caveat:** improved handling changes *two* factors at once (capacity 5→10, clearing 20→10 s), so their individual contributions cannot be isolated from this comparison. A single seeded run is illustrative, not statistical validation.
4. Optionally check **Include single-factor sensitivity runs** and re-run: two extra columns (Capacity only, Clearing only) decompose the combined improvement — capacity-only OEE 65.00%, clearing-only 64.00%, versus 55.33% (high rejection) and 72.00% (both changes).
5. Use the **CSV**/**JSON** buttons to export the comparison, and **Export all as CSV** in the event table to export the live run's full log.

## Part 3 — Event log and KPI reconciliation (~1 minute)

1. In **Event history**, filter by `BIN_FULL` or `REFEED_QUEUED` to show the stoppage/clearing story; press **Reset filters** to restore all types.
2. Each record shows the elapsed timestamp, event ID, type, quantity, product ID (where applicable), message, and a counter snapshot (T/A/R/B/Q) — these reconcile exactly with the KPI cards.
3. Note the refeed disclosure in the footer and schematic: refeed-queued material is tracked only, never re-processed or counted as output (MVP limitation).
