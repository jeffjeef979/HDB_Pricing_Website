// HDB Insights API server.
//   GET /api/*  read-only JSON endpoints over the local dataset
//   static      serves the built front end from dist/ (production)
// A background job checks data.gov.sg every few hours and reloads the data
// when the source has been updated (data.gov.sg currently updates daily).
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import {rateLimit} from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import {config} from './config.js';
import {loadStore, Store, buildDemoStore, monthIndex} from './store.js';
import {refreshData} from './pipeline.js';
import * as A from './analytics.js';
import {authRouter, currentUser} from './auth.js';
import {guard, apiOnlyFromOurPages, dailyQuota, noteRateLimitHit} from './protect.js';
import {robotsTxt, sitemapXml, renderPage} from './seo.js';

let store = null;
let lastCheck = {at: null, result: null, error: null};
const cache = new Map();

async function reload() {
  const s = await loadStore();
  if (s) {
    store = s;
    cache.clear();
    return true;
  }
  return false;
}

async function checkForUpdates() {
  lastCheck.at = new Date().toISOString();
  try {
    // Pass the in-memory version so the data file isn't loaded a second time,
    // and swap in the new data directly (no re-read), to stay within 512 MB.
    const result = await refreshData({
      log: m => console.log(`[refresh] ${m}`),
      currentMeta: store && !store.meta?.isDemo ? {...store.meta, rows: store.n} : null,
    });
    lastCheck.result = result.reason;
    lastCheck.error = null;
    if (result.updated && result.json) {
      store = new Store(result.json);
      cache.clear();
    }
  } catch (e) {
    lastCheck.error = 'Could not reach data.gov.sg';
    console.warn(`[refresh] ${e.message}`);
  }
}

// ------------------------- validation helpers -------------------------
class BadRequest extends Error {}

function townParam(q) {
  const v = q.town;
  if (v === undefined || v === '' || v === 'ALL') return -1;
  if (typeof v !== 'string' || !store.townIndex.has(v)) throw new BadRequest('Unknown town');
  return store.townIndex.get(v);
}
function ftParam(q) {
  const v = q.flatType;
  if (v === undefined || v === '' || v === 'ALL') return -1;
  if (typeof v !== 'string' || !store.ftIndex.has(v)) throw new BadRequest('Unknown flat type');
  return store.ftIndex.get(v);
}
function numParam(q, name, min, max) {
  const raw = q[name];
  if (typeof raw !== 'string' || !/^\d{1,4}(\.\d{1,2})?$/.test(raw)) throw new BadRequest(`Invalid ${name}`);
  const n = Number(raw);
  if (n < min || n > max) throw new BadRequest(`${name} must be between ${min} and ${max}`);
  return n;
}

// Months are "YYYY-MM" from 2017-01; returns a month index or undefined.
function monthParam(q, name) {
  const v = q[name];
  if (v === undefined || v === '') return undefined;
  if (typeof v !== 'string' || !/^20\d\d-(0[1-9]|1[0-2])$/.test(v)) throw new BadRequest(`Invalid ${name}, use YYYY-MM`);
  const idx = monthIndex(v);
  if (idx < 0 || idx > 12 * 30) throw new BadRequest(`${name} is out of range`);
  return idx;
}
function intParam(q, name, min, max, fallback) {
  const v = q[name];
  if (v === undefined || v === '') return fallback;
  if (typeof v !== 'string' || !/^\d{1,5}$/.test(v)) throw new BadRequest(`Invalid ${name}`);
  return Math.min(max, Math.max(min, Number(v)));
}
function oneOf(q, name, allowed, fallback) {
  const v = q[name];
  if (v === undefined || v === '') return fallback;
  if (typeof v !== 'string' || !allowed.includes(v)) throw new BadRequest(`Invalid ${name}`);
  return v;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
// Health check for uptime monitors (before the bot filter, returns no data).
app.get('/healthz', (req, res) => res.type('text/plain').send(store ? 'ok' : 'loading'));
// Bans, trap URLs and scraper user agents (server/protect.js).
app.use(guard);
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'https://*.tile.openstreetmap.org', 'https://tile.openstreetmap.org'],
      // Google / Facebook sign-in pages are reached by redirect from /api/auth.
      'form-action': ["'self'", 'https://accounts.google.com', 'https://www.facebook.com'],
      'connect-src': ["'self'"],
      'font-src': ["'self'", 'data:'],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  // OpenStreetMap's tile servers refuse requests with no Referer ("Access
  // blocked"). Helmet's default is no-referrer, so send just our origin.
  referrerPolicy: {policy: 'strict-origin-when-cross-origin'},
}));
app.use((req, res, next) => {
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  next();
});
app.use(compression());

/** Rate limiter that also counts strikes towards a temporary IP ban. */
const limiter = (opts) => rateLimit({
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ...opts,
  handler: (req, res, next, options) => {
    noteRateLimitHit(req.ip);
    res.status(options.statusCode).json({error: 'Too many requests. Slow down and try again in a minute.'});
  },
});

const api = express.Router();
// Only this site's own pages may call the data API: no CORS, same-origin
// fetches with our header only (server/protect.js).
api.use(apiOnlyFromOurPages);
api.use(limiter({windowMs: 60_000, limit: config.rateLimitPerMinute}));
api.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({error: 'Method not allowed'});
  if (!store) return res.status(503).json({error: 'Data is loading, try again shortly'});
  res.set('Cache-Control', 'private, max-age=300');
  next();
});
// Visitors who aren't signed in get the free preview only: the price map,
// a town's summary, and the headline numbers. Everything else needs a free
// account. Visitors also get a lower rate limit.
const PUBLIC_PATHS = new Set(['/meta', '/map', '/town', '/dashboard', '/towns']);
const visitorLimit = limiter({
  windowMs: 60_000,
  limit: Math.max(20, Math.round(config.rateLimitPerMinute / 2)),
  skip: req => Boolean(req.user),
});
api.use((req, res, next) => {
  req.user = currentUser(req);
  if (!req.user && !PUBLIC_PATHS.has(req.path)) return res.status(401).json({error: 'Create a free account or sign in to see this'});
  next();
});
api.use(visitorLimit);
// Daily caps per account (per IP for visitors), tighter on row-level data.
api.use(dailyQuota);

/**
 * Wraps a handler with validation errors -> 400 and a per-URL cache.
 * `forVisitor` trims the body for people who aren't signed in.
 */
function route(pathname, fn, forVisitor) {
  api.get(pathname, (req, res) => {
    try {
      const key = req.originalUrl;
      let body = cache.get(key);
      if (body === undefined) {
        body = fn(req.query);
        if (body == null) return res.status(404).json({error: 'Not found'});
        if (cache.size > 2000) cache.clear();
        cache.set(key, body);
      }
      res.json(!req.user && forVisitor ? forVisitor(body) : body);
    } catch (e) {
      if (e instanceof BadRequest) return res.status(400).json({error: e.message});
      console.error(e);
      res.status(500).json({error: 'Something went wrong'});
    }
  });
}

api.get('/meta', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({...A.meta(store), lastCheck});
});
route('/towns', q => A.towns(store, {ft: ftParam(q)}));
route('/trend', q => A.trend(store, {town: townParam(q), ft: ftParam(q)}));
route('/summary', q => A.summary(store, {town: townParam(q), ft: ftParam(q)}));
route('/estimate', q => {
  const ft = ftParam(q);
  if (ft < 0) throw new BadRequest('Pick a flat type to estimate');
  return A.estimate(store, {
    town: townParam(q), ft,
    area: numParam(q, 'area', 20, 300),
    storey: numParam(q, 'storey', 1, 60),
    remainingYears: numParam(q, 'remainingYears', 1, 99),
  });
});
route('/forecast', q => A.forecast(store, {town: townParam(q), ft: ftParam(q)}));
route('/lease', q => A.lease(store, {town: townParam(q), ft: ftParam(q)}));
route('/insights', q => A.insights(store, {town: townParam(q), ft: ftParam(q)}));
route('/flat-guide', () => A.flatGuide(store));
route('/dashboard', q => A.dashboard(store, {town: townParam(q), ft: ftParam(q), from: monthParam(q, 'from'), to: monthParam(q, 'to')}),
  // Free preview: headline price and town ranking only.
  ({flatTypes, ...free}) => ({...free, flatTypes: [], isPreview: true}));
route('/map', q => A.priceMap(store, {ft: ftParam(q)}));
route('/town', q => {
  const town = townParam(q);
  if (town < 0) throw new BadRequest('Pick a town');
  return A.townDetail(store, {town, ft: ftParam(q), month: monthParam(q, 'month')});
}, ({topBlocks, ...free}) => ({...free, topBlocks: [], isPreview: true}));
route('/transactions', q => A.transactions(store, {
  town: townParam(q), ft: ftParam(q), from: monthParam(q, 'from'), to: monthParam(q, 'to'),
  sort: oneOf(q, 'sort', A.TRANSACTION_SORTS, 'month'), dir: oneOf(q, 'dir', ['asc', 'desc'], 'desc'),
  page: intParam(q, 'page', 1, 1000, 1), pageSize: intParam(q, 'pageSize', 5, 50, 10),
  maxRows: config.maxBrowsableRows,
}));
route('/blocks/search', q => {
  const text = typeof q.q === 'string' ? q.q.trim() : '';
  const town = townParam(q);
  if (text === '' && town < 0) throw new BadRequest('Type a block or street, or pick a town');
  if (text.length > 60 || (text && !/^[\w\s'./&@()-]+$/.test(text))) throw new BadRequest('Search must be up to 60 letters or numbers');
  return A.searchBlocks(store, {q: text, town});
});
api.get('/block/:id', (req, res) => {
  if (!/^\d{1,7}$/.test(req.params.id)) return res.status(400).json({error: 'Invalid block id'});
  try {
    const body = A.block(store, {id: Number(req.params.id), ft: ftParam(req.query)});
    if (!body) return res.status(404).json({error: 'Block not found'});
    res.json(body);
  } catch (e) {
    if (e instanceof BadRequest) return res.status(400).json({error: e.message});
    console.error(e);
    res.status(500).json({error: 'Something went wrong'});
  }
});
api.use((req, res) => res.status(404).json({error: 'Not found'}));

app.use('/api/auth', authRouter);
app.use('/api', api);

// Search engines: robots.txt and sitemap.xml are built from PUBLIC_URL and
// the current data (server/seo.js).
app.get('/robots.txt', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.type('text/plain').send(robotsTxt(req));
});
app.get('/sitemap.xml', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.type('application/xml').send(sitemapXml(req, store));
});

// Static front end (after `npm run build`). Every page gets its own title,
// description, canonical link, Open Graph tags and structured data; unknown
// paths get a real 404 so search engines don't index junk URLs.
if (fs.existsSync(config.distDir)) {
  app.use('/assets', express.static(path.join(config.distDir, 'assets'), {maxAge: '1y', immutable: true, fallthrough: false}));
  app.use(express.static(config.distDir, {index: false, maxAge: '1h'}));
  app.get(/^(?!\/api\/).*/, (req, res) => {
    const {status, html} = renderPage(req, store);
    res.set('Cache-Control', 'public, max-age=300');
    res.status(status).type('html').send(html);
  });
}

async function main() {
  if (!(await reload())) {
    console.log('No local data yet. Trying data.gov.sg ...');
    await checkForUpdates();
    if (!store && config.allowDemoData) {
      console.warn('Using DEMO data until data.gov.sg can be reached. Run `npm run data:refresh` to load the real data.');
      store = new Store(buildDemoStore());
    }
  } else {
    // Check in the background so startup stays fast.
    checkForUpdates();
  }
  setInterval(checkForUpdates, config.checkEveryHours * 3600_000).unref();
  app.listen(config.port, config.host, () => {
    console.log(`HDB Insights API on http://${config.host}:${config.port} (${store?.n ?? 0} transactions${store?.meta.isDemo ? ', DEMO data' : ''})`);
  });
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
