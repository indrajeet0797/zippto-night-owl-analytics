# Zippto Night Owl — Analytics Report & CFO Memo

**India AI Open · Round 2 · Data Analyst (Build)**  
**Window:** August 3 – November 22, 2026 (16 weeks; Night delivery launched **September 28, 2026, 00:00 IST**)  
**Live Dashboard:** https://untitled-977002992459.asia-southeast1.run.app  
**SQL Queries:** [`analysis/queries.sql`](./analysis/queries.sql)  
**Data Pipeline:** [`scripts/generate_data.py`](./scripts/generate_data.py)

---

## Executive Summary & One-Page CFO Decision Memo

**To:** CFO & Growth Leadership  
**From:** Data Analytics  
**Recommendation:** **Conditional Keep — Redesign, Do Not Shut Down**

### Decision
End blanket **free night delivery** immediately, pause midnight-to-4 AM shifts across the low-density stores in **Gurugram and Hyderabad**, and continue operating **Bengaluru and Mumbai** with the standard **₹25 delivery fee** (or free delivery only above a ₹600 basket threshold). Variable margins at night are healthy; the loss is driven by fixed dark-store rent spread over low order density plus an unprofitable fee waiver.

### Three Pieces of Evidence
1. **Night losses are a fixed-cost density problem, not broken variable economics.**  
   Across **29,343** post-launch night orders (**16.89%** of volume), pre-store variable contribution margin is **+₹48.71/order**. Charging ₹2,300/store-night across all 16 night-enabled stores × 56 nights (**₹20,60,800** total, **0** zero-order store-nights) adds **₹70.23/order**, pulling final CM to **−₹21.52/order** (vs Day **+₹97.17/order**). **Gurugram** (**−₹50.65/order**, 23.39 ord/night) and **Hyderabad** (**−₹52.14/order**, 22.59 ord/night) drive **83.8%** of total night losses (**−₹5.29 L** of **−₹6.32 L**) from only **35.1%** of volume. **Bengaluru** averages **44.96 ord/night** (**−₹1.77/order**), and store `SBEN01` is already profitable (**+₹0.25/order**).
2. **Free night delivery is a novelty trap that destroys −₹12.48 per assigned user.**  
   Randomization passes cleanly (SRM `p = 0.3389`, balanced across cities and pre-launch orders). While the pooled 8-week ITT lift looks positive (**+14.86%**, `p < 0.0001`), weekly lift decayed steadily from **+36.57% (W9)** to **+7.47% (W15)** and **−0.03% (W16)**. Conversion did not significantly improve (**21.53%** vs **21.18%**, `p = 0.377`) and AOV did not move (**₹475.54** vs **₹474.54**, `p = 0.707`). Waiving the ₹25 delivery fee cut variable CM from **₹61.99** to **₹37.26** (**−₹24.73/order**).
3. **No randomized evidence of daytime habit spillover.**  
   In the A/B test, daytime orders per user shifted by **+0.039** (`p = 0.125`, not significant). Within-window retention is strong (**85.72%** repeat rate), proving genuine late-night utility, but there is no measurable daytime halo to subsidize negative night margins.

### Key Risks & 30-Day Action Plan
- **Risks:** Temporary volume dip after restoring ₹25 fee (mitigated because break-even drops from **47.2** blended to **37.1 orders/store-night** at Control's ₹61.99 variable CM); short 8-week horizon may miss seasonal/exam surges; higher night refund rate (**2.72%** vs **1.81%** day) despite superior SLA (**80.31%** vs **66.58%**).
- **Day 1:** Sunset blanket free night delivery; test a ₹600+ basket threshold in Bengaluru & Mumbai.
- **Week 2:** Pause 00:00–04:00 shifts in 6 lowest-density stores in Gurugram & Hyderabad (**₹4.14 L/month** fixed rent saved, or **₹5.52 L/month** if all 8 pause).
- **Week 4:** Audit night refund root causes and track Bengaluru & Mumbai density against the **37.1 orders/store-night** break-even target.

---

## M1. Data Quality Audit

| Stage | Rows | Delta | Notes |
|---|---:|---:|---|
| Raw CSV rows (`orders.csv`) | 340,249 | — | 16 weeks (Aug 3 – Nov 22, 2026) |
| After deduplication by `order_id` | 336,547 | −3,702 | 1,133 exact dupes + 2,569 cross-format (UTC/IST or city spelling); 0 financial conflicts |
| After removing QA test orders | 335,647 | −900 | `is_test = True` / `C_TEST_QA` (₹1 dummy GMV) |
| After separating refund rows | 325,642 | −10,005 | Negative `-R` rows stripped and left-joined back (100% matched; 9,939 partial) |
| **Cleaned delivered orders** | **316,981** | **−8,661** | Excluded non-test `CANCELLED` rows |

Key planted issues fixed:
- **Mixed UTC & IST timestamps:** **102,224** raw `legacy_pos` rows carry UTC timestamps ending in `Z`. Converting `+05:30` prevents **12,071** post-launch orders (**15,484** overall) from flipping between Day and Night windows and **8,769** from crossing midnight dates.
- **City spelling variants:** Normalized 13 raw strings (`BLR`, `Bangalore`, `bengaluru `, `Bombay`, `mumbai`, `Gurgaon`, `gurugram`, `Hyd`, `hyderabad `) into 4 canonical cities (**0** mismatches vs `stores.csv`).
- **Zero-order store-nights check:** Cross-joined all 16 night-enabled stores × 56 post-launch nights (**896** store-nights = ₹20,60,800). Verified **0** empty store-nights.

---

## M2. Unit Economics (Post-Launch: Sep 28 – Nov 22, 2026)

Formula (`cost_sheet.json`): `Net Revenue = 22% × (GMV − discount) + delivery fee`; subtract `rider_cost_by_hour` (`₹58` at 00–03h) + `₹7` packaging + fixed night store rent.

| Line Item (₹ / order) | Night (00–04h) | Day (04–24h) | Gap (N − D) |
|---|---:|---:|---:|
| Gross GMV (AOV) | ₹475.08 | ₹575.30 | −₹100.22 |
| Less: Promo Discount | −₹10.84 | −₹11.73 | +₹0.89 |
| Goods Margin (22%) | ₹102.13 | ₹123.99 | −₹21.85 |
| Plus: Delivery Fee | ₹11.58 | ₹15.00 | −₹3.42 |
| **Net Revenue** | **₹113.71** | **₹138.99** | **−₹25.27** |
| Less: Rider Cost | −₹58.00 | −₹34.81 | −₹23.19 |
| Less: Packaging | −₹7.00 | −₹7.00 | ₹0.00 |
| **Variable CM (Pre-Store)** | **+₹48.71** | **+₹97.17** | **−₹48.46** |
| Less: Night Store Rent | −₹70.23 | ₹0.00 | −₹70.23 |
| **Final Contribution Margin** | **−₹21.52** | **+₹97.17** | **−₹118.70** |

**Refund Sensitivity (Night CM/order):** Cost-sheet base **−₹21.52** · Excl. 22% refunded goods margin **−₹24.36**.

### Night Unit Economics by City

| City | Night Orders | Orders / Store-Night | Store Cost / Ord | CM / Order | Total Night CM |
|---|---:|---:|---:|---:|---:|
| Bengaluru | 10,070 | 44.96 | ₹51.16 | **−₹1.77** | −₹17,816 |
| Mumbai | 8,973 | 40.06 | ₹57.42 | **−₹9.41** | −₹84,422 |
| Gurugram | 5,239 | 23.39 | ₹98.34 | **−₹50.65** | −₹2,65,380 |
| Hyderabad | 5,061 | 22.59 | ₹101.80 | **−₹52.14** | −₹2,63,896 |

---

## M3. The 12 Business Questions & Verified Answers

All matching SQL queries are in [`analysis/queries.sql`](./analysis/queries.sql).

| # | Question | Verified Answer |
|---|---|---|
| 1 | Delivered orders after cleaning (16 weeks) | **316,981** |
| 2 | Net GMV by city since launch (ranked) | **#1 Bengaluru** ₹3.21 Cr · **#2 Mumbai** ₹2.92 Cr · **#3 Gurugram** ₹1.70 Cr · **#4 Hyderabad** ₹1.68 Cr |
| 3 | Night share of orders since launch (%) | **16.89%** (29,343 / 173,726) |
| 4 | AOV (GMV) night vs day since launch | **Night ₹475.08 · Day ₹575.30** |
| 5 | On-time % night vs day since launch | **Night 80.31% · Day 66.58%** |
| 6 | Contribution margin/order night vs day | **Night −₹21.52 · Day +₹97.17** |
| 7 | City with most negative CM per night order | **Hyderabad (−₹52.14/order)** |
| 8 | Night repeat rate (≥2 night orders) | **85.72%** |
| 9 | Refund rate (% of GMV) night vs day | **Night 2.72% · Day 1.81%** |
| 10 | Duplicate order rows removed | **3,702** (3,477 DELIVERED, 123 REFUNDED, 102 CANCELLED) |
| 11 | Raw rows with UTC timestamps | **102,224** |
| 12 | Experiment night orders/assigned user & % lift | **Free: 0.7467 · Control: 0.6501 (+14.86% lift)** |

---

## M4. Free-Delivery A/B Experiment Readout

- **Randomization & Balance:** `21,098` free delivery vs `20,902` control (50.23% / 49.77%, SRM χ² = `0.9146`, `p = 0.3389`). Pre-launch day orders/user balanced (`3.4076` vs `3.4141`, `p = 0.8257`). Delivery fee verified (`₹0.00` vs `₹25.00`).

| Metric | Free Delivery | Control | Lift / Diff | p-value | Result |
|---|---:|---:|---:|---:|---|
| Night orders / user (ITT) | 0.7467 | 0.6501 | +14.86% | < 0.0001 | Significant (decayed to 0%) |
| Conversion rate (≥1 night) | 21.53% | 21.18% | +1.67% | 0.377 | Not significant |
| Frequency (converters) | 3.469 | 3.070 | +12.97% | < 0.0001 | Significant |
| Night AOV (GMV) | ₹475.54 | ₹474.54 | +0.21% | 0.707 | Not significant |
| Variable CM / order | ₹37.26 | ₹61.99 | −₹24.73 | < 0.0001 | Margin destructive |
| Variable CM / user (ITT) | ₹27.82 | ₹40.30 | −₹12.48 | < 0.0001 | Margin destructive |

**Weekly Novelty Decay (% lift in night orders/user):**  
W9 **+36.57%** · W10 **+27.19%** · W11 **+12.05%** · W12 **+14.42%** · W13 **+10.19%** · W14 **+12.51%** · W15 **+7.47%** · W16 **−0.03%**

---

## M7. AI Judgment & Verification Log

- **Where AI helped:** Drafting boilerplate Python aggregation, SQL formatting, statistical test scaffolding, and React/Recharts dashboard components.
- **How results were verified:** Independent Python recomputation directly on `orders.csv` matching all 12 answers, verifying 10,005/10,005 refund linkages, 0 city-store mismatches, and programmatic bounds checks (`0 ≤ R² ≤ 1`, `0 ≤ p ≤ 1`).
- **Errors caught:** (1) Naive `drop_duplicates()` would have missed **2,569** cross-format duplicate rows; (2) A loop variable named `r2` overwrote the OLS forecast `R²` (`2582` instead of **`0.705`**) until bounds checking caught it; (3) Pooled 8-week A/B lift hid the Week 16 collapse (`−0.03%`).

---

## Bonus Analyses

- **Daytime Habit Spillover (DiD):** Experimental day-order DiD = **+0.039 orders/user** (`p = 0.125`, not significant). Observational DiD comparing night adopters vs day-only users = **−0.253 orders/user** (`p < 1e-14`).
- **4-Week Demand Forecast (W17–W20 OLS):** Slope **−51.61 orders/week**, `R² = 0.705`. Projected orders: W17 **3,436** [3,162–3,710], W18 **3,384** [3,091–3,678], W19 **3,332** [3,017–3,648], W20 **3,281** [2,942–3,620].
- **Interactive Explorer:** Live **Ask the Data** chat in the dashboard backed by `/api/ask` grounded in the verified dataset JSON.
