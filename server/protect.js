// Anti-scraping and abuse protection.
//
// Honest limits: the underlying data is public on data.gov.sg, and anything a
// browser can show, a determined person can copy. The goal here is to make
// *bulk* copying of this site slow, noisy and not worth it, while normal
// visitors and search engines (Google, Bing, ...) are unaffected.
//
// Layers, from cheapest to strictest:
//   1. Known scraper / automation user agents are refused (pages and API).
//   2. Search engines may read pages and the free preview API only.
//   3. /api/* only answers this site's own pages (same-origin fetch from our
//      JavaScript, with our X-Requested-With header). No CORS is offered.
//   4. Trap URLs that only scrapers would request ban the IP for 24 hours.
//   5. IPs that keep hitting the rate limit are banned for 24 hours.
//   6. Daily quotas per account (and per IP for visitors), with a tighter
//      quota on the row-level endpoints (transactions, block detail).
import {config} from './config.js';

const DAY = 24 * 3600_000;

/** Crawlers we want: search engines and link previews (Open Graph). */
export const SEARCH_BOTS = /\b(googlebot|google-inspectiontool|adsbot-google|bingbot|bingpreview|msnbot|duckduckbot|applebot|yandex(bot)?|baiduspider|slurp|facebookexternalhit|facebot|twitterbot|linkedinbot|whatsapp|telegrambot|slackbot|discordbot)\b/i;

/**
 * Tools and crawlers that only scrape. Includes AI training crawlers and SEO
 * data crawlers; remove a name here (and in robots.txt) to allow it.
 */
export const SCRAPER_UA = new RegExp([
  'curl', 'wget', 'python', 'aiohttp', 'httpx', 'scrapy', 'go-http-client', 'java/', 'okhttp', 'apache-httpclient',
  'libwww', 'lwp::', 'node-fetch', 'axios', 'undici', 'got \\(', 'phantomjs', 'headlesschrome', 'puppeteer', 'playwright',
  'selenium', 'webdriver', 'postmanruntime', 'insomnia', 'httpie', 'guzzlehttp', 'mechanize', 'colly', 'scrapinghub',
  'zgrab', 'masscan', 'nikto', 'sqlmap', 'nmap',
  'gptbot', 'chatgpt-user', 'oai-searchbot', 'ccbot', 'claudebot', 'claude-web', 'anthropic-ai', 'perplexitybot',
  'bytespider', 'amazonbot', 'meta-externalagent', 'cohere-ai', 'diffbot', 'imagesiftbot', 'omgili', 'timpibot',
  'semrushbot', 'ahrefsbot', 'mj12bot', 'dotbot', 'petalbot', 'blexbot', 'dataforseobot', 'serpstatbot', 'zoominfobot',
].join('|'), 'i');

/** URLs a real visitor never requests. Robots.txt tells good bots to stay away from /api/. */
const TRAPS = [
  /^\/api\/(export|download|dump|all|bulk|csv|data\.(json|csv)|v\d+\/)/i,
  /^\/api\/transactions\/(all|export)/i,
  /^\/(wp-admin|wp-login\.php|xmlrpc\.php|\.env|\.git\/|phpmyadmin|data\/|server\/)/i,
];

const bans = new Map(); // ip -> {until, reason}
const strikes = new Map(); // ip -> {count, since}  (rate-limit hits)
const quotas = new Map(); // key -> {day, all, rows}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// Keep the maps from growing forever.
setInterval(() => {
  const now = Date.now();
  for (const [ip, b] of bans) if (b.until < now) bans.delete(ip);
  for (const [ip, s] of strikes) if (now - s.since > 3600_000) strikes.delete(ip);
  const d = today();
  for (const [k, q] of quotas) if (q.day !== d) quotas.delete(k);
}, 10 * 60_000).unref();

export function ban(ip, reason) {
  if (!bans.has(ip)) console.warn(`[protect] banned ${ip} for 24h: ${reason}`);
  bans.set(ip, {until: Date.now() + config.banHours * 3600_000, reason});
}

/** Called by the rate limiter whenever it refuses a request. */
export function noteRateLimitHit(ip) {
  const now = Date.now();
  let s = strikes.get(ip);
  if (!s || now - s.since > 3600_000) strikes.set(ip, (s = {count: 0, since: now}));
  s.count++;
  if (s.count >= config.strikesBeforeBan) ban(ip, `hit the rate limit ${s.count} times in an hour`);
}

const isSearchBot = ua => SEARCH_BOTS.test(ua);

/** Runs first, for every request: bans, traps and scraper user agents. */
export function guard(req, res, next) {
  const ip = req.ip;
  const b = bans.get(ip);
  if (b && b.until > Date.now()) return res.status(403).type('text/plain').send('Access denied.');

  if (TRAPS.some(t => t.test(req.path))) {
    ban(ip, `requested ${req.path}`);
    return res.status(404).type('text/plain').send('Not found');
  }

  const ua = req.get('user-agent') || '';
  // A real browser always sends a user agent. Search bots are let through
  // before the scraper check because some include words like "compatible".
  if (!isSearchBot(ua) && (ua.length < 10 || SCRAPER_UA.test(ua))) {
    return res.status(403).type('text/plain').send('Automated access is not allowed. See /robots.txt and the Terms of Use.');
  }
  next();
}

/**
 * For /api/* data routes (not /api/auth, whose OAuth callbacks are top-level
 * navigations from Google/Facebook and which has its own origin checks).
 */
export function apiOnlyFromOurPages(req, res, next) {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  // No CORS: we never send Access-Control-Allow-Origin, so other websites'
  // scripts can't read our responses. Refuse preflights outright.
  if (req.method === 'OPTIONS') return res.status(403).end();
  const origin = req.get('origin');
  const own = config.publicUrl || `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== own && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({error: 'Not allowed'});
  }
  // Browsers send Sec-Fetch-Site on every request. Ours are same-origin.
  const site = req.get('sec-fetch-site');
  if (site && site !== 'same-origin') return res.status(403).json({error: 'Not allowed'});
  // Our front end adds this header to every API call (src/api.ts). It stops
  // the API being opened directly in a tab, hot-linked or embedded.
  if (req.get('x-requested-with') !== 'HDBInsights') return res.status(403).json({error: 'Open the website to see this data.'});
  next();
}

/** Paths that return individual sales rows. Tighter daily cap. */
const ROW_PATHS = [/^\/transactions$/, /^\/block\/\d+$/, /^\/blocks\/search$/];

/** Daily quotas: per account when signed in, per IP otherwise. Needs req.user. */
export function dailyQuota(req, res, next) {
  const key = req.user ? `u:${req.user.id}` : `ip:${req.ip}`;
  const d = today();
  let q = quotas.get(key);
  if (!q || q.day !== d) quotas.set(key, (q = {day: d, all: 0, rows: 0}));
  const isRows = ROW_PATHS.some(p => p.test(req.path));
  const allMax = req.user ? config.dailyRequestsPerAccount : config.dailyRequestsPerVisitor;
  if (q.all >= allMax || (isRows && q.rows >= config.dailyRowRequestsPerAccount)) {
    res.set('Retry-After', String(Math.ceil((new Date(`${d}T00:00:00Z`).getTime() + DAY - Date.now()) / 1000)));
    console.warn(`[protect] daily quota reached for ${key} (${q.all} calls, ${q.rows} row calls)`);
    return res.status(429).json({error: "You've reached today's limit for this account. It resets at 8am Singapore time."});
  }
  q.all++;
  if (isRows) q.rows++;
  next();
}

/** Status for logs / an admin page. */
export function protectStats() {
  return {bans: bans.size, watchedIps: strikes.size, quotaKeys: quotas.size};
}
