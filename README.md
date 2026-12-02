# HDB Price Insights

A website showing HDB resale flat prices from January 2017 onward, using the
**HDB Resale Flat Prices** dataset on data.gov.sg. Built with React 19, Vite,
Meta Astryx 0.7.17 (pinned), Recharts and Leaflet/OpenStreetMap, with a small
Node/Express API.

## Run it on your computer

Needs Node.js 20.10 or newer.

```bash
npm install            # once, and after pulling changes
npm run data:refresh   # downloads the real data from data.gov.sg (a minute or two)
npm run dev            # starts the API (port 8787) and the site (http://127.0.0.1:5173)
```

The HDB data is not stored in this repository (`data/` is git-ignored). `npm run data:refresh`, or the first start of the server, downloads it from data.gov.sg. Until then, the site shows clearly-labelled **demo data**.

Production-style run (one process serves the site and the API):

```bash
npm run build
npm start              # http://127.0.0.1:8787
```

## How the data stays fresh

- `server/pipeline.js` asks data.gov.sg when the dataset was last updated and
  only downloads when there is a newer version. It saves to `data/resale.json`
  (not committed).
- While the server runs it checks every 6 hours (`REFRESH_CHECK_HOURS`) and
  reloads automatically. data.gov.sg currently updates the dataset daily.
- If the server isn't always on, schedule `npm run data:refresh` daily with
  Windows Task Scheduler or cron, then restart the server or let its next check
  pick up the file.

## Accounts and sign-in

Visitors who aren't signed in see a free home page: the price map, the
median resale price and the town comparison. The other cards are shown
blurred, filled with sample data, under a "Create a free account" card.
On the server, only `/api/meta`, `/api/map`, `/api/town`, `/api/dashboard`
and `/api/towns` answer visitors (at half the normal rate limit), and
`/api/dashboard` and `/api/town` leave out the locked parts (flat-type mix,
top blocks). Every other `/api/*` route returns 401 without a session.

To unlock the rest, people create an account (name, email, password) and tick
**I agree to the Terms of Use and Privacy Policy**.

- Accounts are stored by the server in `data/accounts/users.json`
  (git-ignored, readable only by the server's user). Passwords are hashed with
  scrypt and a per-user salt; the plain password is never stored or logged.
- Each account records `termsVersion` and `termsAcceptedAt`. If you change the
  terms, bump `TERMS_VERSION` in `server/auth.js` and in the page; anyone on an
  older version is asked to agree again. (Today only accounts with no record are
  asked; extend the check in `src/App.tsx` if you need re-acceptance.)
- Sessions are random tokens in an HttpOnly, SameSite=Lax cookie (Secure when
  `PUBLIC_URL` is https). Only a hash of each token is kept on disk.
  "Remember me" keeps people signed in for 30 days.
- Sign-in and sign-up are rate limited (`AUTH_RATE_LIMIT_PER_15_MIN`) and
  POSTs must be JSON from this site.
- People can change their name and delete their account in Settings.
- **Google / Facebook**: add the keys to `.env` (see `.env.example`) and restart.
  The buttons only appear once keys are set. New accounts made this way still
  have to tick the terms box first.
- **Password reset by email** is not connected yet: the page says so and asks
  people to contact you. Hook an email service (for example Resend or Postmark)
  into `/api/auth/forgot` to turn it on.

### Terms of Use and Privacy Policy

Drafts live in `src/pages/Legal.tsx` (pages `#/terms` and `#/privacy`).
Replace the `OWNER` placeholders with your name or business and a contact
email. **They are a starting point, not legal advice: have a Singapore lawyer
review them before the site is public.**

## Search engines (SEO)

Set `PUBLIC_URL` to the real address (e.g. `https://hdbinsights.sg`) before going live: every link below is built from it.

- **Indexable pages**: `/` (home), `/town/<town>` for each of the 26 towns (e.g. `/town/ang-mo-kio`), `/terms`, `/privacy`. Pages behind sign-in use `#/` addresses, which search engines ignore.
- **Per-page tags** (`server/seo.js`): the server writes each page's `<title>`, description, canonical link, Open Graph and Twitter tags, and JSON-LD structured data (`WebSite`, `Dataset`, `BreadcrumbList`) into `index.html`. Each page also gets a short plain-HTML summary ("The median resale flat in Ang Mo Kio sold for ...") and links to every town, which React replaces when it starts.
- **`/sitemap.xml`** lists those pages with today's data date. **`/robots.txt`** lets search engines in, keeps them out of `/api/` (except the free-preview calls the home page needs to render), and asks AI-training and SEO-data crawlers to stay out.
- **Link previews**: `public/og-image.png` (1200x630) shows on WhatsApp, Telegram, Facebook, X and LinkedIn.
- The browser tab title follows the page you're on.
- After launch, add the site in [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters) and submit `<PUBLIC_URL>/sitemap.xml`.

The Vite dev server (`npm run dev`) shows the default tags only; run `npm run build && npm start` to see the real ones.

## Protection against scraping

The data itself is public on data.gov.sg, so nobody can be stopped from getting it there, and anything a browser can show can in the end be copied by a determined person. What the site does is make **bulk copying of this site** slow, noisy and not worth the effort, without getting in the way of real visitors or Google/Bing. `server/protect.js` holds the rules; limits are set in `.env`.

- **Most data needs an account** (unchanged): visitors get the free preview only.
- **No bulk endpoints**: there is no export, CSV or "all data" route. The transactions table pages through at most 1,000 matching sales (`MAX_BROWSABLE_ROWS`); narrower filters reach the rest.
- **Daily quotas**: 3,000 API calls per account, 400 of them for calls that return individual sales (`DAILY_ROW_REQUESTS_PER_ACCOUNT`), and 2,000 per visitor IP. They reset at 8am Singapore time.
- **Rate limits** per IP per minute (unchanged), and an IP that keeps hitting them (`STRIKES_BEFORE_BAN` times in an hour) is banned for `BAN_HOURS`.
- **Scraper blocking**: requests from tools like curl, wget, Python, Scrapy, headless Chrome, Puppeteer, Playwright, Selenium, AI crawlers (GPTBot, CCBot, ClaudeBot, Bytespider ...) and SEO-data crawlers are refused. Google, Bing, DuckDuckGo, Apple and link-preview bots are allowed.
- **Trap URLs**: requests for things like `/api/export`, `/api/dump`, `/wp-login.php` or `/.env` ban the IP for 24 hours.
- **API only for this site**: `/api/*` answers only same-origin requests from the site's own JavaScript (it checks `Sec-Fetch-Site`, `Origin` and an `X-Requested-With: HDBInsights` header). No CORS headers are sent, so other websites can't read the data, and opening an API link in a tab returns 403.
- **Security headers** (helmet): Content-Security-Policy, HSTS, X-Frame-Options, Cross-Origin-Opener/Resource-Policy, Referrer-Policy, plus a Permissions-Policy. API responses carry `X-Robots-Tag: noindex`.
- `/healthz` answers `ok` for uptime monitors without returning data.

If you run behind Cloudflare, nginx or a host's load balancer, set `TRUST_PROXY=true`, or every visitor looks like the same IP. Cloudflare's free plan adds **Bot Fight Mode** and its own rate limiting in front of all this, which is the next step up if you see heavy scraping. Bans and quotas are kept in memory, so a restart clears them.

## Pages

| Page | What it shows |
| --- | --- |
| Overview | Singapore price map with a time slider (Jan 2017 to the latest month), insights summary, median price KPI, price trend, town comparison, transaction volume, flat-type mix, fair price estimate, recent transactions |
| Market Trends | Price trend since 2017, sales volume by year, 12-month outlook (estimate) |
| Transactions | Every sale for your filters, sortable and paged |
| Explore Prices | Block search, sales timeline, storey premium, nearby blocks, all sales, Save home |
| Compare Towns | Up to 3 towns side by side, and the town ranking with search |
| Saved Homes | Blocks you saved |
| Settings | Account, default filters, data status, sign out |
| Lease & Value / Flat Guide | Lease slider and flat type explainer, as before |

The town, flat type and date range filters drive every card, chart and table,
and are remembered.

**Price map.** One bubble per HDB town (26), not one dot per flat. Each month
on the slider shows the 12 months of sales ending that month, so values move
smoothly. Switch between median price, median price per mÂ² and change since
2017, or view the same numbers as a table. Click a town for its details.
Block-level neighbourhoods (for example Tiong Bahru inside Bukit Merah) are a
possible next phase and would need block coordinates from OneMap.

**Insights card.** The "Your HDB Insights" text is written by simple rules
from the numbers on screen. There is no AI behind it.

The small "?" buttons next to headings explain HDB terms in a popover. The
text is pre-written in `src/content/glossary.ts`.

## Security basics

- Secrets live in `.env` (copy `.env.example`), loaded at start-up; `.env` and `data/` (including accounts) are git-ignored.
  The data.gov.sg API key is optional.
- The data API is read-only (GET only) and needs a signed-in session, validates every parameter against known
  towns/flat types and numeric ranges, and never returns stack traces.
- Rate limited per IP (`RATE_LIMIT_PER_MINUTE`, default 120).
- Helmet sets security headers including a strict Content Security Policy
  (scripts from this site only; images from this site and OpenStreetMap tiles).
- Listens on 127.0.0.1 by default. Before putting it on the internet, run it
  behind HTTPS (a reverse proxy or a host like Render/Fly/Railway) and set
  `TRUST_PROXY=true` so rate limiting sees real client IPs.

## Known limits

- The dataset has no coordinates, so the map places each town at its centre
  point and "nearby blocks" means same street or close block numbers in the same town.
- Flat Guide pictures are placeholders. Add free-to-use images to
  `public/flat-guide/` and fill in `image` (with the credit) in
  `src/content/flatGuide.ts`.
- The estimator and forecast are simple statistical models, labelled as
  estimates, not valuations.
- The JS bundle is large (~550 KB gzipped); code-splitting per page is a good
  next step.

## Credits

Data: HDB Resale Flat Prices, Housing & Development Board, via data.gov.sg
(Singapore Open Data Licence). Map tiles Â© OpenStreetMap contributors.
