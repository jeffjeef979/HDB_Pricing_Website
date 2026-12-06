// Search engine support: robots.txt, sitemap.xml, and per-page <title>,
// description, canonical link, Open Graph / Twitter tags and JSON-LD
// structured data, written into index.html on the server so crawlers (and
// link previews on WhatsApp, Telegram, Facebook ...) see them without running
// JavaScript.
//
// Indexable pages:
//   /                 home (free preview)
//   /town/<slug>      one page per town, e.g. /town/ang-mo-kio
//   /terms, /privacy  legal pages
// Everything behind sign-in uses #/hash routes, which search engines ignore.
import fs from 'node:fs';
import path from 'node:path';
import {config} from './config.js';
import * as A from './analytics.js';

const SITE = 'HDB Price Insights';
const SOURCE_URL = 'https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view';
const LICENCE_URL = 'https://data.gov.sg/open-data-licence';

export const townSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const townTitle = name => name.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\//g, ' / ');

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const jsonLd = obj => JSON.stringify(obj).replace(/</g, '\\u003c');
const sgd = n => (n == null ? 'n/a' : `S$${Math.round(n).toLocaleString('en-SG')}`);
const pct = n => (n == null ? '' : `${n > 0 ? 'up' : n < 0 ? 'down' : 'flat at'} ${Math.abs(n)}%`);

/** "2026-11" -> "Nov 2026" */
function monthName(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-SG', {month: 'short', year: 'numeric', timeZone: 'UTC'});
}

export function baseUrl(req) {
  return config.publicUrl || `${req.protocol}://${req.get('host')}`;
}

// ------------------------------ robots.txt ------------------------------
// Search engines may crawl the pages and the free-preview API calls the home
// page needs to render. The rest of /api/ is off limits. AI-training and
// SEO-data crawlers are asked to stay out entirely (and are also refused by
// server/protect.js, since not all of them obey robots.txt).
const BLOCKED_CRAWLERS = [
  'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'CCBot', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'PerplexityBot',
  'Google-Extended', 'Applebot-Extended', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'cohere-ai', 'Diffbot',
  'ImagesiftBot', 'Omgilibot', 'Timpibot', 'SemrushBot', 'AhrefsBot', 'MJ12bot', 'DotBot', 'PetalBot', 'BLEXBot',
  'DataForSeoBot', 'serpstatbot',
];

export function robotsTxt(req) {
  return [
    '# HDB Price Insights',
    '# Search engines are welcome to index the public pages.',
    '# Bulk downloading or scraping the data is not allowed (see /terms).',
    '',
    'User-agent: *',
    'Allow: /',
    'Allow: /api/meta',
    'Allow: /api/map',
    'Allow: /api/dashboard',
    'Allow: /api/town?',
    'Allow: /api/towns',
    'Disallow: /api/',
    '',
    ...BLOCKED_CRAWLERS.map(b => `User-agent: ${b}`),
    'Disallow: /',
    '',
    `Sitemap: ${baseUrl(req)}/sitemap.xml`,
    '',
  ].join('\n');
}

// ------------------------------ sitemap.xml ------------------------------
export function sitemapXml(req, store) {
  const base = baseUrl(req);
  const lastmod = (store?.meta.fetchedAt || new Date().toISOString()).slice(0, 10);
  const urls = [
    {loc: '/', priority: '1.0', changefreq: 'daily', lastmod},
    ...(store ? [...store.dict.towns].sort().map(t => ({loc: `/town/${townSlug(t)}`, priority: '0.8', changefreq: 'daily', lastmod})) : []),
    {loc: '/terms', priority: '0.2', changefreq: 'yearly'},
    {loc: '/privacy', priority: '0.2', changefreq: 'yearly'},
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${esc(base + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
}

// ------------------------------ page HTML ------------------------------
/**
 * Works out the SEO details for a path. Returns null for paths that aren't a
 * page (the caller answers 404).
 */
function pageFor(pathname, store, base) {
  const m = store ? A.meta(store) : null;
  const span = m && !m.isDemo ? `Jan 2017 – ${monthName(m.lastMonth)}` : 'since Jan 2017';
  const website = {'@context': 'https://schema.org', '@type': 'WebSite', name: SITE, url: `${base}/`};
  const dataset = (name, description, url, place) => ({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name,
    description,
    url,
    isAccessibleForFree: true,
    temporalCoverage: m ? `${m.firstMonth}/${m.lastMonth}` : undefined,
    dateModified: m?.fetchedAt,
    spatialCoverage: {'@type': 'Place', name: place},
    isBasedOn: SOURCE_URL,
    license: LICENCE_URL,
    creator: {'@type': 'Organization', name: SITE, url: `${base}/`},
  });

  if (pathname === '/') {
    let lead = 'See median HDB resale prices by town and flat type, how prices have moved since 2017, and where they are rising fastest.';
    let body = '';
    if (store && !m.isDemo) {
      const s = A.summary(store, {town: -1, ft: -1});
      lead = `The median HDB resale flat sold for ${sgd(s.medianPrice)} over the last 12 months (${monthName(s.period.from)} to ${monthName(s.period.to)}), ${pct(s.yoyPrice)} on the year before, across ${s.count.toLocaleString('en-SG')} sales.`;
      body = townLinks(store, null);
    }
    const description = `HDB resale flat prices in Singapore, ${span}. ${lead}`.slice(0, 300);
    return {
      title: `HDB Resale Prices Singapore (${span}) | ${SITE}`,
      description: description.length > 160 ? `${description.slice(0, 157)}…` : description,
      canonical: `${base}/`,
      ld: [website, dataset(`HDB resale flat prices, ${span}`, description, `${base}/`, 'Singapore')],
      content: `<h1>HDB resale flat prices in Singapore, ${esc(span)}</h1><p>${esc(lead)}</p>${body}`,
    };
  }

  const tm = /^\/town\/([a-z0-9-]{1,40})\/?$/.exec(pathname);
  if (tm && store) {
    const t = store.dict.towns.findIndex(name => townSlug(name) === tm[1]);
    if (t < 0) return null;
    const name = townTitle(store.dict.towns[t]);
    const s = A.summary(store, {town: t, ft: -1});
    const lead = s.count
      ? `The median HDB resale flat in ${name} sold for ${sgd(s.medianPrice)} over the last 12 months (${monthName(s.period.from)} to ${monthName(s.period.to)}), ${pct(s.yoyPrice)} on the year before. Half of the ${s.count.toLocaleString('en-SG')} sales were between ${sgd(s.p25)} and ${sgd(s.p75)}.`
      : `No HDB resale sales were recorded in ${name} over the last 12 months.`;
    const url = `${base}/town/${tm[1]}`;
    const description = `${name} HDB resale prices, ${span}. ${lead}`;
    return {
      title: `${name} HDB Resale Prices (${span}) | ${SITE}`,
      description: description.length > 160 ? `${description.slice(0, 157)}…` : description,
      canonical: url,
      ld: [
        website,
        dataset(`HDB resale flat prices in ${name}, ${span}`, description, url, `${name}, Singapore`),
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {'@type': 'ListItem', position: 1, name: 'HDB resale prices', item: `${base}/`},
            {'@type': 'ListItem', position: 2, name, item: url},
          ],
        },
      ],
      content: `<p><a href="/">HDB resale prices</a> › ${esc(name)}</p><h1>${esc(name)} HDB resale prices, ${esc(span)}</h1><p>${esc(lead)}</p>${townLinks(store, t)}`,
    };
  }

  if (pathname === '/terms' || pathname === '/privacy') {
    const label = pathname === '/terms' ? 'Terms of Use' : 'Privacy Policy';
    return {
      title: `${label} | ${SITE}`,
      description: `${label} for ${SITE}, a site showing HDB resale flat prices from data.gov.sg.`,
      canonical: `${base}${pathname}`,
      ld: [website],
      content: `<h1>${label}</h1>`,
    };
  }
  return null;
}

function townLinks(store, current) {
  const items = store.dict.towns
    .map((name, i) => ({name, i}))
    .filter(x => x.i !== current)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(x => `<li><a href="/town/${townSlug(x.name)}">${esc(townTitle(x.name))} HDB resale prices</a></li>`)
    .join('');
  return `<h2>${current == null ? 'HDB resale prices by town' : 'Other towns'}</h2><ul>${items}</ul>`;
}

function headTags(p, base) {
  const image = `${base}/og-image.png`;
  return [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${esc(p.canonical)}" />`,
    `<meta name="robots" content="${p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:locale" content="en_SG" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    `<meta property="og:url" content="${esc(p.canonical)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${SITE} logo" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(p.title)}" />`,
    `<meta name="twitter:description" content="${esc(p.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    ...(p.ld ?? []).map(o => `<script type="application/ld+json">${jsonLd(o)}</script>`),
  ].join('\n    ');
}

let template = null;
let templateMtime = 0;
function loadTemplate() {
  const file = path.join(config.distDir, 'index.html');
  const st = fs.statSync(file);
  if (!template || st.mtimeMs !== templateMtime) {
    template = fs.readFileSync(file, 'utf8');
    templateMtime = st.mtimeMs;
  }
  return template;
}

const pageCache = new Map();

/**
 * Renders index.html for a path with its SEO tags and a plain-HTML summary
 * inside #root (React replaces it as soon as the app starts). Returns
 * {status, html}. Unknown paths get a 404 with noindex.
 */
export function renderPage(req, store) {
  const base = baseUrl(req);
  const key = `${base}|${req.path}|${store?.meta.fetchedAt ?? ''}|${templateMtime}`;
  const hit = pageCache.get(key);
  if (hit) return hit;
  let p = pageFor(req.path, store, base);
  let status = 200;
  if (!p) {
    status = 404;
    p = {title: `Page not found | ${SITE}`, description: 'This page does not exist.', canonical: `${base}/`, noindex: true, content: '<h1>Page not found</h1><p><a href="/">Go to HDB resale prices</a></p>'};
  }
  const html = loadTemplate()
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, `<!--seo-->\n    ${headTags(p, base)}\n    <!--/seo-->`)
    .replace('<div id="root"></div>', `<div id="root"><div class="seo-static">${p.content}</div></div>`);
  const out = {status, html};
  if (pageCache.size > 500) pageCache.clear();
  pageCache.set(key, out);
  return out;
}
