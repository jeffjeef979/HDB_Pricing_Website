import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {useApi, titleCase, type Meta} from './api';
import {useAuth} from './auth';

export type Route =
  | 'overview' | 'trends' | 'transactions'
  | 'explore' | 'compare' | 'saved' | 'settings' | 'lease' | 'guide'
  | 'login' | 'signup' | 'forgot' | 'terms' | 'privacy';
export const PUBLIC_ROUTES: Route[] = ['login', 'signup', 'forgot'];
/** Readable whether or not someone is signed in. */
export const LEGAL_ROUTES: Route[] = ['terms', 'privacy'];
const ALL: Route[] = ['overview', 'trends', 'transactions', 'explore', 'compare', 'saved', 'settings', 'lease', 'guide', 'login', 'signup', 'forgot', 'terms', 'privacy'];

/** The Prices section: one place for every price view, shown as sub-tabs. */
export const PRICE_TABS: {id: Route; label: string; short: string}[] = [
  {id: 'overview', label: 'Overview', short: 'Overview'},
  {id: 'trends', label: 'Trends', short: 'Trends'},
  {id: 'transactions', label: 'Transactions', short: 'Sales'},
  {id: 'explore', label: 'Block search', short: 'Blocks'},
];
export const isPriceRoute = (r: Route) => PRICE_TABS.some(t => t.id === r);

export type RangeId = '12m' | '3y' | '5y' | 'all';
export const RANGES: {id: RangeId; label: string; short: string; months: number | null}[] = [
  {id: '12m', label: 'Last 12 months', short: '1Y', months: 12},
  {id: '3y', label: 'Last 3 years', short: '3Y', months: 36},
  {id: '5y', label: 'Last 5 years', short: '5Y', months: 60},
  {id: 'all', label: 'Since Jan 2017', short: 'All', months: null},
];

export type SavedHome = {id: number; label: string; town: string; savedAt: string};

type Ctx = {
  meta: Meta | null;
  metaError: string | null;
  route: Route;
  blockId: number | null;
  next: string | null;
  town: string; // '' = all towns
  setTown: (t: string) => void;
  flatType: string; // '' = all flat types
  setFlatType: (f: string) => void;
  range: RangeId;
  setRange: (r: RangeId) => void;
  /** Resolved date range, "YYYY-MM". Undefined until meta loads. */
  from: string | undefined;
  to: string | undefined;
  resetFilters: () => void;
  openBlock: (id: number) => void;
  saved: SavedHome[];
  isSaved: (id: number) => boolean;
  toggleSaved: (h: Omit<SavedHome, 'savedAt'>) => void;
};

const AppContext = createContext<Ctx | null>(null);

/** Clean (non-hash) URLs that search engines index: /terms, /privacy, /town/<slug>. */
function routeFromPath(): Route | null {
  const p = window.location.pathname.replace(/\/+$/, '');
  return p === '/terms' ? 'terms' : p === '/privacy' ? 'privacy' : null;
}
export const townSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ROUTE_TITLE: Record<Route, string> = {
  overview: 'HDB Resale Prices Singapore', trends: 'Price Trends', transactions: 'Transactions', explore: 'Block Search',
  compare: 'Compare Towns', saved: 'Saved Homes', settings: 'Your Profile', lease: 'Lease & Value', guide: 'Flat Guide',
  login: 'Sign in', signup: 'Create a free account', forgot: 'Reset password', terms: 'Terms of Use', privacy: 'Privacy Policy',
};

function parseHash(): {route: Route; blockId: number | null; next: string | null} {
  if (!window.location.hash.replace(/^#\/?/, '')) {
    const r = routeFromPath();
    if (r) return {route: r, blockId: null, next: null};
  }
  const [path, query = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  const [r = '', id] = path.split('/');
  const route = (ALL as string[]).includes(r) ? (r as Route) : 'overview';
  const next = new URLSearchParams(query).get('next');
  return {route, blockId: id && /^\d+$/.test(id) ? Number(id) : null, next: next && /^\/[a-z]+(\/\d+)?$/.test(next) ? next : null};
}

export function readPref(key: string, fallback: string) {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
export function writePref(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

export function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

const DEFAULTS = {town: '', flatType: '4 ROOM', range: 'all' as RangeId};

export function AppProvider({children}: {children: ReactNode}) {
  const {user} = useAuth();
  const {data: meta, error: metaError} = useApi<Meta>('/api/meta');
  const [town, setTownState] = useState(() => readPref('hdb.town', DEFAULTS.town));
  const [flatType, setFlatTypeState] = useState(() => readPref('hdb.flatType', DEFAULTS.flatType));
  const [range, setRangeState] = useState<RangeId>(() => {
    const r = readPref('hdb.range', DEFAULTS.range);
    return RANGES.some(x => x.id === r) ? (r as RangeId) : DEFAULTS.range;
  });
  const [loc, setLoc] = useState(parseHash);
  const savedKey = user ? `hdb.saved.${user.email}` : null;
  const [saved, setSaved] = useState<SavedHome[]>([]);

  useEffect(() => {
    const onHash = () => {
      setLoc(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!savedKey) return setSaved([]);
    try {
      const v = JSON.parse(readPref(savedKey, '[]'));
      setSaved(Array.isArray(v) ? v.filter(x => x && typeof x.id === 'number') : []);
    } catch {
      setSaved([]);
    }
  }, [savedKey]);

  // /town/<slug> pages (linked from search results) open on that town.
  useEffect(() => {
    const m = /^\/town\/([a-z0-9-]+)\/?$/.exec(window.location.pathname);
    const name = m && meta?.towns.find(t => townSlug(t) === m[1]);
    if (name) setTownState(name);
  }, [meta]);

  // Page title for the browser tab, history and bookmarks.
  useEffect(() => {
    const base = loc.route === 'overview' && town ? `${titleCase(town)} HDB Resale Prices` : ROUTE_TITLE[loc.route];
    document.title = `${base} | HDB Price Insights`;
  }, [loc.route, town]);

  // Drop saved picks the data no longer has.
  useEffect(() => {
    if (!meta) return;
    if (town && !meta.towns.includes(town)) setTownState('');
    if (flatType && !meta.flatTypes.includes(flatType)) setFlatTypeState('');
  }, [meta, town, flatType]);

  const setTown = useCallback((t: string) => {
    setTownState(t);
    writePref('hdb.town', t);
  }, []);
  const setFlatType = useCallback((f: string) => {
    setFlatTypeState(f);
    writePref('hdb.flatType', f);
  }, []);
  const setRange = useCallback((r: RangeId) => {
    setRangeState(r);
    writePref('hdb.range', r);
  }, []);

  const value = useMemo<Ctx>(() => {
    // The free page has no range buttons, so visitors always see the whole
    // dataset, from its first month to its latest.
    const months = user ? RANGES.find(r => r.id === range)?.months ?? null : null;
    const to = meta?.lastMonth;
    const from = meta ? (months ? shiftMonth(meta.lastMonth, -(months - 1)) : meta.firstMonth) : undefined;
    return {
      meta, metaError, route: loc.route, blockId: loc.blockId, next: loc.next,
      town, setTown, flatType, setFlatType, range, setRange,
      from: from && meta && from < meta.firstMonth ? meta.firstMonth : from,
      to,
      resetFilters: () => {
        setTown(DEFAULTS.town);
        setFlatType(DEFAULTS.flatType);
        setRange(DEFAULTS.range);
      },
      openBlock: id => {
        window.location.hash = `#/explore/${id}`;
      },
      saved,
      isSaved: id => saved.some(s => s.id === id),
      toggleSaved: h => {
        setSaved(prev => {
          const next = prev.some(s => s.id === h.id) ? prev.filter(s => s.id !== h.id) : [{...h, savedAt: new Date().toISOString()}, ...prev].slice(0, 100);
          if (savedKey) writePref(savedKey, JSON.stringify(next));
          return next;
        });
      },
    };
  }, [meta, metaError, loc, town, setTown, flatType, setFlatType, range, setRange, saved, savedKey, user]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp outside AppProvider');
  return ctx;
}
