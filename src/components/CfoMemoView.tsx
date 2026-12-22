import React from 'react';
import { Printer, Download } from 'lucide-react';
import type { ZipptoDataset } from '../types/zippto';
import { downloadTextFile } from '../utils/format';

interface CfoMemoViewProps {
  data: ZipptoDataset;
}

export const CfoMemoView: React.FC<CfoMemoViewProps> = ({ data }) => {
  const handleDownloadMd = () => {
    const md = `# MEMO: Zippto Night Owl — Keep, Sunset Free Delivery, and Consolidate Cities

**To:** CFO & Growth Leadership  
**From:** Data Analytics  
**Date:** December 21, 2026  
**Subject:** Post-Launch Decision (Weeks 9–16, Sep 28 – Nov 22, 2026)

## Decision
**End free night delivery immediately, pause night ops in Gurugram & Hyderabad, and retain Night Owl in Bengaluru & Mumbai with density guardrails.** Do not shut down the entire night business—variable margins are healthy (+₹48.71/order pre-store), so fixing store density and ending the ₹25 fee waiver flips the core markets profitable within one quarter.

## Three Pieces of Evidence
1. **Night losses are fixed-cost density, not broken variable economics.** Across 29,343 night orders (16.89% of post-launch volume), variable contribution margin is **+₹48.71/order**, but ₹2,300/store-night rent (₹20.61 L across 896 store-nights) drags total CM to **−₹21.52/order** (vs Day **+₹97.17**). Gurugram (−₹50.65/order, 23.4 orders/night) and Hyderabad (−₹52.14/order, 22.6 orders/night) cause **83.8%** of total night losses (−₹5.29 L of −₹6.32 L). Meanwhile, Bengaluru runs at 45.0 orders/night (−₹1.77/order), and **SBEN01 is already profitable (+₹0.25/order)**.
2. **Free night delivery is a novelty trap that destroys margin.** While randomization passes cleanly (p = 0.339) and the pooled 8-week lift looks positive (+14.86%, p < 0.0001), weekly lift decayed steadily from **+36.6% (W9)** to **+7.5% (W15)** and **−0.03% (W16)**. Worse, waiving the ₹25 delivery fee produced zero AOV lift (₹475.54 vs ₹474.54, p = 0.71) and no conversion lift (21.53% vs 21.18%, p = 0.38), slashing variable CM/order by **−₹24.73** and losing **−₹12.48 per assigned user**.
3. **Night delivery has not created measurable daytime habit spillover.** In the randomized test, day orders per user moved by +0.039 (p = 0.125, not significant). Retention within the night window is strong (85.72% repeat rate), confirming genuine late-night demand, but we cannot justify night losses via unverified daytime halo claims.

## Key Risks & Mitigations
- **Volume shock after ending free delivery:** Ending the ₹25 waiver could temporarily reduce order density in Bengaluru/Mumbai below the 37.1 orders/store-night break-even (at full ₹25 fee; current blended break-even is 47.2). *Mitigation:* Replace blanket free delivery with a minimum-order threshold (e.g., free delivery only on ₹600+ baskets) or ₹15–₹25 standard fee.
- **Seasonality / 8-week window:** The linear trend (−51.6 orders/week, R² = 0.705) covers only 8 post-launch weeks. Holiday/exam demand may lift Q1 nights. *Mitigation:* Keep 2 high-density stores ready to reactivate in Gurugram/Hyderabad once daytime density justifies it.
- **Refund & SLA leakage:** Night refund rate is higher than day (2.72% vs 1.81%) even though SLA is superior (80.31% vs 66.58%). Audit night stock-outs and cold-chain substitutions before scaling.

## 30-Day Action Plan
1. **Day 1:** Sunset blanket free night delivery; restore ₹25 fee (or ₹0 above ₹600 AOV).
2. **Week 2:** Close 00:00–04:00 shifts in 6 lowest-density stores (3 in Gurugram, 3 in Hyderabad), saving **₹4.14 L/month** in fixed rent (or ₹5.52 L/month if all 8 stores pause).
3. **Week 4:** Re-evaluate Bengaluru & Mumbai post-fee-restoration density against the **37.1 orders/store-night** break-even threshold (at ₹25 fee, Control variable CM is ₹61.99/order).
`;
    downloadTextFile('zippto_cfo_memo.md', md, 'text/markdown;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Part 2 · Experiment, Strategy & Bonus · M6 Deliverable
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            One-Page CFO Decision Memo
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download MD
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Crisp 1-Page Executive Memo Sheet */}
      <article className="mx-auto max-w-[860px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm md:p-10 print:border-0 print:shadow-none print:p-0">
        <header className="border-b border-slate-200 pb-5">
          <p className="text-[11px] font-medium tracking-wide text-indigo-800">
            Executive Decision Memorandum · Zippto Night Owl
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            End Free Night Delivery, Trim Low-Density Cities, Keep Bengaluru & Mumbai
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-600 sm:grid-cols-4">
            <div>
              <span className="block text-slate-400">To</span>
              <span className="font-medium text-slate-900">CFO & Growth Lead</span>
            </div>
            <div>
              <span className="block text-slate-400">From</span>
              <span className="font-medium text-slate-900">Data Analytics</span>
            </div>
            <div>
              <span className="block text-slate-400">Window</span>
              <span className="font-medium text-slate-900">Sep 28 – Nov 22, 2026</span>
            </div>
            <div>
              <span className="block text-slate-400">Recommendation</span>
              <span className="font-medium text-indigo-800">Conditional Keep</span>
            </div>
          </div>
        </header>

        <section className="mt-6 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Decision</h3>
          <p className="text-sm leading-relaxed text-slate-700">
            <strong>Do not kill Night Owl outright — redesign it.</strong> End the blanket free night delivery promotion immediately, pause midnight-to-4 AM shifts across the low-density stores in <strong>Gurugram and Hyderabad</strong>, and continue operating <strong>Bengaluru and Mumbai</strong> at full ₹25 delivery fee. Variable unit economics are already positive; the ₹6.32 L eight-week loss is driven by fixed store rent spread across under-utilized stores and an unprofitable fee waiver.
          </p>
        </section>

        <section className="mt-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Three Pieces of Evidence</h3>
          <ol className="space-y-3.5 text-sm leading-relaxed text-slate-700">
            <li>
              <strong className="text-slate-900">1. Density drives night losses, not broken variable margins.</strong>{' '}
              Across {data.data_quality.cleaned_delivered_post_night.toLocaleString('en-IN')} night orders (16.89% of volume), pre-store variable margin is <strong className="font-mono text-emerald-700">+₹48.71/order</strong>. Fixed night store rent (₹2,300/store-night × 896 store-nights = ₹20.61 L) pushes blended CM to <strong className="font-mono text-red-700">−₹21.52/order</strong> vs Day +₹97.17. Gurugram (−₹50.65/order, 23.4 ord/night) and Hyderabad (−₹52.14/order, 22.6 ord/night) account for <strong>83.8% of total night losses</strong>. Bengaluru is nearly break-even at −₹1.77/order (45.0 ord/night), with <span className="font-mono text-xs">SBEN01</span> already profitable (+₹0.25/order).
            </li>
            <li>
              <strong className="text-slate-900">2. Free night delivery is a novelty trap that destroys ₹12.48/user.</strong>{' '}
              Randomization passes cleanly (SRM p = 0.339), and pooled 8-week order lift reads +14.86% (p &lt; 0.0001). However, weekly lift fell steadily from <strong className="font-mono">+36.57% (W9)</strong> to <strong className="font-mono">+12.05% (W11)</strong> to <strong className="font-mono text-red-700">−0.03% (W16)</strong>. Conversion barely moved (21.53% vs 21.18%, p = 0.377) and AOV did not move (₹475.54 vs ₹474.54, p = 0.707). Waiving the ₹25 delivery fee reduced variable CM from ₹61.99 to ₹37.26 (−₹24.73/order).
            </li>
            <li>
              <strong className="text-slate-900">3. No randomized evidence of daytime habit spillover.</strong>{' '}
              Growth&apos;s hypothesis that night orders unlock daytime orders is unsupported in the A/B test: daytime orders per user shifted by <span className="font-mono">+0.039</span> (95% CI includes 0, p = 0.125). Night-window repeat rate is strong (85.72%), proving real late-night utility — just not a daytime halo that can subsidize negative unit economics.
            </li>
          </ol>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Key Risks</h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
              <li><strong className="text-slate-800">Post-waiver volume dip:</strong> Removing free delivery may drop night density in Bengaluru/Mumbai for 1–2 weeks, though Control already runs near ₹61.99 pre-store CM — lowering store break-even from 47.2 to <strong>37.1 orders/night</strong>.</li>
              <li><strong className="text-slate-800">Short 8-week horizon:</strong> Linear forecast slope (−51.6 orders/week) may reflect novelty fade rather than permanent demand decay.</li>
              <li><strong className="text-slate-800">Elevated night refunds:</strong> Night refund rate is 2.72% vs 1.81% day, despite stronger SLA (80.31% vs 66.58%), pointing to assortment/quality leakage.</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Immediate Next Steps</h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
              <li><strong className="text-slate-800">Day 1:</strong> Sunset blanket free night delivery; test a high-AOV threshold (free delivery ≥ ₹600) only in Bengaluru/Mumbai.</li>
              <li><strong className="text-slate-800">Week 2:</strong> Pause 00:00–04:00 operations at Gurugram and Hyderabad stores (or consolidate from 4 → 1 hub store per city).</li>
              <li><strong className="text-slate-800">Week 4:</strong> Audit night refund root causes and re-benchmark Bengaluru/Mumbai against the 37.1 orders/store-night target.</li>
            </ul>
          </div>
        </section>
      </article>
    </div>
  );
};
