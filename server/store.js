// In-memory columnar store for HDB resale transactions, plus load/save.
import fs from 'node:fs/promises';
import path from 'node:path';
import {config} from './config.js';
import {TOWN_CENTROIDS, FLAT_TYPES} from '../shared/towns.js';

const DATA_FILE = () => path.join(config.dataDir, 'resale.json');
export const BASE_YEAR = 2017;

export function monthIndex(ym) {
  // "2017-01" -> 0
  const [y, m] = ym.split('-').map(Number);
  return (y - BASE_YEAR) * 12 + (m - 1);
}
export function monthLabel(idx) {
  const y = BASE_YEAR + Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** Builder that accumulates parsed rows into columns. */
export class StoreBuilder {
  constructor() {
    this.towns = [];
    this.flatTypes = [];
    this.models = [];
    this.addrs = [];
    this._idx = {towns: new Map(), flatTypes: new Map(), models: new Map(), addrs: new Map()};
    this.cols = {m: [], town: [], ft: [], addr: [], sLo: [], sHi: [], area: [], model: [], leaseStart: [], remMo: [], price: []};
  }
  _dict(name, value) {
    const map = this._idx[name];
    let i = map.get(value);
    if (i === undefined) {
      i = this[name].length;
      this[name].push(value);
      map.set(value, i);
    }
    return i;
  }
  _addr(block, street, townIdx) {
    const key = `${block}|${street}`;
    let i = this._idx.addrs.get(key);
    if (i === undefined) {
      i = this.addrs.length;
      this.addrs.push([block, street, townIdx]);
      this._idx.addrs.set(key, i);
    }
    return i;
  }
  /** Adds one raw record (data.gov.sg field names). Returns false if invalid. */
  add(r) {
    const month = String(r.month ?? '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) return false;
    const m = monthIndex(month);
    if (m < 0) return false;
    const price = Number(r.resale_price);
    const area = Number(r.floor_area_sqm);
    if (!(price > 0) || !(area > 0)) return false;
    const town = String(r.town ?? '').trim().toUpperCase();
    const ft = String(r.flat_type ?? '').trim().toUpperCase().replace('MULTI GENERATION', 'MULTI-GENERATION');
    const block = String(r.block ?? '').trim().toUpperCase();
    const street = String(r.street_name ?? '').trim().toUpperCase();
    const storey = String(r.storey_range ?? '').match(/(\d+)\s*TO\s*(\d+)/i);
    const model = String(r.flat_model ?? '').trim();
    const leaseStart = Number(r.lease_commence_date) || 0;
    const t = this._dict('towns', town);
    this.cols.m.push(m);
    this.cols.town.push(t);
    this.cols.ft.push(this._dict('flatTypes', ft));
    this.cols.addr.push(this._addr(block, street, t));
    this.cols.sLo.push(storey ? Number(storey[1]) : 0);
    this.cols.sHi.push(storey ? Number(storey[2]) : 0);
    this.cols.area.push(area);
    this.cols.model.push(this._dict('models', normaliseModel(model)));
    this.cols.leaseStart.push(leaseStart);
    this.cols.remMo.push(parseRemaining(r.remaining_lease, leaseStart, m));
    this.cols.price.push(Math.round(price));
    return true;
  }
  get size() {
    return this.cols.m.length;
  }
  build(meta) {
    return {version: 1, meta: {...meta, rows: this.size}, dict: {towns: this.towns, flatTypes: this.flatTypes, models: this.models, addrs: this.addrs}, cols: this.cols};
  }
}

function normaliseModel(s) {
  // Dataset mixes "Model A" / "MODEL A"; title-case it, keep acronyms.
  const lower = s.toLowerCase();
  if (lower === 'dbss') return 'DBSS';
  if (lower === '3gen') return '3Gen';
  return lower.replace(/(^|[\s-])([a-z])/g, (_, p, c) => p + c.toUpperCase()).replace(/\bS(\d)\b/, 'S$1');
}

function parseRemaining(raw, leaseStart, m) {
  const s = String(raw ?? '');
  const y = s.match(/(\d+)\s*year/);
  const mo = s.match(/(\d+)\s*month/);
  if (y) return Number(y[1]) * 12 + (mo ? Number(mo[1]) : 0);
  if (/^\d+$/.test(s.trim())) return Number(s.trim()) * 12;
  if (leaseStart) {
    const saleYear = BASE_YEAR + m / 12;
    return Math.max(0, Math.round((leaseStart + 99 - saleYear) * 12));
  }
  return 0;
}

/** Loaded dataset wrapper with typed arrays for fast scans. */
export class Store {
  constructor(json) {
    this.meta = json.meta;
    this.dict = json.dict;
    const c = json.cols;
    this.n = c.m.length;
    this.m = Int16Array.from(c.m);
    this.town = Uint8Array.from(c.town);
    this.ft = Uint8Array.from(c.ft);
    this.addr = Uint32Array.from(c.addr);
    this.sLo = Uint8Array.from(c.sLo);
    this.sHi = Uint8Array.from(c.sHi);
    this.area = Float32Array.from(c.area);
    this.model = Uint8Array.from(c.model);
    this.leaseStart = Uint16Array.from(c.leaseStart);
    this.remMo = Uint16Array.from(c.remMo);
    this.price = Uint32Array.from(c.price);
    this.maxMonth = 0;
    this.minMonth = Infinity;
    for (let i = 0; i < this.n; i++) {
      if (this.m[i] > this.maxMonth) this.maxMonth = this.m[i];
      if (this.m[i] < this.minMonth) this.minMonth = this.m[i];
    }
    this.townIndex = new Map(this.dict.towns.map((t, i) => [t, i]));
    this.ftIndex = new Map(this.dict.flatTypes.map((t, i) => [t, i]));
    // Row ids per address, for block lookups.
    this.rowsByAddr = new Map();
    for (let i = 0; i < this.n; i++) {
      const a = this.addr[i];
      let list = this.rowsByAddr.get(a);
      if (!list) this.rowsByAddr.set(a, (list = []));
      list.push(i);
    }
  }
}

export async function loadStore() {
  try {
    const txt = await fs.readFile(DATA_FILE(), 'utf8');
    return new Store(JSON.parse(txt));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

export async function saveStore(json) {
  await fs.mkdir(config.dataDir, {recursive: true});
  const tmp = DATA_FILE() + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(json));
  await fs.rename(tmp, DATA_FILE());
}

/**
 * Synthetic data so the site works before the first real download.
 * Clearly flagged with meta.isDemo so the UI shows a banner. Never mixed
 * with real data.
 */
export function buildDemoStore() {
  let seed = 42;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
  const b = new StoreBuilder();
  const towns = Object.keys(TOWN_CENTROIDS);
  const lastMonth = monthIndex('2026-11');
  const sizes = {'2 ROOM': 45, '3 ROOM': 68, '4 ROOM': 92, '5 ROOM': 112, EXECUTIVE: 145, 'MULTI-GENERATION': 160, '1 ROOM': 31};
  const mix = ['3 ROOM', '3 ROOM', '4 ROOM', '4 ROOM', '4 ROOM', '5 ROOM', '5 ROOM', 'EXECUTIVE', '2 ROOM'];
  const models = ['Model A', 'Improved', 'New Generation', 'Premium Apartment', 'Simplified', 'Standard', 'DBSS', 'Maisonette', 'Model A2', 'Apartment'];
  towns.forEach((town, ti) => {
    const basePsm = 4200 + ((ti * 7919) % 2600) + (['CENTRAL AREA', 'QUEENSTOWN', 'BUKIT MERAH', 'BISHAN', 'TOA PAYOH', 'KALLANG/WHAMPOA'].includes(town) ? 1500 : 0);
    const blocks = [];
    for (let k = 0; k < 24; k++) {
      blocks.push({
        block: String(100 + ((k * 37 + ti * 13) % 800)) + (k % 5 === 0 ? 'A' : ''),
        street: `${town.split(/[ /]/)[0]} ${['AVE', 'ST', 'RD', 'DR'][k % 4]} ${1 + (k % 6)}`,
        leaseStart: 1975 + ((k * 11 + ti * 3) % 45),
        maxStorey: [12, 15, 18, 25, 40][k % 5],
        model: models[(k + ti) % models.length],
      });
    }
    for (let m = 0; m <= lastMonth; m++) {
      const count = 8 + Math.floor(rand() * 10);
      // Flat 2017-2019, then a 2020-2024 run-up, slowing in 2025-2026.
      const t = m / 12;
      // Each town grows at its own pace so the map has something to show.
      const g = 0.75 + ((ti * 37) % 9) / 16;
      const trend = t < 3 ? 1 - 0.01 * t : t < 8 ? 0.97 + 0.085 * g * (t - 3) : 0.97 + 0.425 * g + 0.03 * (t - 8);
      for (let c = 0; c < count; c++) {
        const blk = blocks[Math.floor(rand() * blocks.length)];
        const ft = mix[Math.floor(rand() * mix.length)];
        const area = Math.round(sizes[ft] * (0.92 + rand() * 0.16));
        const sLo = 1 + 3 * Math.floor(rand() * Math.floor(blk.maxStorey / 3));
        const saleYear = BASE_YEAR + t;
        const remYears = Math.max(1, blk.leaseStart + 99 - saleYear);
        const leaseFactor = Math.min(1.08, 0.55 + 0.0055 * remYears);
        const psm = basePsm * trend * leaseFactor * (1 + 0.006 * sLo) * (1 + 0.06 * gauss());
        const remMo = Math.round(remYears * 12);
        b.add({
          month: monthLabel(m), town, flat_type: ft, block: blk.block, street_name: blk.street,
          storey_range: `${String(sLo).padStart(2, '0')} TO ${String(sLo + 2).padStart(2, '0')}`,
          floor_area_sqm: area, flat_model: ft === 'EXECUTIVE' && rand() < 0.4 ? 'Maisonette' : blk.model,
          lease_commence_date: blk.leaseStart,
          remaining_lease: `${Math.floor(remMo / 12)} years ${String(remMo % 12).padStart(2, '0')} months`,
          resale_price: Math.round((psm * area) / 1000) * 1000,
        });
      }
    }
  });
  void FLAT_TYPES;
  return b.build({isDemo: true, source: 'demo', fetchedAt: new Date().toISOString(), sourceLastUpdatedAt: null});
}
