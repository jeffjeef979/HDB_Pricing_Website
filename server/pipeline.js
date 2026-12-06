// Downloads HDB resale flat prices (Jan 2017 onward) from data.gov.sg and
// rebuilds data/resale.json. Only re-downloads when data.gov.sg reports a
// newer version than the one already stored.
import {config} from './config.js';
import {StoreBuilder, saveStore, loadStore} from './store.js';

const OPEN_API = 'https://api-open.data.gov.sg/v1/public/api/datasets';
const META_API = 'https://api-production.data.gov.sg/v2/public/api/datasets';
const CKAN_API = 'https://data.gov.sg/api/action/datastore_search';

function headers() {
  const h = {Accept: 'application/json', 'User-Agent': 'hdb-insights/1.0'};
  if (config.apiKey) h['x-api-key'] = config.apiKey;
  return h;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJson(url, {retries = 5} = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {headers: headers(), signal: AbortSignal.timeout(60_000)});
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await sleep(Math.min(30_000, 2000 * 2 ** attempt));
      continue;
    }
    throw new Error(`data.gov.sg request failed: HTTP ${res.status}`);
  }
}

/** Returns the source's last-updated timestamp (ISO string) or null. */
export async function getSourceLastUpdated() {
  const j = await getJson(`${META_API}/${config.datasetId}/metadata`);
  return j?.data?.lastUpdatedAt ?? null;
}

/**
 * Minimal RFC 4180 CSV parser (handles quoted fields). Calls onRow with one
 * object per data row instead of building every row in memory at once, so a
 * refresh fits in a small (512 MB) server.
 */
export function eachCsvRow(text, onRow) {
  let head = null;
  let row = [], field = '', q = false;
  const emit = () => {
    if (row.length > 1 || row[0] !== '') {
      if (!head) head = row.map(h => h.trim());
      else {
        const o = {};
        for (let k = 0; k < head.length; k++) o[head[k]] = row[k];
        onRow(o);
      }
    }
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      emit();
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); emit(); }
}

/** Parses a whole CSV into an array of row objects. */
export function parseCsv(text) {
  const rows = [];
  eachCsvRow(text, r => rows.push(r));
  return rows;
}

async function downloadCsv(onRow) {
  // initiate-download prepares a file; poll-download returns its URL.
  await getJson(`${OPEN_API}/${config.datasetId}/initiate-download`).catch(() => null);
  for (let i = 0; i < 20; i++) {
    const j = await getJson(`${OPEN_API}/${config.datasetId}/poll-download`);
    const url = j?.data?.url;
    if (url) {
      if (!/^https:\/\//.test(url)) throw new Error('Unexpected download URL');
      const res = await fetch(url, {signal: AbortSignal.timeout(300_000)});
      if (!res.ok) throw new Error(`CSV download failed: HTTP ${res.status}`);
      eachCsvRow(await res.text(), onRow);
      return;
    }
    await sleep(3000);
  }
  throw new Error('data.gov.sg did not provide a download URL in time');
}

async function pageThroughDatastore(log, onRow) {
  let fetched = 0;
  const limit = 10000;
  for (let offset = 0; ; offset += limit) {
    const j = await getJson(`${CKAN_API}?resource_id=${encodeURIComponent(config.datasetId)}&limit=${limit}&offset=${offset}`);
    const batch = j?.result?.records ?? [];
    for (const r of batch) onRow(r);
    fetched += batch.length;
    log(`  fetched ${fetched.toLocaleString()} of ${j?.result?.total ?? '?'} rows`);
    if (batch.length < limit) break;
    await sleep(1500);
  }
}

/**
 * Refreshes the local dataset. Returns {updated, rows, reason, json}; json is
 * the new dataset when updated, so a running server can swap it in without
 * reading the file back.
 * @param {{force?: boolean, log?: (s: string) => void, currentMeta?: object|null}} opts
 *   currentMeta: meta of the dataset already in memory (the server passes it,
 *   so the file isn't loaded a second time just to read its version).
 */
export async function refreshData({force = false, log = console.log, currentMeta} = {}) {
  let meta = currentMeta;
  let haveRows = 0;
  if (meta === undefined) {
    const existing = await loadStore().catch(() => null);
    meta = existing?.meta ?? null;
    haveRows = existing?.n ?? 0;
  } else haveRows = meta?.rows ?? 0;
  const sourceLastUpdatedAt = await getSourceLastUpdated().catch(e => {
    log(`Could not read dataset metadata (${e.message}); will try to download anyway.`);
    return null;
  });
  const have = meta && !meta.isDemo ? meta.sourceLastUpdatedAt : null;
  if (!force && have && sourceLastUpdatedAt && have === sourceLastUpdatedAt) {
    return {updated: false, rows: haveRows, reason: 'Already up to date'};
  }
  log('Downloading HDB resale prices from data.gov.sg ...');
  let b = new StoreBuilder();
  let skipped = 0;
  const onRow = r => { if (!b.add(r)) skipped++; };
  try {
    await downloadCsv(onRow);
  } catch (e) {
    log(`Bulk download unavailable (${e.message}); paging through the API instead.`);
    b = new StoreBuilder();
    skipped = 0;
    await pageThroughDatastore(log, onRow);
  }
  if (b.size < 1000) throw new Error(`Only ${b.size} valid rows received; keeping the existing data.`);
  const json = b.build({
    isDemo: false,
    source: 'data.gov.sg',
    datasetId: config.datasetId,
    fetchedAt: new Date().toISOString(),
    sourceLastUpdatedAt,
    skipped,
  });
  await saveStore(json);
  log(`Saved ${b.size.toLocaleString()} transactions (${skipped} skipped).`);
  return {updated: true, rows: b.size, reason: 'Downloaded', json};
}
