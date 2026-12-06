import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load settings and secrets from .env (git-ignored). Real environment
// variables win over the file.
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

function int(name, fallback) {
  const v = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(v) ? v : fallback;
}

export const config = {
  root,
  dataDir: path.join(root, 'data'),
  distDir: path.join(root, 'dist'),
  host: process.env.HOST || '127.0.0.1',
  port: int('PORT', 8787),
  // Optional. data.gov.sg works without a key but rate-limits harder.
  // Put it in .env (never commit it): DATA_GOV_SG_API_KEY=...
  apiKey: process.env.DATA_GOV_SG_API_KEY || '',
  // "Resale flat prices based on registration date from Jan-2017 onwards"
  datasetId: process.env.HDB_DATASET_ID || 'd_8b84c4ee58e3cfc0ece0d773c8ca6abc',
  // How often the server checks data.gov.sg for a newer version (hours).
  checkEveryHours: int('REFRESH_CHECK_HOURS', 6),
  rateLimitPerMinute: int('RATE_LIMIT_PER_MINUTE', 120),
  allowDemoData: process.env.ALLOW_DEMO_DATA !== 'false',
  // Public address people open, e.g. https://hdb.example.com. Used for the
  // Google / Facebook return address and to decide on Secure cookies.
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/+$/, ''),
  usersDir: path.join(root, 'data', 'accounts'),
  // ---- Anti-scraping (see server/protect.js) ----
  dailyRequestsPerAccount: int('DAILY_REQUESTS_PER_ACCOUNT', 3000),
  dailyRequestsPerVisitor: int('DAILY_REQUESTS_PER_VISITOR', 2000),
  // Calls that return individual sales (transactions table, block pages, block search).
  dailyRowRequestsPerAccount: int('DAILY_ROW_REQUESTS_PER_ACCOUNT', 400),
  // The transactions table only pages through the first N matching sales.
  maxBrowsableRows: int('MAX_BROWSABLE_ROWS', 1000),
  // Rate-limit hits within an hour before an IP is banned, and for how long.
  strikesBeforeBan: int('STRIKES_BEFORE_BAN', 30),
  banHours: int('BAN_HOURS', 24),
  authRateLimitPer15Min: int('AUTH_RATE_LIMIT_PER_15_MIN', 20),
  google: {id: process.env.GOOGLE_CLIENT_ID || '', secret: process.env.GOOGLE_CLIENT_SECRET || ''},
  facebook: {id: process.env.FACEBOOK_APP_ID || '', secret: process.env.FACEBOOK_APP_SECRET || ''},
};
