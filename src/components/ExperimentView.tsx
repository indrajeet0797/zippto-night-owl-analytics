import React from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  BarChart,
  Cell,
  ErrorBar,
} from 'recharts';
import type { ZipptoDataset } from '../types/zippto';
import { fmtInr, fmtInt, fmtPct, fmtPValue, fmtSignedInr, fmtSignedPct } from '../utils/format';

interface ExperimentViewProps {
  data: ZipptoDataset;
}

export const ExperimentView: React.FC<ExperimentViewProps> = ({ data }) => {
  const exp = data.experiment;
  const m = exp.metrics;

  const metricRows = [
    {
      name: 'Night Orders / Assigned User (ITT)',
      treat: m.orders_per_user.treatment.toFixed(4),
      ctrl: m.orders_per_user.control.toFixed(4),
      lift: fmtSignedPct(m.orders_per_user.pct_lift),
      ci: `[${m.orders_per_user.ci_low >= 0 ? '+' : '−'}${Math.abs(m.orders_per_user.ci_low).toFixed(4)}, ${m.orders_per_user.ci_high >= 0 ? '+' : '−'}${Math.abs(m.orders_per_user.ci_high).toFixed(4)}]`,
      p: fmtPValue(m.orders_per_user.p_value),
      sig: m.orders_per_user.significant,
      tone: 'warn',
    },
    {
      name: 'Night Conversion Rate (≥1 order)',
      treat: fmtPct(m.conversion_rate.treatment * 100, 2),
      ctrl: fmtPct(m.conversion_rate.control * 100, 2),
      lift: fmtSignedPct(m.conversion_rate.pct_lift),
      ci: `[${fmtSignedPct(m.conversion_rate.ci_low * 100, 2)}, ${fmtSignedPct(m.conversion_rate.ci_high * 100, 2)}]`,
      p: fmtPValue(m.conversion_rate.p_value),
      sig: m.conversion_rate.significant,
      tone: 'neutral',
    },
    {
      name: 'Frequency (Among Converters)',
      treat: m.frequency_converters.treatment.toFixed(3),
      ctrl: m.frequency_converters.control.toFixed(3),
      lift: fmtSignedPct(m.frequency_converters.pct_lift),
      ci: `[+${m.frequency_converters.ci_low.toFixed(3)}, +${m.frequency_converters.ci_high.toFixed(3)}]`,
      p: fmtPValue(m.frequency_converters.p_value),
      sig: m.frequency_converters.significant,
      tone: 'positive',
    },
    {
      name: 'Repeat Rate (≥2 among Converters)',
      treat: fmtPct(m.repeat_rate_converters.treatment * 100, 2),
      ctrl: fmtPct(m.repeat_rate_converters.control * 100, 2),
      lift: fmtSignedPct(m.repeat_rate_converters.pct_lift),
      ci: `[${fmtSignedPct(m.repeat_rate_converters.ci_low * 100, 2)}, ${fmtSignedPct(m.repeat_rate_converters.ci_high * 100, 2)}]`,
      p: fmtPValue(m.repeat_rate_converters.p_value),
      sig: m.repeat_rate_converters.significant,
      tone: 'positive',
    },
    {
      name: 'Night AOV (Gross GMV / Order)',
      treat: fmtInr(m.aov_gmv.treatment),
      ctrl: fmtInr(m.aov_gmv.control),
      lift: fmtSignedPct(m.aov_gmv.pct_lift),
      ci: `[${fmtSignedInr(m.aov_gmv.ci_low)}, ${fmtSignedInr(m.aov_gmv.ci_high)}]`,
      p: fmtPValue(m.aov_gmv.p_value),
      sig: m.aov_gmv.significant,
      tone: 'neutral',
    },
    {
      name: 'Variable CM / Order (Pre-Store)',
      treat: fmtInr(m.cm_pre_store_per_order.treatment),
      ctrl: fmtInr(m.cm_pre_store_per_order.control),
      lift: fmtSignedPct(m.cm_pre_store_per_order.pct_lift),
      ci: `[${fmtSignedInr(m.cm_pre_store_per_order.ci_low)}, ${fmtSignedInr(m.cm_pre_store_per_order.ci_high)}]`,
      p: fmtPValue(m.cm_pre_store_per_order.p_value),
      sig: m.cm_pre_store_per_order.significant,
      tone: 'negative',
    },
    {
      name: 'Variable CM / Assigned User (ITT)',
      treat: fmtInr(m.cm_pre_store_per_user.treatment),
      ctrl: fmtInr(m.cm_pre_store_per_user.control),
      lift: fmtSignedPct(m.cm_pre_store_per_user.pct_lift),
      ci: `[${fmtSignedInr(m.cm_pre_store_per_user.ci_low)}, ${fmtSignedInr(m.cm_pre_store_per_user.ci_high)}]`,
      p: fmtPValue(m.cm_pre_store_per_user.p_value),
      sig: m.cm_pre_store_per_user.significant,
      tone: 'negative',
    },
    {
      name: 'Day Orders / User (Post − Pre DiD)',
      treat: m.day_did_orders_per_user.treatment.toFixed(4),
      ctrl: m.day_did_orders_per_user.control.toFixed(4),
      lift: `${m.day_did_orders_per_user.diff >= 0 ? '+' : '−'}${Math.abs(m.day_did_orders_per_user.diff).toFixed(4)} ord`,
      ci: `[${m.day_did_orders_per_user.ci_low.toFixed(4)}, ${m.day_did_orders_per_user.ci_high.toFixed(4)}]`,
      p: fmtPValue(m.day_did_orders_per_user.p_value),
      sig: m.day_did_orders_per_user.significant,
      tone: 'neutral',
    },
  ];

  const noveltyChartData = exp.weekly_novelty.map((w) => ({
    ...w,
    err: [Math.max(0, w.lift_pct - w.ci_low_pct), Math.max(0, w.ci_high_pct - w.lift_pct)],
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Part 2 · Experiment, Strategy & Bonus · M4 Deliverable
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Free-Delivery Experiment Readout
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Randomization passes cleanly, and the 8-week average lift looks strong (+14.86%). But the weekly series exposes a textbook <strong>novelty trap</strong>: lift collapses from <strong>+36.6% in Week 9</strong> to <strong>−0.03% in Week 16</strong> while destroying <strong>₹24.73/order</strong> in margin.
        </p>
      </div>

      {/* Headline Verdict Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">8-Week ITT Lift (Orders)</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-indigo-800">
            +14.86%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">0.7467 vs 0.6501 (p &lt; 0.0001)</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Week 16 Steady-State Lift</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-red-700">
            −0.03%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Down from +36.57% in Week 9</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Variable CM / User Impact</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-red-700">
            −₹12.48
          </p>
          <p className="mt-1 text-[11px] text-slate-500">₹27.82 vs ₹40.30 (p &lt; 0.0001)</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-medium text-slate-500">Randomization (SRM)</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            Pass
          </p>
          <p className="mt-1 text-[11px] text-slate-500">χ² = {exp.srm.chi2}, p = {exp.srm.p_value}</p>
        </div>
      </div>

      {/* Novelty Effect Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Weekly Novelty Effect Decay (W9–W16)
            </h2>
            <p className="text-xs text-slate-500">
              % lift in night orders per assigned user (Free Delivery vs Control) with 95% confidence bars
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Fee waived: {fmtInr(exp.delivery_fee_check.free_delivery_avg_fee)} vs {fmtInr(exp.delivery_fee_check.control_avg_fee)} control
          </span>
        </div>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={noveltyChartData} margin={{ top: 12, right: 16, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="week_label" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
              <ReferenceLine y={0} stroke="#0F172A" strokeWidth={1} />
              <ReferenceLine y={14.86} stroke="#64748B" strokeDasharray="4 4" label={{ value: '8-wk avg +14.9%', position: 'insideTopRight', fill: '#64748B', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                formatter={(v: unknown, name?: string | number) => {
                  if (name === 'lift_pct') return [fmtSignedPct(Number(v)), 'Order Lift (%)'];
                  return [String(v), String(name ?? '')];
                }}
              />
              <Bar dataKey="lift_pct" radius={[4, 4, 0, 0]} maxBarSize={42}>
                {noveltyChartData.map((w) => (
                  <Cell key={w.week_label} fill={w.lift_pct > 2 ? '#3730A3' : '#DC2626'} />
                ))}
                <ErrorBar dataKey="err" width={6} strokeWidth={1.5} stroke="#0F172A" />
              </Bar>
              <Line type="monotone" dataKey="lift_pct" stroke="#D97706" strokeWidth={2} dot={{ r: 3, fill: '#D97706' }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-slate-600">
          By Week 16, Free Delivery delivered <strong>{exp.weekly_novelty[7].treat_orders.toLocaleString('en-IN')}</strong> orders ({exp.weekly_novelty[7].treat_per_user.toFixed(4)}/user) vs Control&apos;s <strong>{exp.weekly_novelty[7].ctrl_orders.toLocaleString('en-IN')}</strong> orders ({exp.weekly_novelty[7].ctrl_per_user.toFixed(4)}/user) — a statistically indistinguishable <strong>{fmtSignedPct(exp.weekly_novelty[7].lift_pct)}</strong> lift while still subsidizing ₹25 per order.
        </p>
      </section>

      {/* Full Metrics Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Treatment Effect Matrix (Welch&apos;s t-Test / Two-Proportion z-Test)
          </h2>
          <p className="text-xs text-slate-500">
            Free Delivery (n = {fmtInt(exp.srm.free_delivery_users)}) vs Control (n = {fmtInt(exp.srm.control_users)}) · Two-sided α = 0.05
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Metric</th>
                <th className="px-3 py-2.5 text-right font-medium">Free Delivery</th>
                <th className="px-3 py-2.5 text-right font-medium">Control</th>
                <th className="px-3 py-2.5 text-right font-medium">Rel. Lift / Diff</th>
                <th className="px-3 py-2.5 text-right font-medium">95% CI (Diff)</th>
                <th className="px-3 py-2.5 text-right font-medium">p-value</th>
                <th className="px-5 py-2.5 font-medium">Call</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricRows.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900">{row.name}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">{row.treat}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">{row.ctrl}</td>
                  <td
                    className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                      row.tone === 'negative'
                        ? 'text-red-700'
                        : row.tone === 'positive'
                        ? 'text-emerald-700'
                        : row.tone === 'warn'
                        ? 'text-indigo-800'
                        : 'text-slate-700'
                    }`}
                  >
                    {row.lift}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[11px] tabular-nums text-slate-500">
                    {row.ci}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">{row.p}</td>
                  <td className="px-5 py-3 whitespace-nowrap text-[11px] font-medium text-slate-600">
                    {row.sig ? 'Significant' : 'Not sig.'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Randomization & City Lift */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-6">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Randomization & Balance Checks</h2>
            <p className="text-xs text-slate-500">Verifying assignment integrity before Sep 28 launch</p>
          </div>
          <div className="p-5 space-y-4">
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-slate-600">Sample Ratio (50/50 expected)</dt>
                <dd className="font-mono font-medium tabular-nums text-emerald-700">
                  {exp.srm.share_free_pct}% / {(100 - exp.srm.share_free_pct).toFixed(3)}% (p = {exp.srm.p_value})
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-600">Pre-launch Day Orders / User</dt>
                <dd className="font-mono tabular-nums text-slate-800">
                  {exp.pre_launch_balance.day_orders_per_user.treatment.toFixed(4)} vs {exp.pre_launch_balance.day_orders_per_user.control.toFixed(4)} (p = {fmtPValue(exp.pre_launch_balance.day_orders_per_user.p_value)})
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-600">Pre-launch Day GMV / User</dt>
                <dd className="font-mono tabular-nums text-slate-800">
                  {fmtInr(exp.pre_launch_balance.day_gmv_per_user.treatment)} vs {fmtInr(exp.pre_launch_balance.day_gmv_per_user.control)} (p = {fmtPValue(exp.pre_launch_balance.day_gmv_per_user.p_value)})
                </dd>
              </div>
            </dl>
            <table className="w-full text-left text-xs border-t border-slate-200 pt-2">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-2 font-medium">City Share</th>
                  <th className="py-2 text-right font-medium">Free Deliv.</th>
                  <th className="py-2 text-right font-medium">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {exp.city_balance.map((cb) => (
                  <tr key={cb.city}>
                    <td className="py-1.5 font-sans text-slate-700">{cb.city}</td>
                    <td className="py-1.5 text-right text-slate-800">{cb.free_delivery_pct.toFixed(2)}% ({fmtInt(cb.free_delivery)})</td>
                    <td className="py-1.5 text-right text-slate-800">{cb.control_pct.toFixed(2)}% ({fmtInt(cb.control)})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">8-Week Order Lift by City</h2>
          <p className="mb-4 text-xs text-slate-500">
            Free delivery lift is positive across all 4 cities over the pooled 8 weeks (mostly driven by early novelty)
          </p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={exp.by_city} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(v: unknown) => [fmtSignedPct(Number(v)), 'Order Lift (%)']}
                />
                <Bar dataKey="lift_pct" fill="#3730A3" radius={[3, 3, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px] font-mono tabular-nums text-slate-600">
            {exp.by_city.map((c) => (
              <div key={c.city} className="flex justify-between">
                <span className="font-sans text-slate-700">{c.city}:</span>
                <span>{fmtSignedPct(c.lift_pct)} (p={fmtPValue(c.p_value)})</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
