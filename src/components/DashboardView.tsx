import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ComposedChart,
  Line,
  Cell,
} from 'recharts';
import { ArrowUpDown, RotateCcw } from 'lucide-react';
import type {
  CityName,
  ExpGroupFilter,
  HourBandFilter,
  ZipptoDataset,
} from '../types/zippto';
import {
  fmtCompactInr,
  fmtInr,
  fmtInt,
  fmtPct,
  fmtSignedInr,
} from '../utils/format';

interface DashboardViewProps {
  data: ZipptoDataset;
}

type WeekScope = 'post' | 'all' | 'pre' | string;
type StoreSortKey = 'night_cm_per_order' | 'orders_per_store_night' | 'night_orders' | 'night_on_time_pct' | 'day_cm_per_order';

export const DashboardView: React.FC<DashboardViewProps> = ({ data }) => {
  const [city, setCity] = useState<'All' | CityName>('All');
  const [band, setBand] = useState<HourBandFilter>('all');
  const [weekScope, setWeekScope] = useState<WeekScope>('post');
  const [expGroup, setExpGroup] = useState<ExpGroupFilter>('All');
  const [onlyNightStores, setOnlyNightStores] = useState(true);
  const [storeSort, setStoreSort] = useState<StoreSortKey>('night_cm_per_order');
  const [storeAsc, setStoreAsc] = useState(true);

  const selectedWeeks = useMemo(() => {
    if (weekScope === 'post') return new Set([9, 10, 11, 12, 13, 14, 15, 16]);
    if (weekScope === 'pre') return new Set([1, 2, 3, 4, 5, 6, 7, 8]);
    if (weekScope === 'all') return new Set(Array.from({ length: 16 }, (_, i) => i + 1));
    return new Set([Number(weekScope)]);
  }, [weekScope]);

  const filteredCube = useMemo(() => {
    return data.cube.filter((r) => {
      if (city !== 'All' && r.c !== city) return false;
      if (band !== 'all' && r.b !== band) return false;
      if (!selectedWeeks.has(r.w)) return false;
      if (expGroup !== 'All' && r.g !== expGroup) return false;
      return true;
    });
  }, [data.cube, city, band, selectedWeeks, expGroup]);

  // Fixed night store cost allocation for filtered slice
  const fixedNightStoreCost = useMemo(() => {
    if (band === 'day') return 0;
    const postWeeksCount = Array.from(selectedWeeks).filter((w) => w >= 9).length;
    if (postWeeksCount === 0) return 0;
    const nightStoresCount = city === 'All' ? 16 : 4;
    const groupScale = expGroup === 'All' ? 1 : expGroup === 'free_delivery' ? 21098 / 42000 : 20902 / 42000;
    return nightStoresCount * (postWeeksCount * 7) * 2300 * groupScale;
  }, [city, band, selectedWeeks, expGroup]);

  const kpis = useMemo(() => {
    let orders = 0;
    let gmv = 0;
    let refund = 0;
    let onTime = 0;
    let cmPre = 0;
    let nightOrders = 0;
    let uniqueSum = 0;
    let repeatSum = 0;

    for (const r of filteredCube) {
      orders += r.o;
      gmv += r.gmv;
      refund += r.ref;
      onTime += r.ot;
      cmPre += r.cmp;
      if (r.b === 'night') nightOrders += r.o;
      uniqueSum += r.uc;
      repeatSum += r.r2;
    }

    // Use exact deduplicated customer repeat rate when post-launch full window is selected
    let repeatRate = uniqueSum > 0 ? (repeatSum / uniqueSum) * 100 : 0;
    if (weekScope === 'post') {
      const lookupKey = `${city}|${band}|${expGroup}`;
      const exact = data.exact_repeat_lookup[lookupKey];
      if (exact && exact.u > 0) {
        repeatRate = (exact.r2 / exact.u) * 100;
      }
    }

    const totalCm = cmPre - (band === 'day' ? 0 : fixedNightStoreCost);
    const cmPerOrder = orders > 0 ? totalCm / orders : 0;
    const aov = orders > 0 ? gmv / orders : 0;
    const onTimePct = orders > 0 ? (onTime / orders) * 100 : 0;
    const netGmv = gmv - refund;
    const refundRate = gmv > 0 ? (refund / gmv) * 100 : 0;
    const nightShare = orders > 0 ? (nightOrders / orders) * 100 : 0;

    return {
      orders,
      gmv,
      netGmv,
      aov,
      cmPerOrder,
      totalCm,
      repeatRate,
      onTimePct,
      refundRate,
      nightShare,
    };
  }, [filteredCube, fixedNightStoreCost, band, weekScope, city, expGroup, data.exact_repeat_lookup]);

  const weeklySeries = useMemo(() => {
    const byW: Record<number, { week: string; weekNum: number; night: number; day: number; gmv: number; cmPre: number; orders: number }> = {};
    for (const w of data.meta.weeks) {
      if (!selectedWeeks.has(w.week)) continue;
      byW[w.week] = { week: w.label, weekNum: w.week, night: 0, day: 0, gmv: 0, cmPre: 0, orders: 0 };
    }
    for (const r of filteredCube) {
      const slot = byW[r.w];
      if (!slot) continue;
      if (r.b === 'night') slot.night += r.o;
      else slot.day += r.o;
      slot.gmv += r.gmv;
      slot.cmPre += r.cmp;
      slot.orders += r.o;
    }
    const nightStoresCount = city === 'All' ? 16 : 4;
    const groupScale = expGroup === 'All' ? 1 : expGroup === 'free_delivery' ? 21098 / 42000 : 20902 / 42000;
    return Object.values(byW).map((row) => {
      const storeCost = row.weekNum >= 9 && band !== 'day' ? nightStoresCount * 7 * 2300 * groupScale : 0;
      return {
        ...row,
        cmPerOrder: row.orders > 0 ? Number(((row.cmPre - storeCost) / row.orders).toFixed(2)) : 0,
      };
    });
  }, [data.meta.weeks, selectedWeeks, filteredCube, city, expGroup, band]);

  const cityComparison = useMemo(() => {
    const map: Record<string, { city: string; orders: number; netGmv: number; cmPre: number; nightOrders: number; nightCmPre: number; dayOrders: number; dayCmPre: number }> = {};
    for (const c of data.meta.cities) {
      map[c] = { city: c, orders: 0, netGmv: 0, cmPre: 0, nightOrders: 0, nightCmPre: 0, dayOrders: 0, dayCmPre: 0 };
    }
    // Always show all 4 cities under current week/band/group filters so users can click to cross-filter
    for (const r of data.cube) {
      if (band !== 'all' && r.b !== band) continue;
      if (!selectedWeeks.has(r.w)) continue;
      if (expGroup !== 'All' && r.g !== expGroup) continue;
      const slot = map[r.c];
      slot.orders += r.o;
      slot.netGmv += r.gmv - r.ref;
      slot.cmPre += r.cmp;
      if (r.b === 'night') {
        slot.nightOrders += r.o;
        slot.nightCmPre += r.cmp;
      } else {
        slot.dayOrders += r.o;
        slot.dayCmPre += r.cmp;
      }
    }
    const postWeeksCount = Array.from(selectedWeeks).filter((w) => w >= 9).length;
    const groupScale = expGroup === 'All' ? 1 : expGroup === 'free_delivery' ? 21098 / 42000 : 20902 / 42000;
    const cityStoreCost = postWeeksCount * 7 * 4 * 2300 * groupScale;
    return Object.values(map).map((s) => ({
      city: s.city,
      orders: s.orders,
      netGmvCr: Number((s.netGmv / 1e7).toFixed(3)),
      nightCm: s.nightOrders > 0 ? Number(((s.nightCmPre - cityStoreCost) / s.nightOrders).toFixed(2)) : 0,
      dayCm: s.dayOrders > 0 ? Number((s.dayCmPre / s.dayOrders).toFixed(2)) : 0,
      selectedCm:
        s.orders > 0
          ? Number(((s.cmPre - (band === 'day' ? 0 : cityStoreCost)) / s.orders).toFixed(2))
          : 0,
    }));
  }, [data.cube, data.meta.cities, band, selectedWeeks, expGroup]);

  const hourlySeries = useMemo(() => {
    const slots = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      label: `${String(h).padStart(2, '0')}`,
      band: h < 4 ? 'night' : 'day',
      orders: 0,
      gmv: 0,
      cmPre: 0,
    }));
    for (const r of data.hourly_city) {
      if (city !== 'All' && r.c !== city) continue;
      if (expGroup !== 'All' && r.g !== expGroup) continue;
      const isNight = r.h < 4;
      if (band === 'night' && !isNight) continue;
      if (band === 'day' && isNight) continue;
      slots[r.h].orders += r.o;
      slots[r.h].gmv += r.gmv;
      slots[r.h].cmPre += r.cmp;
    }
    return slots.map((s) => ({
      ...s,
      cmPrePerOrder: s.orders > 0 ? Number((s.cmPre / s.orders).toFixed(2)) : 0,
    }));
  }, [data.hourly_city, city, band, expGroup]);

  const filteredStores = useMemo(() => {
    const rows = data.unit_economics.store_drilldown.filter((s) => {
      if (city !== 'All' && s.city !== city) return false;
      if (onlyNightStores && !s.night_enabled) return false;
      return true;
    });
    return [...rows].sort((a, b) => {
      const av = a[storeSort] ?? -9999;
      const bv = b[storeSort] ?? -9999;
      return storeAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
  }, [data.unit_economics.store_drilldown, city, onlyNightStores, storeSort, storeAsc]);

  const handleSort = (key: StoreSortKey) => {
    if (storeSort === key) setStoreAsc(!storeAsc);
    else {
      setStoreSort(key);
      setStoreAsc(key === 'night_cm_per_order');
    }
  };

  const resetFilters = () => {
    setCity('All');
    setBand('all');
    setWeekScope('post');
    setExpGroup('All');
  };

  const hasActiveFilter = city !== 'All' || band !== 'all' || weekScope !== 'post' || expGroup !== 'All';

  return (
    <div className="space-y-6">
      {/* Page Title & Context */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Part 1 · Core Analysis · Cleaned dataset (316,981 delivered orders across 16 weeks)
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Executive Overview
          </h1>
        </div>
        <p className="text-xs text-slate-500 tabular-nums">
          Night window: 00:00–04:00 IST · Launch: Sep 28, 2026 (W9)
        </p>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* City */}
          <div className="flex items-center gap-2">
            <label htmlFor="f-city" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              City
            </label>
            <select
              id="f-city"
              value={city}
              onChange={(e) => setCity(e.target.value as 'All' | CityName)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Cities (4)</option>
              {data.meta.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Hour Band Segmented Control */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'night', 'day'] as HourBandFilter[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBand(b)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  band === b
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {b === 'all' ? 'All Hours' : b === 'night' ? 'Night (0–4h)' : 'Day (4–24h)'}
              </button>
            ))}
          </div>

          {/* Week Scope */}
          <div className="flex items-center gap-2">
            <label htmlFor="f-week" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Week
            </label>
            <select
              id="f-week"
              value={weekScope}
              onChange={(e) => setWeekScope(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
            >
              <option value="post">Since Launch (W9–W16)</option>
              <option value="all">All 16 Weeks (W1–W16)</option>
              <option value="pre">Pre-Launch (W1–W8)</option>
              {data.meta.weeks.map((w) => (
                <option key={w.week} value={String(w.week)}>
                  {w.label}: {w.range} {w.post ? '(Post)' : '(Pre)'}
                </option>
              ))}
            </select>
          </div>

          {/* Experiment Group */}
          <div className="flex items-center gap-2">
            <label htmlFor="f-grp" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Experiment
            </label>
            <select
              id="f-grp"
              value={expGroup}
              onChange={(e) => setExpGroup(e.target.value as ExpGroupFilter)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Users (42,000)</option>
              <option value="free_delivery">Free Delivery (21,098)</option>
              <option value="control">Control (20,902)</option>
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
        {expGroup !== 'All' && (
          <p className="mt-2.5 text-[11px] text-slate-500">
            Fixed night store cost is allocated proportionally by assigned user share when filtering by experiment group.
          </p>
        )}
      </div>

      {/* 6-KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Delivered Orders"
          value={fmtInt(kpis.orders)}
          sub={band === 'all' ? `${fmtPct(kpis.nightShare, 1)} night share` : band === 'night' ? '00:00–04:00 IST' : '04:00–24:00 IST'}
        />
        <KpiCard
          label="Net GMV"
          value={fmtCompactInr(kpis.netGmv)}
          sub={`Refund rate ${fmtPct(kpis.refundRate, 2)}`}
        />
        <KpiCard
          label="Average Order Value"
          value={fmtInr(kpis.aov)}
          sub={`Gross GMV ${fmtCompactInr(kpis.gmv)}`}
        />
        <KpiCard
          label="Margin / Order"
          value={fmtSignedInr(kpis.cmPerOrder)}
          sub={`Total ${fmtCompactInr(kpis.totalCm)}`}
          tone={kpis.cmPerOrder >= 0 ? 'positive' : 'negative'}
        />
        <KpiCard
          label={weekScope === 'post' ? 'Repeat Rate (≥2)' : 'Avg Weekly Repeat'}
          value={fmtPct(kpis.repeatRate, 2)}
          sub={weekScope === 'post' ? 'Exact cohort dedup' : 'Within cell-week'}
        />
        <KpiCard
          label="On-Time SLA"
          value={fmtPct(kpis.onTimePct, 2)}
          sub="Delivered ≤ promised"
          tone={kpis.onTimePct >= 75 ? 'positive' : 'neutral'}
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Volume & Margin */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Weekly Orders & Contribution Margin
              </h2>
              <p className="text-xs text-slate-500">
                Stacked orders by hour band (bars) with blended CM/order (line)
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
              {weeklySeries.length} {weeklySeries.length === 1 ? 'week' : 'weeks'}
            </span>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weeklySeries} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name?: string | number) => {
                    const num = Number(value);
                    if (name === 'cmPerOrder') return [fmtSignedInr(num), 'CM / Order'];
                    return [fmtInt(num), name === 'night' ? 'Night Orders' : 'Day Orders'];
                  }}
                />
                {weekScope === 'all' && (
                  <ReferenceLine
                    x="W9"
                    yAxisId="left"
                    stroke="#3730A3"
                    strokeDasharray="4 4"
                    label={{ value: 'Launch', position: 'insideTopRight', fill: '#3730A3', fontSize: 11 }}
                  />
                )}
                {band !== 'night' && (
                  <Bar yAxisId="left" dataKey="day" stackId="ord" fill="#CBD5E1" radius={band === 'day' ? [3, 3, 0, 0] : [0, 0, 0, 0]} maxBarSize={36} />
                )}
                {band !== 'day' && (
                  <Bar yAxisId="left" dataKey="night" stackId="ord" fill="#3730A3" radius={[3, 3, 0, 0]} maxBarSize={36} />
                )}
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cmPerOrder"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#059669' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            {band !== 'day' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#3730A3]" /> Night Orders
              </span>
            )}
            {band !== 'night' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#CBD5E1]" /> Day Orders
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-[#059669]" /> CM / Order (₹)
            </span>
          </div>
        </section>

        {/* City Comparison */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {band === 'night' ? 'Night CM / Order by City' : band === 'day' ? 'Day CM / Order by City' : 'CM / Order: Night vs Day'}
              </h2>
              <p className="text-xs text-slate-500">
                Click any city row below to cross-filter the dashboard
              </p>
            </div>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityComparison} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <ReferenceLine y={0} stroke="#64748B" strokeWidth={1} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown, name?: string | number) => [
                    fmtSignedInr(Number(v)),
                    name === 'nightCm' ? 'Night CM/Order' : name === 'dayCm' ? 'Day CM/Order' : 'CM/Order',
                  ]}
                />
                {band === 'all' ? (
                  <>
                    <Bar dataKey="dayCm" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="nightCm" radius={[3, 3, 0, 0]} maxBarSize={32}>
                      {cityComparison.map((entry) => (
                        <Cell key={entry.city} fill={entry.nightCm >= 0 ? '#059669' : '#DC2626'} />
                      ))}
                    </Bar>
                  </>
                ) : (
                  <Bar dataKey="selectedCm" radius={[3, 3, 0, 0]} maxBarSize={44}>
                    {cityComparison.map((entry) => (
                      <Cell key={entry.city} fill={entry.selectedCm >= 0 ? '#059669' : '#DC2626'} />
                    ))}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {data.meta.cities.map((c) => {
              const active = city === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(active ? 'All' : c)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-indigo-700 bg-indigo-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Hourly Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              24-Hour Post-Launch Demand Profile (IST)
            </h2>
            <p className="text-xs text-slate-500">
              Delivered orders by hour for {city === 'All' ? 'all cities' : city} · {expGroup === 'All' ? 'all users' : expGroup} (rider cost peaks at ₹58 from 00:00–03:59 IST)
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {fmtInt(hourlySeries.reduce((acc, s) => acc + s.orders, 0))} post-launch orders
          </span>
        </div>
        <div className="h-[230px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hourlySeries} margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))} />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #E2E8F0',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  fontSize: 12,
                }}
                labelFormatter={(l) => `Hour ${l}:00 IST`}
                formatter={(v: unknown, name?: string | number) => {
                  if (name === 'orders') return [fmtInt(Number(v)), 'Orders'];
                  return [fmtSignedInr(Number(v)), 'Pre-store CM / Order'];
                }}
              />
              <Bar dataKey="orders" radius={[3, 3, 0, 0]} maxBarSize={28}>
                {hourlySeries.map((h) => (
                  <Cell key={h.hour} fill={h.band === 'night' ? '#3730A3' : '#94A3B8'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Store Drill-Down Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Store-Level Drill-Down</h2>
            <p className="text-xs text-slate-500">
              Post-launch performance (W9–W16). Fixed store cost: ₹2,300/night (56 nights = ₹1,28,800 per night store).
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyNightStores}
              onChange={(e) => setOnlyNightStores(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
            />
            Night-enabled stores only (16)
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-medium">Store</th>
                <th className="px-3 py-2.5 font-medium">City</th>
                <th className="px-3 py-2.5 font-medium">Mode</th>
                <SortableTh label="Night Orders" sortKey="night_orders" current={storeSort} asc={storeAsc} onClick={handleSort} />
                <SortableTh label="Orders / Night" sortKey="orders_per_store_night" current={storeSort} asc={storeAsc} onClick={handleSort} />
                <th className="px-3 py-2.5 text-right font-medium">Night AOV</th>
                <SortableTh label="Night SLA" sortKey="night_on_time_pct" current={storeSort} asc={storeAsc} onClick={handleSort} />
                <SortableTh label="Night CM / Ord" sortKey="night_cm_per_order" current={storeSort} asc={storeAsc} onClick={handleSort} />
                <SortableTh label="Day CM / Ord" sortKey="day_cm_per_order" current={storeSort} asc={storeAsc} onClick={handleSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStores.map((s) => (
                <tr key={s.store_id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-2.5 font-mono font-medium text-slate-900">{s.store_id}</td>
                  <td className="px-3 py-2.5 text-slate-700">{s.city}</td>
                  <td className="px-3 py-2.5 text-slate-500">
                    {s.night_enabled ? '24h (Night + Day)' : 'Day only'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {s.night_enabled ? fmtInt(s.night_orders) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {s.night_enabled ? s.orders_per_store_night.toFixed(2) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {s.night_enabled ? fmtInr(s.night_aov) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {s.night_enabled ? fmtPct(s.night_on_time_pct, 1) : '—'}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums ${
                      s.night_cm_per_order === null
                        ? 'text-slate-400'
                        : s.night_cm_per_order >= 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {s.night_cm_per_order === null ? '—' : fmtSignedInr(s.night_cm_per_order)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {fmtSignedInr(s.day_cm_per_order)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone?: 'positive' | 'negative' | 'neutral';
}> = ({ label, value, sub, tone = 'neutral' }) => {
  const valColor =
    tone === 'positive'
      ? 'text-emerald-700'
      : tone === 'negative'
      ? 'text-red-700'
      : 'text-slate-900';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className={`mt-1.5 font-mono text-xl font-semibold tracking-tight tabular-nums ${valColor}`}>
        {value}
      </p>
      <p className="mt-1 text-[11px] text-slate-500 tabular-nums">{sub}</p>
    </div>
  );
};

const SortableTh: React.FC<{
  label: string;
  sortKey: StoreSortKey;
  current: StoreSortKey;
  asc: boolean;
  onClick: (k: StoreSortKey) => void;
}> = ({ label, sortKey, current, onClick }) => (
  <th className="px-3 py-2.5 text-right font-medium">
    <button
      type="button"
      onClick={() => onClick(sortKey)}
      className={`inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap ${
        current === sortKey ? 'text-slate-900' : 'text-slate-600'
      }`}
    >
      {label}
      <ArrowUpDown className="h-3 w-3" />
    </button>
  </th>
);
