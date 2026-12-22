import React, { useMemo, useState } from 'react';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  BarChart,
  Bar,
} from 'recharts';
import type { ZipptoDataset } from '../types/zippto';
import { fmtCompactInr, fmtInt, fmtPct, fmtPValue, fmtSignedInr, fmtSignedPct } from '../utils/format';

interface BonusViewProps {
  data: ZipptoDataset;
}

export const BonusView: React.FC<BonusViewProps> = ({ data }) => {
  const hc = data.bonus.habit_check;
  const fc = data.bonus.forecast;
  const fs = data.bonus.forecast_stats;

  // Interactive Break-Even Simulator State
  const [simStores, setSimStores] = useState(8); // e.g., keep Bengaluru + Mumbai (8 stores)
  const [simFee, setSimFee] = useState(25);
  const [simOrdersPerNight, setSimOrdersPerNight] = useState(43);

  const sim = useMemo(() => {
    // Baseline at avg night GMV 475.08, avg disc 10.84, rider 58, pkg 7
    const goodsMargin = 0.22 * (data.unit_economics.night.gmv_per_order - data.unit_economics.night.discount_per_order);
    const varCm = goodsMargin + simFee - 58 - 7;
    const weeklyOrders = simStores * 7 * simOrdersPerNight;
    const weeklyRent = simStores * 7 * 2300;
    const weeklyCm = weeklyOrders * varCm - weeklyRent;
    const cmPerOrder = weeklyOrders > 0 ? weeklyCm / weeklyOrders : 0;
    const breakeven = varCm > 0 ? 2300 / varCm : Infinity;
    return { varCm, weeklyOrders, weeklyRent, weeklyCm, cmPerOrder, breakeven };
  }, [simStores, simFee, simOrdersPerNight, data.unit_economics.night]);

  const habitChart = [
    { group: 'Night Adopters', pre: hc.night_adopters_pre_day_orders, post: hc.night_adopters_post_day_orders },
    { group: 'Day-Only Users', pre: hc.day_only_pre_day_orders, post: hc.day_only_post_day_orders },
  ];

  const forecastChart = fc.map((row) => ({
    ...row,
    range: row.low_orders !== null && row.high_orders !== null ? [row.low_orders, row.high_orders] : null,
    combined: row.actual_orders ?? row.forecast_orders,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Part 2 · Experiment, Strategy & Bonus · +30 Bonus Analyses
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Bonus: Habit Spillover, Forecast & Break-Even Lab
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Testing Growth&apos;s daytime habit hypothesis, projecting Weeks 17–20 demand with 95% prediction intervals, and simulating profitability levers.
        </p>
      </div>

      {/* Bonus 1: Daytime Habit Spillover */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">
            1. Do Night Users Order More During the Day?
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Observational Pre (W1–W8) vs Post (W9–W16) day orders per customer
          </p>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={habitChart} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(v: unknown, name?: string | number) => [Number(v).toFixed(3), name === 'pre' ? 'Pre-Launch (W1–W8)' : 'Post-Launch (W9–W16)']}
                />
                <Bar dataKey="pre" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={38} />
                <Bar dataKey="post" fill="#3730A3" radius={[3, 3, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#94A3B8]" /> Pre-Launch Day Orders
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#3730A3]" /> Post-Launch Day Orders
            </span>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Difference-in-Differences Verdict: No Spillover
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Observational comparison shows night adopters (<span className="font-mono">{fmtInt(hc.night_adopters_count)}</span> users) actually <strong>decreased</strong> day orders relative to day-only peers (<span className="font-mono">{fmtInt(hc.day_only_count)}</span> users) — likely slight cannibalization or regression-to-mean. Because selection into night ordering is endogenous, the <strong>randomized experiment DiD</strong> is the causal benchmark, and it is statistically null.
            </p>
          </div>
          <dl className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Night Adopters Δ (Post − Pre)</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {hc.night_adopters_delta >= 0 ? '+' : '−'}{Math.abs(hc.night_adopters_delta).toFixed(4)} ({fmtSignedPct(hc.night_adopters_pct_change)})
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Day-Only Users Δ (Post − Pre)</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {hc.day_only_delta >= 0 ? '+' : '−'}{Math.abs(hc.day_only_delta).toFixed(4)} ({fmtSignedPct(hc.day_only_pct_change)})
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Observational DiD</dt>
              <dd className="font-mono font-semibold tabular-nums text-red-700">
                {hc.did_orders_per_user.toFixed(4)} ord/user (p {fmtPValue(hc.did_p_value)})
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Causal A/B Experiment Day DiD</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-800">
                +{hc.experiment_day_did.diff.toFixed(4)} ord/user (p = {fmtPValue(hc.experiment_day_did.p_value)})
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Bonus 2: 4-Week Night Demand Forecast */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. Four-Week Night Demand Forecast (Weeks 17–20)
            </h2>
            <p className="text-xs text-slate-500">
              OLS trend on W9–W16: slope = {fs.slope_per_week} orders/week, R² = {fs.r2}, residual SE = {fs.residual_se} orders (95% prediction interval shaded)
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Fixed weekly rent: {fmtCompactInr(fs.weekly_store_cost)}
          </span>
        </div>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={forecastChart} margin={{ top: 10, right: 16, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="week_label" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis domain={[2600, 4200]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <ReferenceLine x="W16" stroke="#64748B" strokeDasharray="4 4" label={{ value: 'Forecast →', position: 'insideTopRight', fill: '#64748B', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                formatter={(v: unknown, name?: string | number) => {
                  if (name === 'range' && Array.isArray(v)) {
                    return [`${fmtInt(v[0])} – ${fmtInt(v[1])}`, '95% PI'];
                  }
                  return [fmtInt(Number(v)), name === 'actual_orders' ? 'Actual Orders' : 'Forecast Orders'];
                }}
              />
              <Area type="monotone" dataKey="range" fill="#E0E7FF" stroke="none" />
              <Line type="monotone" dataKey="actual_orders" stroke="#0F172A" strokeWidth={2.5} dot={{ r: 3.5, fill: '#0F172A' }} connectNulls={false} />
              <Line type="monotone" dataKey="forecast_orders" stroke="#3730A3" strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 4, fill: '#3730A3' }} connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-3">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1.5 font-medium">Week</th>
                <th className="py-1.5 text-right font-medium">Projected Orders</th>
                <th className="py-1.5 text-right font-medium">95% Prediction Band</th>
                <th className="py-1.5 text-right font-medium">Est. GMV</th>
                <th className="py-1.5 text-right font-medium">Est. CM / Order</th>
                <th className="py-1.5 text-right font-medium">Est. Weekly Loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {fc.filter((r) => r.is_forecast).map((r) => (
                <tr key={r.week_label}>
                  <td className="py-2 font-sans font-medium text-slate-900">{r.week_label} ({r.date_label})</td>
                  <td className="py-2 text-right text-slate-900">{fmtInt(r.forecast_orders ?? 0)}</td>
                  <td className="py-2 text-right text-slate-500">[{fmtInt(r.low_orders ?? 0)}, {fmtInt(r.high_orders ?? 0)}]</td>
                  <td className="py-2 text-right text-slate-800">{fmtCompactInr(r.gmv)}</td>
                  <td className="py-2 text-right font-medium text-red-700">{fmtSignedInr(r.cm_per_order)}</td>
                  <td className="py-2 text-right text-red-700">{fmtCompactInr(r.cm_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bonus 3: Interactive Break-Even Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900">
            3. Interactive Night Owl Profitability Simulator
          </h2>
          <p className="text-xs text-slate-500">
            Model the CFO&apos;s levers directly using verified Zippto unit economics (AOV ₹475.08, discount ₹10.84, rider ₹58, pkg ₹7, store rent ₹2,300/night).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-700">Night-enabled stores</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{simStores} stores</span>
              </div>
              <input
                type="range"
                min={2}
                max={16}
                step={1}
                value={simStores}
                onChange={(e) => setSimStores(Number(e.target.value))}
                className="w-full accent-indigo-700"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>2 hubs</span>
                <span>8 (BLR + MUM)</span>
                <span>16 (current)</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-700">Average delivery fee</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">₹{simFee}</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={5}
                value={simFee}
                onChange={(e) => setSimFee(Number(e.target.value))}
                className="w-full accent-indigo-700"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>₹0 (Free)</span>
                <span>₹11.58 (current blend)</span>
                <span>₹25 (Control)</span>
                <span>₹40</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="font-medium text-slate-700">Orders per store-night</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{simOrdersPerNight} ord/night</span>
              </div>
              <input
                type="range"
                min={15}
                max={75}
                step={1}
                value={simOrdersPerNight}
                onChange={(e) => setSimOrdersPerNight(Number(e.target.value))}
                className="w-full accent-indigo-700"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>23 (HYD/GUR)</span>
                <span>33 (current avg)</span>
                <span>45 (BLR)</span>
                <span>75</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-medium text-slate-500">Projected CM / Order</p>
              <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${sim.cmPerOrder >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {fmtSignedInr(sim.cmPerOrder)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {sim.cmPerOrder >= 0 ? 'Profitable unit economics' : 'Still burning cash'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-medium text-slate-500">Weekly Net Contribution</p>
              <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${sim.weeklyCm >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {fmtCompactInr(sim.weeklyCm)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {fmtInt(sim.weeklyOrders)} orders/week
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-medium text-slate-500">Variable CM / Order</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {fmtSignedInr(sim.varCm)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Before ₹2,300 rent</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-medium text-slate-500">Break-Even Density</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {Number.isFinite(sim.breakeven) ? `${sim.breakeven.toFixed(1)} ord` : 'Unreachable'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {fmtPct((simOrdersPerNight / sim.breakeven) * 100, 0)} of target
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
