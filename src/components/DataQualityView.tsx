import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { ZipptoDataset } from '../types/zippto';
import { fmtInt, fmtPct } from '../utils/format';

interface DataQualityViewProps {
  data: ZipptoDataset;
}

export const DataQualityView: React.FC<DataQualityViewProps> = ({ data }) => {
  const dq = data.data_quality;
  const chartData = dq.waterfall.map((w) => ({
    name: w.stage.replace('After ', '').replace('Raw CSV rows', 'Raw CSV').replace('Delivered orders only', 'Clean Delivered'),
    count: w.count,
    delta: w.delta,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Part 1 · Core Analysis · M1 Deliverable
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Data Quality Audit
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Every planted anomaly in <span className="font-mono text-xs">orders.csv</span>, how many rows it affected, why naive cleaning breaks the numbers, and the exact before/after counts.
        </p>
      </div>

      {/* Key Audit Figures */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatBox label="Raw Rows Loaded" value={fmtInt(dq.raw_rows)} sub="Aug 3 – Nov 22, 2026" />
        <StatBox label="Clean Delivered Orders" value={fmtInt(dq.cleaned_delivered_all_weeks)} sub={`${fmtPct((dq.cleaned_delivered_all_weeks / dq.raw_rows) * 100, 1)} of raw rows`} />
        <StatBox label="UTC Rows Converted" value={fmtInt(dq.raw_utc_rows)} sub={`${fmtInt(dq.utc_flipped_night_day_post_launch)} flipped Day↔Night post-launch`} />
        <StatBox label="Duplicates Removed" value={fmtInt(dq.duplicate_rows_removed)} sub={`${fmtInt(dq.cross_format_dups)} hidden cross-format dupes`} />
      </div>

      {/* Cleaning Waterfall */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">Row Count Waterfall</h2>
          <p className="mb-4 text-xs text-slate-500">
            Progression from 340,249 raw CSV rows to 316,981 cleaned delivered orders
          </p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[300000, 345000]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(v: unknown) => [fmtInt(Number(v)), 'Rows']}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={idx === chartData.length - 1 ? '#059669' : idx === 0 ? '#64748B' : '#3730A3'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Y-axis starts at 300,000 to show each cleaning step clearly.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-6">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Before & After Reconciliation</h2>
            <p className="text-xs text-slate-500">Exact row delta at every cleaning step</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Stage</th>
                  <th className="px-3 py-2.5 text-right font-medium">Rows</th>
                  <th className="px-5 py-2.5 text-right font-medium">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dq.waterfall.map((w) => (
                  <tr key={w.stage}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{w.stage}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{w.note}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-medium text-slate-900 align-top">
                      {fmtInt(w.count)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-red-700 align-top">
                      {w.delta === 0 ? '—' : fmtInt(w.delta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Issues Register */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Complete Issue Register & Fixes</h2>
          <p className="text-xs text-slate-500">
            All 7 data quality & modeling hazards identified across orders, stores, and timestamps
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Issue</th>
                <th className="px-3 py-2.5 text-right font-medium">Affected</th>
                <th className="px-3 py-2.5 font-medium">Severity</th>
                <th className="px-3 py-2.5 font-medium">Business Impact</th>
                <th className="px-5 py-2.5 font-medium">Fix Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dq.issues.map((it) => (
                <tr key={it.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">{it.issue}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {fmtInt(it.rows_affected)}
                  </td>
                  <td
                    className={`px-3 py-3 font-medium whitespace-nowrap ${
                      it.severity === 'Critical'
                        ? 'text-red-700'
                        : it.severity === 'High'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {it.severity}
                  </td>
                  <td className="px-3 py-3 text-slate-600 leading-relaxed">{it.why_it_matters}</td>
                  <td className="px-5 py-3 text-slate-700 leading-relaxed">{it.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* City Spelling Normalization & UTC Impact */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">City Spelling Normalization (13 Variants → 4 Cities)</h2>
            <p className="text-xs text-slate-500">
              {fmtInt(dq.dirty_city_rows)} raw rows had non-canonical spellings or trailing spaces; 0 mismatches against stores.csv after mapping.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-2 font-medium">Raw Value</th>
                  <th className="px-3 py-2 font-medium">Mapped Canonical</th>
                  <th className="px-3 py-2 text-right font-medium">Raw Rows</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dq.city_spellings.map((cs) => (
                  <tr key={cs.raw}>
                    <td className="px-5 py-2 font-mono text-slate-800">&quot;{cs.raw}&quot;</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{cs.canonical}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">{fmtInt(cs.rows)}</td>
                    <td className={`px-5 py-2 ${cs.was_dirty ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
                      {cs.was_dirty ? 'Normalized' : 'Clean'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Why UTC vs IST Breaks the Midnight Window</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every <span className="font-mono text-xs">legacy_pos</span> row ({fmtInt(dq.raw_utc_rows)} raw rows, 30.0% of the file) is stamped in UTC ending in <span className="font-mono text-xs">Z</span>, while <span className="font-mono text-xs">app</span> rows are already in IST (+05:30).
            </p>
            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-600">Orders shifted across midnight date</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900">{fmtInt(dq.utc_shifted_across_midnight)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-600">Orders flipping Day ↔ Night (all 16 wks)</dt>
                <dd className="font-mono font-medium tabular-nums text-red-700">{fmtInt(dq.utc_flipped_night_day_all)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-600">Orders flipping Day ↔ Night (post-launch)</dt>
                <dd className="font-mono font-medium tabular-nums text-red-700">{fmtInt(dq.utc_flipped_night_day_post_launch)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-600">Refund rows linked via &quot;-R&quot; strip</dt>
                <dd className="font-mono font-medium tabular-nums text-emerald-700">
                  {fmtInt(dq.refund_rows_matched)} / {fmtInt(dq.refund_rows_after_dedup)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Hidden Cross-Format Duplicates</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Running <span className="font-mono text-xs">df.drop_duplicates()</span> only catches <strong>{fmtInt(dq.exact_full_row_dups)}</strong> identical rows. The other <strong>{fmtInt(dq.cross_format_dups)}</strong> duplicates share the same <span className="font-mono text-xs">order_id</span> (and identical financial fields) but differ in <span className="font-mono text-xs">source_system</span>, timestamp format, or city spelling.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
              <div>
                <div className="text-slate-500">DELIVERED</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {fmtInt(dq.dup_breakdown_by_status.DELIVERED || 0)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">REFUNDED</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {fmtInt(dq.dup_breakdown_by_status.REFUNDED || 0)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">CANCELLED</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {fmtInt(dq.dup_breakdown_by_status.CANCELLED || 0)}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string; sub: string }> = ({ label, value, sub }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <p className="text-[11px] font-medium text-slate-500">{label}</p>
    <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900">{value}</p>
    <p className="mt-1 text-[11px] text-slate-500">{sub}</p>
  </div>
);
