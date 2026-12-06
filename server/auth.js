// Accounts and sign-in for HDB Price Insights.
//
//   POST /api/auth/signup     {name, email, password, acceptTerms, remember}
//   POST /api/auth/login      {email, password, remember}
//   POST /api/auth/logout
//   GET  /api/auth/me         the signed-in person, or {user: null}
//   POST /api/auth/me         {name?, avatar?}  change the display name or picture
//   POST /api/auth/delete     {confirm: "DELETE"}  remove the account
//   POST /api/auth/forgot     {email}
//   GET  /api/auth/providers  which of Google / Facebook are set up
//   GET  /api/auth/oauth/:provider/start?accept=1&remember=1&next=/overview
//   GET  /api/auth/oauth/:provider/callback
//
// Accounts live in data/accounts/users.json (git-ignored). Passwords are
// hashed with scrypt and a per-user salt; the plain password is never stored
// or logged. Sessions are random tokens kept in an HttpOnly cookie; only a
// SHA-256 of each token is stored on disk.
import {AVATAR_IDS} from '../shared/avatars.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {rateLimit} from 'express-rate-limit';
import {config} from './config.js';

export const TERMS_VERSION = '2026-11-22';
const COOKIE = 'hdb_sid';
const STATE_COOKIE = 'hdb_oauth';
const DAY = 86_400_000;
const REMEMBER_MS = 30 * DAY;
const SHORT_MS = DAY; // "Remember me" off: cookie ends with the browser, server forgets after a day
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ------------------------------ storage ------------------------------
const usersFile = path.join(config.usersDir, 'users.json');
const sessionsFile = path.join(config.usersDir, 'sessions.json');

function load(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}
let users = load(usersFile); // id -> user
let sessions = load(sessionsFile); // sha256(token) -> {userId, exp}

let writing = Promise.resolve();
function save(file, data) {
  // Serialise writes and replace the file atomically so a crash never leaves half a file.
  writing = writing.then(async () => {
    await fs.promises.mkdir(config.usersDir, {recursive: true, mode: 0o700});
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(data, null, 1), {mode: 0o600});
    await fs.promises.rename(tmp, file);
  }).catch(e => console.error(`[auth] could not save ${path.basename(file)}: ${e.message}`));
  return writing;
}
const saveUsers = () => save(usersFile, users);
const saveSessions = () => save(sessionsFile, sessions);

function pruneSessions() {
  const now = Date.now();
  let changed = false;
  for (const [k, s] of Object.entries(sessions)) {
    if (s.exp < now || !users[s.userId]) {
      delete sessions[k];
      changed = true;
    }
  }
  if (changed) saveSessions();
}
pruneSessions();
setInterval(pruneSessions, 3600_000).unref();

const findByEmail = email => Object.values(users).find(u => u.email === email);
const findByProvider = (provider, sub) => Object.values(users).find(u => u.providers?.[provider] === sub);

// ------------------------------ helpers ------------------------------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const cleanName = n => (typeof n === 'string' ? n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
function cleanEmail(e) {
  if (typeof e !== 'string') return null;
  const v = e.trim().toLowerCase();
  return v.length <= 120 && EMAIL_RE.test(v) ? v : null;
}
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

const SCRYPT = {N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024};
function scrypt(password, salt) {
  return new Promise((res, rej) => crypto.scrypt(password, salt, 64, SCRYPT, (e, k) => (e ? rej(e) : res(k))));
}
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
// Used for unknown emails so a wrong email takes as long as a wrong password.
const DUMMY_HASH = `scrypt$${crypto.randomBytes(16).toString('base64')}$${crypto.randomBytes(64).toString('base64')}`;
async function checkPassword(password, stored) {
  const [kind, salt, key] = String(stored || DUMMY_HASH).split('$');
  if (kind !== 'scrypt' || !salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(password, Buffer.from(salt, 'base64'));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const isSecure = req => req.secure || config.publicUrl.startsWith('https://');
function setCookie(req, res, name, value, maxAgeMs) {
  const bits = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (isSecure(req)) bits.push('Secure');
  if (maxAgeMs != null) bits.push(`Max-Age=${Math.floor(maxAgeMs / 1000)}`);
  res.append('Set-Cookie', bits.join('; '));
}
const clearCookie = (req, res, name) => setCookie(req, res, name, '', 0);

function startSession(req, res, user, remember) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions[sha256(token)] = {userId: user.id, exp: Date.now() + (remember ? REMEMBER_MS : SHORT_MS), createdAt: new Date().toISOString()};
  saveSessions();
  setCookie(req, res, COOKIE, token, remember ? REMEMBER_MS : null);
}
function endSession(req, res) {
  const token = parseCookies(req)[COOKIE];
  if (token && sessions[sha256(token)]) {
    delete sessions[sha256(token)];
    saveSessions();
  }
  clearCookie(req, res, COOKIE);
}

/** The signed-in user for this request, or null. */
export function currentUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token || token.length > 100) return null;
  const s = sessions[sha256(token)];
  if (!s || s.exp < Date.now()) return null;
  return users[s.userId] ?? null;
}

/** Middleware: 401 unless signed in. */
export function requireUser(req, res, next) {
  const u = currentUser(req);
  if (!u) return res.status(401).json({error: 'Sign in to see this'});
  req.user = u;
  next();
}

const publicUser = u => ({
  email: u.email,
  name: u.name,
  avatar: u.avatar ?? null,
  provider: u.lastProvider || 'email',
  hasPassword: Boolean(u.passwordHash),
  termsVersion: u.termsVersion,
  createdAt: u.createdAt,
});

function newUser({name, email, provider, termsAccepted}) {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    email,
    name,
    createdAt: now,
    lastProvider: provider,
    providers: {},
    termsVersion: termsAccepted ? TERMS_VERSION : null,
    termsAcceptedAt: termsAccepted ? now : null,
  };
}

// Only allow in-app hash routes as the place to return to.
const safeNext = n => (typeof n === 'string' && /^\/[a-z-]*(\?[\w=&%.-]*)?$/i.test(n) && n.length < 200 ? n : '/overview');

function origin(req) {
  return config.publicUrl || `${req.protocol}://${req.get('host')}`;
}

// ------------------------------ OAuth ------------------------------
const PROVIDERS = {
  google: {
    isOn: () => Boolean(config.google.id && config.google.secret),
    authUrl: (redirect, state) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: config.google.id, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account',
    })}`,
    async profile(code, redirect) {
      const tok = await fetchJson('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {'content-type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({code, client_id: config.google.id, client_secret: config.google.secret, redirect_uri: redirect, grant_type: 'authorization_code'}),
      });
      const me = await fetchJson('https://openidconnect.googleapis.com/v1/userinfo', {headers: {authorization: `Bearer ${tok.access_token}`}});
      return {sub: String(me.sub), name: me.name, email: me.email_verified ? me.email : null};
    },
  },
  facebook: {
    isOn: () => Boolean(config.facebook.id && config.facebook.secret),
    authUrl: (redirect, state) => `https://www.facebook.com/v19.0/dialog/oauth?${new URLSearchParams({
      client_id: config.facebook.id, redirect_uri: redirect, response_type: 'code', scope: 'email,public_profile', state,
    })}`,
    async profile(code, redirect) {
      const tok = await fetchJson(`https://graph.facebook.com/v19.0/oauth/access_token?${new URLSearchParams({
        client_id: config.facebook.id, client_secret: config.facebook.secret, redirect_uri: redirect, code,
      })}`);
      const me = await fetchJson(`https://graph.facebook.com/me?${new URLSearchParams({fields: 'id,name,email', access_token: tok.access_token})}`);
      return {sub: String(me.id), name: me.name, email: me.email ?? null};
    },
  },
};
async function fetchJson(url, init) {
  const r = await fetch(url, {...init, signal: AbortSignal.timeout(10_000)});
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}
const oauthStates = new Map(); // state -> {provider, accept, remember, next, exp}

// ------------------------------ routes ------------------------------
export const authRouter = express.Router();

authRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    // Cross-site request protection: JSON only, and from this site only.
    if (!req.is('application/json')) return res.status(415).json({error: 'Send JSON'});
    const o = req.get('origin');
    if (o && o !== origin(req) && o !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({error: 'Wrong origin'});
  }
  next();
});
authRouter.use(express.json({limit: '10kb'}));

const strictLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.authRateLimitPer15Min,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {error: 'Too many tries. Wait 15 minutes and try again.'},
});

const wrap = fn => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({error: e.message});
    console.error('[auth]', e.message);
    res.status(500).json({error: 'Something went wrong. Try again.'});
  }
};

authRouter.get('/me', (req, res) => {
  const u = currentUser(req);
  res.json({user: u ? publicUser(u) : null, termsVersion: TERMS_VERSION});
});

authRouter.get('/providers', (req, res) => {
  res.json({google: PROVIDERS.google.isOn(), facebook: PROVIDERS.facebook.isOn()});
});

authRouter.post('/signup', strictLimit, wrap(async (req, res) => {
  const {password, acceptTerms, remember} = req.body ?? {};
  const name = cleanName(req.body?.name);
  const email = cleanEmail(req.body?.email);
  if (!name) throw new HttpError(400, 'Enter your name.');
  if (!email) throw new HttpError(400, 'Enter an email like name@example.com.');
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  if (password.length > 128) throw new HttpError(400, 'Use at most 128 characters for your password.');
  if (acceptTerms !== true) throw new HttpError(400, 'Agree to the Terms of Use and Privacy Policy to create an account.');
  const existing = findByEmail(email);
  if (existing) throw new HttpError(409, 'That email already has an account. Sign in instead.');
  const u = newUser({name, email, provider: 'email', termsAccepted: true});
  u.passwordHash = await hashPassword(password);
  users[u.id] = u;
  await saveUsers();
  startSession(req, res, u, remember !== false);
  res.status(201).json({user: publicUser(u)});
}));

authRouter.post('/login', strictLimit, wrap(async (req, res) => {
  const {password, remember} = req.body ?? {};
  const email = cleanEmail(req.body?.email);
  const u = email ? findByEmail(email) : null;
  const ok = typeof password === 'string' && password.length <= 128 && (await checkPassword(password, u?.passwordHash));
  if (!u || !ok) throw new HttpError(401, 'That email and password don’t match. Try again or reset your password.');
  u.lastProvider = 'email';
  u.lastSignInAt = new Date().toISOString();
  saveUsers();
  startSession(req, res, u, remember === true);
  res.json({user: publicUser(u)});
}));

authRouter.post('/logout', (req, res) => {
  endSession(req, res);
  res.json({ok: true});
});

authRouter.post('/me', wrap(async (req, res) => {
  const u = currentUser(req);
  if (!u) throw new HttpError(401, 'Sign in again.');
  const body = req.body ?? {};
  if (body.name !== undefined) {
    const name = cleanName(body.name);
    if (!name) throw new HttpError(400, 'Enter your name.');
    u.name = name;
  }
  if (body.avatar !== undefined) {
    // Only one of our own pictures, or null to go back to initials.
    if (body.avatar !== null && !AVATAR_IDS.includes(body.avatar)) throw new HttpError(400, 'Pick one of the pictures shown.');
    u.avatar = body.avatar;
  }
  await saveUsers();
  res.json({user: publicUser(u)});
}));

authRouter.post('/accept-terms', wrap(async (req, res) => {
  const u = currentUser(req);
  if (!u) throw new HttpError(401, 'Sign in again.');
  if (req.body?.acceptTerms !== true) throw new HttpError(400, 'Agree to the Terms of Use and Privacy Policy to continue.');
  u.termsVersion = TERMS_VERSION;
  u.termsAcceptedAt = new Date().toISOString();
  await saveUsers();
  res.json({user: publicUser(u)});
}));

authRouter.post('/delete', wrap(async (req, res) => {
  const u = currentUser(req);
  if (!u) throw new HttpError(401, 'Sign in again.');
  if (req.body?.confirm !== 'DELETE') throw new HttpError(400, 'Confirm to delete your account.');
  for (const [k, s] of Object.entries(sessions)) if (s.userId === u.id) delete sessions[k];
  delete users[u.id];
  await Promise.all([saveUsers(), saveSessions()]);
  clearCookie(req, res, COOKIE);
  res.json({ok: true});
}));

authRouter.post('/forgot', strictLimit, wrap(async (req, res) => {
  if (!cleanEmail(req.body?.email)) throw new HttpError(400, 'Enter an email like name@example.com.');
  // No email service is connected yet, so nothing is sent. Same answer whether
  // or not the email has an account, so this can't be used to find accounts.
  res.json({sent: false, message: 'Password reset by email isn’t set up yet. Contact us and we’ll help you get back in.'});
}));

authRouter.get('/oauth/:provider/start', strictLimit, (req, res) => {
  const p = PROVIDERS[req.params.provider];
  if (!p || !p.isOn()) return res.redirect('/#/login?error=provider');
  const state = crypto.randomBytes(24).toString('base64url');
  oauthStates.set(state, {
    provider: req.params.provider,
    accept: req.query.accept === '1',
    remember: req.query.remember !== '0',
    next: safeNext(req.query.next),
    exp: Date.now() + 10 * 60_000,
  });
  for (const [k, v] of oauthStates) if (v.exp < Date.now()) oauthStates.delete(k);
  setCookie(req, res, STATE_COOKIE, state, 10 * 60_000);
  res.redirect(p.authUrl(`${origin(req)}/api/auth/oauth/${req.params.provider}/callback`, state));
});

authRouter.get('/oauth/:provider/callback', async (req, res) => {
  const fail = code => res.redirect(`/#/login?error=${code}`);
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const saved = oauthStates.get(state);
  oauthStates.delete(state);
  clearCookie(req, res, STATE_COOKIE);
  const p = PROVIDERS[req.params.provider];
  if (!p || !saved || saved.provider !== req.params.provider || saved.exp < Date.now() || parseCookies(req)[STATE_COOKIE] !== state) return fail('expired');
  if (typeof req.query.code !== 'string') return fail('cancelled');
  try {
    const prof = await p.profile(req.query.code, `${origin(req)}/api/auth/oauth/${req.params.provider}/callback`);
    const email = cleanEmail(prof.email);
    let u = findByProvider(saved.provider, prof.sub) ?? (email ? findByEmail(email) : null);
    if (!u) {
      if (!email) return fail('no-email');
      if (!saved.accept) return fail('terms');
      u = newUser({name: cleanName(prof.name) || email.split('@')[0], email, provider: saved.provider, termsAccepted: true});
      users[u.id] = u;
    }
    u.providers = {...u.providers, [saved.provider]: prof.sub};
    u.lastProvider = saved.provider;
    u.lastSignInAt = new Date().toISOString();
    await saveUsers();
    startSession(req, res, u, saved.remember);
    res.redirect(`/#${saved.next}`);
  } catch (e) {
    console.warn(`[auth] ${saved.provider} sign-in failed: ${e.message}`);
    fail('provider');
  }
});

authRouter.use((req, res) => res.status(404).json({error: 'Not found'}));
