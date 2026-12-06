import {useEffect, useState} from 'react';

export type Stats = {count: number; medianPrice: number | null; medianPsm: number | null; medianArea: number | null};
export type Meta = {
  isDemo: boolean;
  source: string;
  fetchedAt: string;
  sourceLastUpdatedAt: string | null;
  rows: number;
  firstMonth: string;
  lastMonth: string;
  towns: string[];
  flatTypes: string[];
  models: string[];
  lastCheck: {at: string | null; result: string | null; error: string | null};
};
export type TownRow = Stats & {town: string; latLng: [number, number] | null; yoyPsm: number | null};
export type TrendPoint = Stats & {month: string};
export type Sale = {
  month: string; town: string; block: string; street: string; flatType: string; storey: string; storeyMid: number;
  area: number; model: string; leaseStart: number; remainingYears: number; price: number; psm: number;
};
export type Summary = Stats & {
  period: {from: string; to: string}; yoyPrice: number | null; p25: number | null; p75: number | null; highest: Sale | null;
};
export type Estimate =
  | {ok: true; estimate: number; low: number; high: number; psm: number; comparables: number; scope: string; perFloorPct: number; perLeaseYearPct: number}
  | {ok: false; message: string};
export type Forecast =
  | {ok: true; annualGrowthPct: number; history: TrendPoint[]; forecast: {month: string; medianPsm: number; low: number; high: number}[]}
  | {ok: false; message: string; history: TrendPoint[]};
export type LeaseBands = {scope: string; bands: (Stats & {from: number; to: number; label: string})[]};
export type Insights = {volume: {month: string; count: number}[]; heatmap: {year: number; months: (number | null)[]}[]; ranking: TownRow[]};
export type BlockHit = {id: number; block: string; street: string; town: string; sales: number};
export type BlockDetail = {
  id: number; block: string; street: string; town: string; leaseStart: number | null; stats: Stats; sales: Sale[];
  storeys: {storey: string; medianPsm: number; count: number; premiumPct: number | null}[];
  nearby: {id: number; block: string; street: string; sales: number; medianPrice: number; medianPsm: number}[];
};
export type FlatGuideStats = {period: string; flatTypes: Record<string, Stats>; models: Record<string, Stats>};

export function apiUrl(path: string, params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const s = qs.toString();
  return `/api/${path}${s ? `?${s}` : ''}`;
}

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  // X-Requested-With is required by the server (server/protect.js): the data
  // API only answers this site's own pages.
  const res = await fetch(url, {signal, credentials: 'same-origin', headers: {Accept: 'application/json', 'X-Requested-With': 'HDBInsights'}});
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) window.dispatchEvent(new Event('hdb:signed-out'));
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
  return body as T;
}

/** Fetches JSON when url changes. url=null skips the request. */
export function useApi<T>(url: string | null) {
  const [state, setState] = useState<{data: T | null; error: string | null; isLoading: boolean}>({data: null, error: null, isLoading: !!url});
  useEffect(() => {
    if (!url) {
      setState({data: null, error: null, isLoading: false});
      return;
    }
    const ctrl = new AbortController();
    setState(s => ({...s, isLoading: true, error: null}));
    getJson<T>(url, ctrl.signal)
      .then(data => setState({data, error: null, isLoading: false}))
      .catch(e => {
        if (!ctrl.signal.aborted) setState({data: null, error: e.message, isLoading: false});
      });
    return () => ctrl.abort();
  }, [url]);
  return state;
}

export const sgd = (v: number | null | undefined) =>
  v == null ? '–' : v.toLocaleString('en-SG', {style: 'currency', currency: 'SGD', maximumFractionDigits: 0});
export const sgdK = (v: number | null | undefined) =>
  v == null ? '–' : v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : `$${Math.round(v / 1000)}k`;
export const num = (v: number | null | undefined) => (v == null ? '–' : v.toLocaleString('en-SG'));
export const pct = (v: number | null | undefined) => (v == null ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);
export function monthName(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-SG', {month: 'short', year: 'numeric'});
}
export const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s/-])([a-z])/g, (_, p, c) => p + c.toUpperCase());

// ---- dashboard v2 ----
export type DashTown = Stats & {town: string; latLng: [number, number] | null; changePsm: number | null; changePrice: number | null};
export type Dashboard = {
  range: {from: string; to: string; months: number};
  prevRange: {from: string; to: string} | null;
  kpi: Stats & {prevMedianPrice: number | null; prevMedianPsm: number | null; changePrice: number | null; changePsm: number | null};
  monthly: TrendPoint[];
  towns: DashTown[];
  flatTypes: {flatType: string; count: number}[];
  /** Set when a visitor who isn't signed in gets the free preview. */
  isPreview?: boolean;
};
export type PriceMapData = {
  months: string[];
  baselineIndex: number;
  towns: {town: string; latLng: [number, number]; price: (number | null)[]; psm: (number | null)[]; count: number[]}[];
};
export type TownDetail = Stats & {
  town: string;
  window: {from: string; to: string};
  changeYear: number | null;
  changeSince2017: number | null;
  flatTypes: (Stats & {flatType: string})[];
  topBlocks: {id: number; block: string; street: string; sales: number; medianPrice: number}[];
  isPreview?: boolean;
};
export type SaleRow = Sale & {blockId: number};
export type TransactionsPage = {total: number; browsable?: number; isCapped?: boolean; page: number; pages: number; pageSize: number; rows: SaleRow[]};
export const monthLong = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-SG', {month: 'long', year: 'numeric'});
};
export const sqm = (v: number | null | undefined) => (v == null ? '–' : `${v.toLocaleString('en-SG', {maximumFractionDigits: 1})} m²`);
