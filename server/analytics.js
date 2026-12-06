// Read-only analytics over the Store. All inputs are validated by the caller.
import {monthLabel, BASE_YEAR} from './store.js';
import {TOWN_CENTROIDS} from '../shared/towns.js';

function median(arr) {
  if (!arr.length) return null;
  const a = Float64Array.from(arr).sort();
  const mid = a.length >> 1;
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}
const round = (v, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

function rows(s, {town = -1, ft = -1, from = 0, to = Infinity} = {}) {
  const out = [];
  for (let i = 0; i < s.n; i++) {
    if (town >= 0 && s.town[i] !== town) continue;
    if (ft >= 0 && s.ft[i] !== ft) continue;
    if (s.m[i] < from || s.m[i] > to) continue;
    out.push(i);
  }
  return out;
}
const psm = (s, i) => s.price[i] / s.area[i];

function stats(s, ids) {
  return {
    count: ids.length,
    medianPrice: round(median(ids.map(i => s.price[i]))),
    medianPsm: round(median(ids.map(i => psm(s, i)))),
    medianArea: round(median(ids.map(i => s.area[i])), 1),
  };
}

export function meta(s) {
  return {
    ...s.meta,
    rows: s.n,
    firstMonth: monthLabel(s.minMonth),
    lastMonth: monthLabel(s.maxMonth),
    towns: [...s.dict.towns].sort(),
    flatTypes: [...s.dict.flatTypes].sort(),
    models: [...s.dict.models].sort(),
  };
}

/** Per-town median $/sqm over the latest 12 months (for the map + ranking). */
export function towns(s, {ft}) {
  const to = s.maxMonth, from = to - 11;
  const prevFrom = from - 12, prevTo = to - 12;
  return s.dict.towns.map((name, t) => {
    const cur = stats(s, rows(s, {town: t, ft, from, to}));
    const prev = stats(s, rows(s, {town: t, ft, from: prevFrom, to: prevTo}));
    return {
      town: name,
      latLng: TOWN_CENTROIDS[name] ?? null,
      ...cur,
      yoyPsm: cur.medianPsm && prev.medianPsm ? round((cur.medianPsm / prev.medianPsm - 1) * 100, 1) : null,
    };
  }).sort((a, b) => (b.medianPsm ?? 0) - (a.medianPsm ?? 0));
}

export function trend(s, {town, ft}) {
  const byMonth = new Map();
  for (const i of rows(s, {town, ft})) {
    let list = byMonth.get(s.m[i]);
    if (!list) byMonth.set(s.m[i], (list = []));
    list.push(i);
  }
  const out = [];
  for (let m = s.minMonth; m <= s.maxMonth; m++) {
    const ids = byMonth.get(m) ?? [];
    out.push({month: monthLabel(m), ...stats(s, ids)});
  }
  return out;
}

export function summary(s, {town, ft}) {
  const to = s.maxMonth;
  const cur = rows(s, {town, ft, from: to - 11, to});
  const prev = rows(s, {town, ft, from: to - 23, to: to - 12});
  const c = stats(s, cur), p = stats(s, prev);
  const prices = cur.map(i => s.price[i]).sort((a, b) => a - b);
  let top = null;
  for (const i of cur) if (top === null || s.price[i] > s.price[top]) top = i;
  return {
    period: {from: monthLabel(Math.max(s.minMonth, to - 11)), to: monthLabel(to)},
    ...c,
    yoyPrice: c.medianPrice && p.medianPrice ? round((c.medianPrice / p.medianPrice - 1) * 100, 1) : null,
    p25: prices.length ? prices[Math.floor(prices.length * 0.25)] : null,
    p75: prices.length ? prices[Math.floor(prices.length * 0.75)] : null,
    highest: top === null ? null : sale(s, top),
  };
}

function sale(s, i) {
  const [block, street, t] = s.dict.addrs[s.addr[i]];
  return {
    blockId: s.addr[i],
    month: monthLabel(s.m[i]),
    town: s.dict.towns[t],
    block,
    street,
    flatType: s.dict.flatTypes[s.ft[i]],
    storey: `${String(s.sLo[i]).padStart(2, '0')} to ${String(s.sHi[i]).padStart(2, '0')}`,
    storeyMid: (s.sLo[i] + s.sHi[i]) / 2,
    area: round(s.area[i], 1),
    model: s.dict.models[s.model[i]],
    leaseStart: s.leaseStart[i],
    remainingYears: round(s.remMo[i] / 12, 1),
    price: s.price[i],
    psm: round(psm(s, i)),
  };
}

// ---------- simple least squares, used by estimator + forecast ----------
function ols(X, y) {
  const k = X[0].length;
  const A = Array.from({length: k}, () => new Float64Array(k + 1));
  for (let r = 0; r < X.length; r++) {
    for (let a = 0; a < k; a++) {
      for (let b = 0; b < k; b++) A[a][b] += X[r][a] * X[r][b];
      A[a][k] += X[r][a] * y[r];
    }
  }
  for (let a = 0; a < k; a++) A[a][a] += 1e-6; // ridge for stability
  for (let col = 0; col < k; col++) {
    let piv = col;
    for (let r = col + 1; r < k; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let c = col; c <= k; c++) A[r][c] -= f * A[col][c];
    }
  }
  const beta = A.map((row, i) => row[k] / row[i]);
  let sse = 0;
  for (let r = 0; r < X.length; r++) {
    const pred = X[r].reduce((acc, x, j) => acc + x * beta[j], 0);
    sse += (y[r] - pred) ** 2;
  }
  return {beta, sd: Math.sqrt(sse / Math.max(1, X.length - k))};
}

/**
 * Fair price estimate: log($/sqm) regressed on storey, remaining lease and
 * month, using the latest 24 months of sales of the same town + flat type.
 * A predictive model only, not a valuation.
 */
export function estimate(s, {town, ft, area, storey, remainingYears}) {
  const to = s.maxMonth;
  let ids = rows(s, {town, ft, from: to - 23, to});
  let scope = town >= 0 ? 'same town and flat type' : 'same flat type, all towns';
  if (ids.length < 40) {
    ids = rows(s, {ft, from: to - 23, to});
    scope = 'flat type across all towns (too few sales in this town)';
  }
  if (ids.length < 20) return {ok: false, message: 'Not enough recent sales to estimate.'};
  const feat = i => [1, (s.sLo[i] + s.sHi[i]) / 2, s.remMo[i] / 12, s.m[i] - to];
  const {beta, sd} = ols(ids.map(feat), ids.map(i => Math.log(psm(s, i))));
  const x = [1, storey, remainingYears, 0];
  const logPsm = x.reduce((a, v, j) => a + v * beta[j], 0);
  const mid = Math.exp(logPsm) * area;
  const z = 1.2816; // 80% band
  return {
    ok: true,
    estimate: Math.round(mid / 1000) * 1000,
    low: Math.round((Math.exp(logPsm - z * sd) * area) / 1000) * 1000,
    high: Math.round((Math.exp(logPsm + z * sd) * area) / 1000) * 1000,
    psm: round(Math.exp(logPsm)),
    comparables: ids.length,
    scope,
    perFloorPct: round((Math.exp(beta[1]) - 1) * 100, 2),
    perLeaseYearPct: round((Math.exp(beta[2]) - 1) * 100, 2),
  };
}

/** Linear trend on log median $/sqm (last 36 months), projected forward. */
export function forecast(s, {town, ft, months = 12}) {
  const series = trend(s, {town, ft}).slice(-36).filter(p => p.medianPsm && p.count >= 3);
  if (series.length < 12) return {ok: false, message: 'Not enough monthly data to project a trend.', history: series};
  const X = series.map((_, i) => [1, i]);
  const {beta, sd} = ols(X, series.map(p => Math.log(p.medianPsm)));
  const last = s.maxMonth;
  const out = [];
  for (let h = 1; h <= months; h++) {
    const x = series.length - 1 + h;
    const mu = beta[0] + beta[1] * x;
    const band = 1.2816 * sd * Math.sqrt(1 + h / series.length);
    out.push({month: monthLabel(last + h), medianPsm: round(Math.exp(mu)), low: round(Math.exp(mu - band)), high: round(Math.exp(mu + band))});
  }
  return {ok: true, annualGrowthPct: round((Math.exp(beta[1] * 12) - 1) * 100, 1), history: series, forecast: out};
}

/** Median $/sqm by remaining-lease band (5-year steps). */
export function lease(s, {town, ft}) {
  const to = s.maxMonth;
  let ids = rows(s, {town, ft, from: to - 35, to});
  let scope = 'this town and flat type, last 3 years';
  if (ids.length < 60) {
    ids = rows(s, {ft, from: to - 35, to});
    scope = 'this flat type across all towns, last 3 years';
  }
  const bands = new Map();
  for (const i of ids) {
    const y = Math.floor(s.remMo[i] / 12 / 5) * 5;
    let list = bands.get(y);
    if (!list) bands.set(y, (list = []));
    list.push(i);
  }
  const out = [...bands.entries()]
    .filter(([, l]) => l.length >= 5)
    .sort((a, b) => a[0] - b[0])
    .map(([from, l]) => ({from, to: from + 4, label: `${from}–${from + 4} yrs`, ...stats(s, l)}));
  return {scope, bands: out};
}

/** Monthly volume + month×year heatmap + per-town ranking. */
export function insights(s, {town, ft}) {
  const counts = new Map();
  for (const i of rows(s, {town, ft})) counts.set(s.m[i], (counts.get(s.m[i]) ?? 0) + 1);
  const volume = [];
  for (let m = s.minMonth; m <= s.maxMonth; m++) volume.push({month: monthLabel(m), count: counts.get(m) ?? 0});
  const years = [];
  for (let y = BASE_YEAR + Math.floor(s.minMonth / 12); y <= BASE_YEAR + Math.floor(s.maxMonth / 12); y++) {
    years.push({year: y, months: Array.from({length: 12}, (_, k) => {
      const m = (y - BASE_YEAR) * 12 + k;
      return m < s.minMonth || m > s.maxMonth ? null : counts.get(m) ?? 0;
    })});
  }
  return {volume, heatmap: years, ranking: towns(s, {ft})};
}

// ---------------------------- blocks ----------------------------
export function searchBlocks(s, {q, town, limit = 20}) {
  const needle = q.toUpperCase();
  const out = [];
  for (let a = 0; a < s.dict.addrs.length && out.length < limit * 5; a++) {
    const [block, street, t] = s.dict.addrs[a];
    if (town >= 0 && t !== town) continue;
    const label = `${block} ${street}`;
    if (!label.includes(needle)) continue;
    out.push({id: a, block, street, town: s.dict.towns[t], sales: s.rowsByAddr.get(a)?.length ?? 0, startsWith: label.startsWith(needle)});
  }
  return out.sort((x, y) => Number(y.startsWith) - Number(x.startsWith) || y.sales - x.sales).slice(0, limit).map(({startsWith, ...r}) => r);
}

function blockNum(b) {
  const n = Number.parseInt(b, 10);
  return Number.isFinite(n) ? n : null;
}

export function block(s, {id, ft}) {
  const addr = s.dict.addrs[id];
  if (!addr) return null;
  const [blockNo, street, t] = addr;
  const all = (s.rowsByAddr.get(id) ?? []).filter(i => ft < 0 || s.ft[i] === ft);
  const sales = all.map(i => sale(s, i)).sort((a, b) => (a.month < b.month ? 1 : -1));
  // Storey premium: median $/sqm per storey range vs the block's lowest range.
  const byStorey = new Map();
  for (const i of all) {
    const k = s.sLo[i];
    let l = byStorey.get(k);
    if (!l) byStorey.set(k, (l = []));
    l.push(psm(s, i));
  }
  const storeys = [...byStorey.entries()].sort((a, b) => a[0] - b[0]).map(([lo, l]) => ({
    storey: `${String(lo).padStart(2, '0')}–${String(lo + 2).padStart(2, '0')}`, medianPsm: round(median(l)), count: l.length,
  }));
  const base = storeys[0]?.medianPsm;
  storeys.forEach(x => (x.premiumPct = base ? round((x.medianPsm / base - 1) * 100, 1) : null));
  // Nearby: same street first, then same town with the closest block number.
  // (The dataset has no coordinates, so "nearby" is by address.)
  const me = blockNum(blockNo);
  const nearby = [];
  for (let a = 0; a < s.dict.addrs.length; a++) {
    if (a === id) continue;
    const [b2, st2, t2] = s.dict.addrs[a];
    if (t2 !== t) continue;
    const n2 = blockNum(b2);
    const sameStreet = st2 === street;
    const dist = me != null && n2 != null ? Math.abs(n2 - me) : 999;
    if (!sameStreet && dist > 20) continue;
    const ids = (s.rowsByAddr.get(a) ?? []).filter(i => (ft < 0 || s.ft[i] === ft) && s.m[i] > s.maxMonth - 24);
    if (!ids.length) continue;
    nearby.push({id: a, block: b2, street: st2, score: (sameStreet ? 0 : 100) + dist, sales: ids.length, medianPrice: round(median(ids.map(i => s.price[i]))), medianPsm: round(median(ids.map(i => psm(s, i))))});
  }
  nearby.sort((a, b) => a.score - b.score);
  return {
    id, block: blockNo, street, town: s.dict.towns[t],
    leaseStart: all.length ? s.leaseStart[all[0]] : null,
    stats: stats(s, all),
    sales: sales.slice(0, 500),
    storeys,
    nearby: nearby.slice(0, 8).map(({score, ...r}) => r),
  };
}

/** Counts and medians per flat type and flat model, for the Flat Guide. */
export function flatGuide(s) {
  const to = s.maxMonth;
  const key = (a, b) => `${a}|${b}`;
  const types = new Map(), models = new Map();
  for (let i = 0; i < s.n; i++) {
    if (s.m[i] < to - 35) continue;
    const ft = s.dict.flatTypes[s.ft[i]], md = s.dict.models[s.model[i]];
    for (const [map, k] of [[types, ft], [models, md]]) {
      let l = map.get(k);
      if (!l) map.set(k, (l = []));
      l.push(i);
    }
    void key;
  }
  const pack = map => Object.fromEntries([...map.entries()].map(([k, ids]) => [k, stats(s, ids)]));
  return {period: `${monthLabel(Math.max(s.minMonth, to - 35))} to ${monthLabel(to)}`, flatTypes: pack(types), models: pack(models)};
}

// ----------------------- dashboard (v2) -----------------------
const clampRange = (s, from, to) => {
  const f = Math.max(s.minMonth, from ?? s.minMonth);
  const t = Math.min(s.maxMonth, to ?? s.maxMonth);
  return f <= t ? [f, t] : [t, t];
};
const change = (a, b) => (a && b ? round((a / b - 1) * 100, 1) : null);

/** Everything the Overview cards need, for one town / flat type / date range. */
export function dashboard(s, {town, ft, from, to}) {
  [from, to] = clampRange(s, from, to);
  const len = to - from + 1;
  const ids = rows(s, {town, ft, from, to});
  const prevIds = rows(s, {town, ft, from: from - len, to: from - 1});
  const cur = stats(s, ids), prev = stats(s, prevIds);

  const byMonth = new Map();
  for (const i of ids) {
    let l = byMonth.get(s.m[i]);
    if (!l) byMonth.set(s.m[i], (l = []));
    l.push(i);
  }
  const monthly = [];
  for (let m = from; m <= to; m++) monthly.push({month: monthLabel(m), ...stats(s, byMonth.get(m) ?? [])});

  // Town comparison ignores the town filter (it compares towns).
  const townRows = s.dict.towns.map((name, t) => {
    const c = stats(s, rows(s, {town: t, ft, from, to}));
    const p = stats(s, rows(s, {town: t, ft, from: from - len, to: from - 1}));
    return {town: name, latLng: TOWN_CENTROIDS[name] ?? null, ...c, changePsm: change(c.medianPsm, p.medianPsm), changePrice: change(c.medianPrice, p.medianPrice)};
  }).filter(r => r.count > 0).sort((a, b) => (b.medianPsm ?? 0) - (a.medianPsm ?? 0));

  // Flat-type mix ignores the flat-type filter (it shows the mix).
  const ftCounts = new Map();
  for (const i of rows(s, {town, from, to})) ftCounts.set(s.ft[i], (ftCounts.get(s.ft[i]) ?? 0) + 1);
  const flatTypes = [...ftCounts.entries()].map(([f, count]) => ({flatType: s.dict.flatTypes[f], count})).sort((a, b) => b.count - a.count);

  return {
    range: {from: monthLabel(from), to: monthLabel(to), months: len},
    prevRange: from - len >= s.minMonth ? {from: monthLabel(from - len), to: monthLabel(from - 1)} : null,
    kpi: {...cur, prevMedianPrice: prev.medianPrice, prevMedianPsm: prev.medianPsm, changePrice: change(cur.medianPrice, prev.medianPrice), changePsm: change(cur.medianPsm, prev.medianPsm)},
    monthly,
    towns: townRows,
    flatTypes,
  };
}

/**
 * Town-level price map. For every month, each town's median price, median
 * $/sqm and sales count over the 12 months ending that month. Sent in one
 * response so the time slider never waits on the network.
 */
export function priceMap(s, {ft}) {
  const months = [];
  for (let m = s.minMonth; m <= s.maxMonth; m++) months.push(monthLabel(m));
  const towns = s.dict.towns.map((name, t) => {
    const price = new Map(), unit = new Map();
    for (const i of rows(s, {town: t, ft})) {
      if (!price.has(s.m[i])) price.set(s.m[i], []), unit.set(s.m[i], []);
      price.get(s.m[i]).push(s.price[i]);
      unit.get(s.m[i]).push(psm(s, i));
    }
    const p = [], u = [], c = [];
    for (let m = s.minMonth; m <= s.maxMonth; m++) {
      const wp = [], wu = [];
      for (let k = Math.max(s.minMonth, m - 11); k <= m; k++) {
        const a = price.get(k);
        if (a) wp.push(...a), wu.push(...unit.get(k));
      }
      p.push(wp.length >= 5 ? round(median(wp)) : null);
      u.push(wp.length >= 5 ? round(median(wu)) : null);
      c.push(wp.length);
    }
    return {town: name, latLng: TOWN_CENTROIDS[name] ?? null, price: p, psm: u, count: c};
  }).filter(t => t.latLng && t.count.some(Boolean));
  // "Since 2017" compares with the window ending Dec 2017 (all of 2017).
  return {months, baselineIndex: Math.min(months.length - 1, 11 - s.minMonth), towns};
}

/** Detail for one town over the 12 months ending at `month`. */
export function townDetail(s, {town, ft, month}) {
  const to = Math.min(s.maxMonth, Math.max(s.minMonth, month ?? s.maxMonth));
  const from = Math.max(s.minMonth, to - 11);
  const ids = rows(s, {town, ft, from, to});
  const prev = stats(s, rows(s, {town, ft, from: to - 23, to: to - 12}));
  const base = stats(s, rows(s, {town, ft, from: 0, to: 11}));
  const cur = stats(s, ids);
  const ftMap = new Map();
  for (const i of rows(s, {town, from, to})) {
    let l = ftMap.get(s.ft[i]);
    if (!l) ftMap.set(s.ft[i], (l = []));
    l.push(i);
  }
  const blocks = new Map();
  for (const i of ids) {
    let l = blocks.get(s.addr[i]);
    if (!l) blocks.set(s.addr[i], (l = []));
    l.push(i);
  }
  const topBlocks = [...blocks.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([a, l]) => {
    const [block, street] = s.dict.addrs[a];
    return {id: a, block, street, sales: l.length, medianPrice: round(median(l.map(i => s.price[i])))};
  });
  return {
    town: s.dict.towns[town],
    window: {from: monthLabel(from), to: monthLabel(to)},
    ...cur,
    changeYear: change(cur.medianPrice, prev.medianPrice),
    changeSince2017: change(cur.medianPrice, base.medianPrice),
    flatTypes: [...ftMap.entries()].map(([f, l]) => ({flatType: s.dict.flatTypes[f], ...stats(s, l)})).sort((a, b) => b.count - a.count),
    topBlocks,
  };
}

const SORTS = {
  month: (s, i) => s.m[i],
  price: (s, i) => s.price[i],
  area: (s, i) => s.area[i],
  lease: (s, i) => s.remMo[i],
  psm: (s, i) => psm(s, i),
  town: (s, i) => s.dict.towns[s.town[i]],
  flatType: (s, i) => s.dict.flatTypes[s.ft[i]],
};
export const TRANSACTION_SORTS = Object.keys(SORTS);

/** Paged, sorted transactions for the table. */
export function transactions(s, {town, ft, from, to, sort = 'month', dir = 'desc', page = 1, pageSize = 10, maxRows = 1000}) {
  [from, to] = clampRange(s, from, to);
  const ids = rows(s, {town, ft, from, to});
  const sign = dir === 'asc' ? 1 : -1;
  const key = SORTS[sort];
  ids.sort((a, b) => {
    const x = key(s, a), y = key(s, b);
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return c !== 0 ? sign * c : s.m[b] - s.m[a];
  });
  // Only the first `maxRows` matches can be paged through, so the table can't
  // be walked page by page to copy the whole dataset. Narrower filters (a
  // town, a flat type, a shorter date range) reach any sale.
  const browsable = Math.min(ids.length, maxRows);
  const pages = Math.max(1, Math.ceil(browsable / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  const end = Math.min(p * pageSize, browsable);
  return {total: ids.length, browsable, isCapped: ids.length > maxRows, page: p, pages, pageSize, rows: ids.slice((p - 1) * pageSize, end).map(i => sale(s, i))};
}
