import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from 'recharts';
import type { ZipptoDataset } from '../types/zippto';
import { fmtCompactInr, fmtInr, fmtInt, fmtPct, fmtSignedInr } from '../utils/format';

interface UnitEconomicsViewProps {
  data: ZipptoDataset;
}

type RefundMode = 'none' | 'margin22' | 'full';

export const UnitEconomicsView: React.FC<UnitEconomicsViewProps> = ({ data }) => {
  const [refundMode, setRefundMode] = useState<RefundMode>('none');
  const ue = data.unit_economics;

  const getCm = (block: { cm_per_order: number; cm_per_order_incl_22pct_refund: number; cm_per_order_incl_full_refund: number }) => {
    if (refundMode === 'margin22') return block.cm_per_order_incl_22pct_refund;
    if (refundMode === 'full') return block.cm_per_order_incl_full_refund;
    return block.cm_per_order;
  };

  const bridgeData = [
    { item: 'Goods Margin (22%)', night: Number((0.22 * (ue.night.gmv_per_order - ue.night.discount_per_order)).toFixed(2)), day: Number((0.22 * (ue.day.gmv_per_order - ue.day.discount_per_order)).toFixed(2)) },
    { item: 'Delivery Fee', night: ue.night.fee_per_order, day: ue.day.fee_per_order },
    { item: 'Rider Cost', night: -ue.night.rider_per_order, day: -ue.day.rider_per_order },
    { item: 'Packaging', night: -ue.night.pkg_per_order, day: -ue.day.pkg_per_order },
    { item: 'Night Store Fixed', night: -ue.night.store_per_order, day: 0 },
    { item: 'Contribution Margin', night: Number(getCm(ue.night).toFixed(2)), day: Number(getCm(ue.day).toFixed(2)) },
  ];

  const nightStoresSorted = [...ue.store_drilldown]
    .filter((s) => s.night_enabled)
    .sort((a, b) => (b.night_cm_per_order ?? 0) - (a.night_cm_per_order ?? 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Part 1 · Core Analysis · M2 Deliverable
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Unit Economics
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Night orders earn <strong className="font-semibold text-emerald-700">{fmtSignedInr(ue.avg_night_cm_pre_store)}</strong> variable margin before fixed store rent, but lose <strong className="font-semibold text-red-700">{fmtSignedInr(ue.night.cm_per_order)}</strong> once ₹2,300/store-night is included.
          </p>
        </div>

        {/* Refund Sensitivity Switch */}
        <div className="flex flex-col items-start gap-1 md:items-end">
          <span className="text-[11px] font-medium text-slate-500">Refund Sensitivity</span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {([
              ['none', 'Cost Sheet Base'],
              ['margin22', '−22% Refunds'],
              ['full', '−100% Refunds'],
            ] as [RefundMode, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRefundMode(id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  refundMode === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Verdict Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard
          label="Night CM / Order"
          value={fmtSignedInr(getCm(ue.night))}
          sub={`Total ${fmtCompactInr(getCm(ue.night) * ue.night.orders)}`}
          tone="negative"
        />
        <MetricCard
          label="Day CM / Order"
          value={fmtSignedInr(getCm(ue.day))}
          sub={`Total ${fmtCompactInr(getCm(ue.day) * ue.day.orders)}`}
          tone="positive"
        />
        <MetricCard
          label="Night Variable Margin"
          value={fmtSignedInr(ue.avg_night_cm_pre_store)}
          sub="Positive before ₹2,300 store rent"
          tone="positive"
        />
        <MetricCard
          label="Break-Even Density"
          value={`${ue.breakeven_orders_per_store_night.toFixed(1)} ord`}
          sub={`Current avg: ${ue.avg_night_orders_per_store_night.toFixed(1)} / store-night`}
        />
      </div>

      {/* Unit Economics Build-Up Table + Bridge Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-6">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Per-Order P&L Build-Up (Post-Launch)</h2>
            <p className="text-xs text-slate-500">
              Formula: Net Revenue = 22% × (GMV − Discount) + Delivery Fee
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Line Item (₹ / order)</th>
                <th className="px-3 py-2.5 text-right font-medium">Night</th>
                <th className="px-3 py-2.5 text-right font-medium">Day</th>
                <th className="px-5 py-2.5 text-right font-medium">Gap (N − D)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {[
                { label: 'Gross GMV (AOV)', n: ue.night.gmv_per_order, d: ue.day.gmv_per_order, bold: false },
                { label: 'Less: Promo Discount', n: -ue.night.discount_per_order, d: -ue.day.discount_per_order, bold: false },
                { label: 'Goods Margin (22%)', n: 0.22 * (ue.night.gmv_per_order - ue.night.discount_per_order), d: 0.22 * (ue.day.gmv_per_order - ue.day.discount_per_order), bold: false },
                { label: 'Plus: Delivery Fee', n: ue.night.fee_per_order, d: ue.day.fee_per_order, bold: false },
                { label: 'Net Revenue', n: ue.night.net_rev_per_order, d: ue.day.net_rev_per_order, bold: true },
                { label: 'Less: Rider Cost', n: -ue.night.rider_per_order, d: -ue.day.rider_per_order, bold: false },
                { label: 'Less: Packaging Cost', n: -ue.night.pkg_per_order, d: -ue.day.pkg_per_order, bold: false },
                { label: 'Variable CM (Pre-Store)', n: ue.avg_night_cm_pre_store, d: ue.day.cm_per_order, bold: true },
                { label: 'Less: Night Store Fixed', n: -ue.night.store_per_order, d: 0, bold: false },
              ].map((row) => (
                <tr key={row.label} className={row.bold ? 'bg-slate-50/80' : ''}>
                  <td className={`px-5 py-2.5 font-sans ${row.bold ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                    {row.label}
                  </td>
                  <td className={`px-3 py-2.5 text-right ${row.bold ? 'font-semibold text-slate-900' : 'text-slate-800'}`}>
                    {fmtSignedInr(row.n)}
                  </td>
                  <td className={`px-3 py-2.5 text-right ${row.bold ? 'font-semibold text-slate-900' : 'text-slate-800'}`}>
                    {fmtSignedInr(row.d)}
                  </td>
                  <td className={`px-5 py-2.5 text-right ${row.n - row.d >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {fmtSignedInr(row.n - row.d)}
                  </td>
                </tr>
              ))}
              {refundMode !== 'none' && (
                <tr>
                  <td className="px-5 py-2.5 font-sans text-slate-700">
                    Less: Refund Adjustment ({refundMode === 'margin22' ? '22%' : '100%'})
                  </td>
                  <td className="px-3 py-2.5 text-right text-red-700">
                    {fmtSignedInr(getCm(ue.night) - ue.night.cm_per_order)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-red-700">
                    {fmtSignedInr(getCm(ue.day) - ue.day.cm_per_order)}
                  </td>
                  <td className="px-5 py-2.5 text-right text-red-700">
                    {fmtSignedInr((getCm(ue.night) - ue.night.cm_per_order) - (getCm(ue.day) - ue.day.cm_per_order))}
                  </td>
                </tr>
              )}
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <td className="px-5 py-3 font-sans font-semibold text-slate-900">Contribution Margin</td>
                <td className={`px-3 py-3 text-right font-semibold ${getCm(ue.night) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {fmtSignedInr(getCm(ue.night))}
                </td>
                <td className="px-3 py-3 text-right font-semibold text-emerald-700">
                  {fmtSignedInr(getCm(ue.day))}
                </td>
                <td className="px-5 py-3 text-right font-semibold text-red-700">
                  {fmtSignedInr(getCm(ue.night) - getCm(ue.day))}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="px-5 py-3 text-[11px] text-slate-500">
            Total gap of ₹118.70/order splits into: ₹70.23 fixed night store cost (59.2%), ₹23.19 rider surge (19.5%), ₹22.05 lower AOV margin (18.6%), and ₹3.23 fee/discount mix (2.7%).
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">Night vs Day Margin Components</h2>
          <p className="mb-4 text-xs text-slate-500">
            Comparing per-order revenue inflows and cost outflows (₹)
          </p>
          <div className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bridgeData} layout="vertical" margin={{ top: 4, right: 20, left: 12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <YAxis type="category" dataKey="item" width={128} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <ReferenceLine x={0} stroke="#64748B" />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(v: unknown, name?: string | number) => [fmtSignedInr(Number(v)), name === 'night' ? 'Night' : 'Day']}
                />
                <Bar dataKey="day" fill="#94A3B8" radius={[0, 3, 3, 0]} maxBarSize={14} />
                <Bar dataKey="night" fill="#3730A3" radius={[0, 3, 3, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#3730A3]" /> Night (00–04h)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#94A3B8]" /> Day (04–24h)
            </span>
          </div>
        </section>
      </div>

      {/* City Night Unit Economics + Promo Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Night Unit Economics by City</h2>
            <p className="text-xs text-slate-500">
              All 4 cities have 4 night-enabled stores (224 store-nights, ₹5,15,200 fixed cost each). Density drives profitability.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-medium">City</th>
                  <th className="px-3 py-2.5 text-right font-medium">Orders</th>
                  <th className="px-3 py-2.5 text-right font-medium">Ord / Night</th>
                  <th className="px-3 py-2.5 text-right font-medium">Store Cost / Ord</th>
                  <th className="px-3 py-2.5 text-right font-medium">CM / Ord</th>
                  <th className="px-5 py-2.5 text-right font-medium">Total Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...ue.by_city_night].sort((a, b) => getCm(b) - getCm(a)).map((c) => (
                  <tr key={c.city}>
                    <td className="px-5 py-3 font-medium text-slate-900">{c.city}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">{fmtInt(c.orders)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">{c.orders_per_store_night?.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">{fmtInr(c.store_per_order)}</td>
                    <td className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${getCm(c) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {fmtSignedInr(getCm(c))}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-red-700">
                      {fmtCompactInr(getCm(c) * c.orders)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
            Gurugram and Hyderabad together generate <strong>83.8%</strong> of total night losses despite only <strong>35.1%</strong> of night order volume.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Promo Code Impact (Post-Launch)</h2>
            <p className="text-xs text-slate-500">
              Promo penetration is ~18% across both bands with no AOV uplift
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Band / Code</th>
                <th className="px-3 py-2.5 text-right font-medium">Share</th>
                <th className="px-3 py-2.5 text-right font-medium">Avg Disc</th>
                <th className="px-5 py-2.5 text-right font-medium">Pre-Store CM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ue.promo_breakdown.map((p) => (
                <tr key={`${p.band}-${p.promo_code}`}>
                  <td className="px-5 py-2.5">
                    <span className="font-medium capitalize text-slate-900">{p.band}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-mono text-slate-600">{p.promo_code}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{fmtPct(p.share_pct, 1)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{fmtInr(p.avg_discount)}</td>
                  <td className="px-5 py-2.5 text-right font-mono font-medium tabular-nums text-emerald-700">
                    {fmtSignedInr(p.avg_cm_pre_store)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* All 16 Night-Enabled Stores Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Profitability Across All 16 Night-Enabled Stores
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Only 1 of 16 stores (SBEN01 in Bengaluru at +₹0.25/order, 46.2 orders/night) is currently night margin-positive.
        </p>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={nightStoresSorted} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="store_id" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
              <ReferenceLine y={0} stroke="#0F172A" strokeWidth={1} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                formatter={(v: unknown) => [fmtSignedInr(Number(v)), 'Night CM / Order']}
              />
              <Bar dataKey="night_cm_per_order" radius={[3, 3, 0, 0]} maxBarSize={32}>
                {nightStoresSorted.map((s) => (
                  <Cell key={s.store_id} fill={(s.night_cm_per_order ?? 0) >= 0 ? '#059669' : '#DC2626'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};

const MetricCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone?: 'positive' | 'negative' | 'neutral';
}> = ({ label, value, sub, tone = 'neutral' }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <p className="text-[11px] font-medium text-slate-500">{label}</p>
    <p
      className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
        tone === 'positive' ? 'text-emerald-700' : tone === 'negative' ? 'text-red-700' : 'text-slate-900'
      }`}
    >
      {value}
    </p>
    <p className="mt-1 text-[11px] text-slate-500">{sub}</p>
  </div>
);
