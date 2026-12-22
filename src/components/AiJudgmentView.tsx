import React from 'react';
import type { ZipptoDataset } from '../types/zippto';
import { fmtInt } from '../utils/format';

interface AiJudgmentViewProps {
  data: ZipptoDataset;
}

export const AiJudgmentView: React.FC<AiJudgmentViewProps> = ({ data }) => {
  const dq = data.data_quality;

  const pitfalls = [
    {
      title: '1. Naive Duplicate Removal Missed 2,569 Cross-Format Rows',
      wrong: 'Initial draft suggested df.drop_duplicates() across all columns, removing only 1,133 rows.',
      right: `Inspecting order_id cardinality revealed ${fmtInt(dq.duplicate_rows_removed)} duplicate rows — ${fmtInt(dq.cross_format_dups)} pairs differed in source_system (app vs legacy_pos), UTC vs IST timestamp format, or city spelling ("Bangalore" vs "Bengaluru"). Verified 0 financial conflicts across all pairs before deduplicating on order_id.`,
    },
    {
      title: '2. Variable-Name Collision Overwrote Regression R²',
      wrong: 'In an early aggregation script, a repeat-customer counter variable named r2 overwrote the OLS R² statistic right before JSON export, producing a nonsensical value (2582 instead of 0.705).',
      right: 'Programmatic bounds sanity checking (verifying 0 ≤ R² ≤ 1, positive AOV, non-zero denominators) immediately caught the bug before rendering. Renamed to forecast_r2 and re-verified against an independent calculation.',
    },
    {
      title: '3. Pooling the 8-Week A/B Test Hid the Complete Novelty Collapse',
      wrong: 'A standard summary readout reported "+14.86% lift in night orders per user (p < 0.0001)" and framed free delivery as a growth win.',
      right: 'Disaggregating by launch week exposed a sharp decay from +36.57% (W9) to −0.03% (W16), and adding variable contribution margin per user (−₹12.48) flipped the recommendation from "scale" to "sunset immediately."',
    },
    {
      title: '4. Naive UTC Timestamps Misclassified 12,071 Post-Launch Orders',
      wrong: 'Parsing created_at directly without conditioning on source_system == "legacy_pos" shifts 30.0% of raw rows by 5 hours 30 minutes.',
      right: `Applying +05:30 strictly to legacy_pos / trailing-"Z" timestamps prevented ${fmtInt(dq.utc_flipped_night_day_post_launch)} post-launch orders from flipping between Day and Night windows (and ${fmtInt(dq.utc_shifted_across_midnight)} orders across midnight dates).`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Part 2 · Experiment, Strategy & Bonus · M7 Deliverable
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          AI Judgment & Verification Log
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          An honest record of where AI accelerated the workflow, how every analytical output was independently verified, and the exact places where unreviewed AI reasoning would have produced wrong numbers.
        </p>
      </div>

      {/* Where AI Helped vs Where Humans Verified */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Where AI Helped</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <li>
              <strong className="text-slate-900">Fast boilerplate & SQL translation:</strong> Rapidly drafted the 12 PostgreSQL/DuckDB reference queries, Python aggregation script, and Recharts interactive visualizations.
            </li>
            <li>
              <strong className="text-slate-900">Statistical test scaffolding:</strong> Implemented Welch&apos;s t-test, two-proportion z-tests, SRM chi-square, and OLS 95% prediction intervals without external heavy dependencies.
            </li>
            <li>
              <strong className="text-slate-900">Structured executive storytelling:</strong> Helped compress dense tabular output into a crisp one-page CFO decision memo and interactive filter layout.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">How Every Figure Was Checked</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <li>
              <strong className="text-slate-900">Independent raw-CSV reconciliation:</strong> Reconciled row counts at every stage (340,249 raw → 336,547 unique → 316,981 delivered) and verified 10,005/10,005 refund linkage.
            </li>
            <li>
              <strong className="text-slate-900">Cross-table integrity checks:</strong> Confirmed 0 mismatches between normalized order city and <span className="font-mono text-xs">stores.csv</span>, 0 night orders on non-night stores, and 0 pre-launch night orders.
            </li>
            <li>
              <strong className="text-slate-900">Sanity & bounds assertions:</strong> Verified every metric&apos;s sign, range (0 ≤ R² ≤ 1, 0 ≤ p ≤ 1), fee waiver mechanics (₹0.00 vs ₹25.00), and sensitivity to refund & zero-order store-night definitions.
            </li>
          </ul>
        </section>
      </div>

      {/* Concrete Places AI Was Wrong */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four Concrete Places Naive AI Analysis Gets It Wrong
          </h2>
          <p className="text-xs text-slate-500">
            Key talking points for the Round 2 live walkthrough
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {pitfalls.map((p) => (
            <div key={p.title} className="grid grid-cols-1 gap-4 px-5 py-4 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
              </div>
              <div className="lg:col-span-4">
                <p className="text-[11px] font-medium text-red-700">What went wrong</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{p.wrong}</p>
              </div>
              <div className="lg:col-span-4">
                <p className="text-[11px] font-medium text-emerald-700">Verified fix</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">{p.right}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Walkthrough Prep Quick Reference */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Walkthrough Defense Notes</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs leading-relaxed text-slate-600 md:grid-cols-3">
          <div>
            <p className="font-semibold text-slate-900">On cleaning choice</p>
            <p className="mt-1">
              Why keep <span className="font-mono">app</span> over <span className="font-mono">legacy_pos</span> on duplicates? Both share identical GMV, discount, fee, customer, store, and status (0 conflicts), while <span className="font-mono">app</span> already stores native IST timestamps and clean formatting.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">On margin computation</p>
            <p className="mt-1">
              Followed <span className="font-mono">cost_sheet.json</span> literally: <span className="font-mono">0.22 × (GMV − discount) + fee − rider − ₹7 − store rent</span>. Also checked all 896 store-nights (0 had zero orders, verified programmatically) and included refund sensitivity (−22% and −100%).
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Could the experiment be wrong?</p>
            <p className="mt-1">
              SRM and pre-launch balance pass cleanly, so internal validity is strong. The main threats are (1) <strong>interference/novelty</strong> (8-week window still decaying), (2) <strong>no cluster randomization</strong> (shared rider supply), and (3) <strong>external validity</strong> across seasons.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
