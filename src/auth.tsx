// Sign-in for HDB Price Insights.
//
// Accounts are stored by our own server (server/auth.js): passwords are
// hashed there and the session lives in an HttpOnly cookie this code never
// sees. Google and Facebook sign-in go through the server too, and only show
// once their keys are set in .env (see README "Sign-in").
//
// Every page talks to auth only through useAuth().
import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';

export type Provider = 'email' | 'google' | 'facebook';
export const PROVIDER_LABEL: Record<Provider, string> = {email: 'email', google: 'Google', facebook: 'Facebook'};
export type User = {email: string; name: string; avatar: string | null; provider: Provider; hasPassword: boolean; termsVersion: string | null; createdAt: string};
export type Providers = {google: boolean; facebook: boolean};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(v: string) {
  if (!v.trim()) return 'Enter your email address.';
  if (!EMAIL_RE.test(v.trim())) return 'Enter an email like name@example.com.';
  return null;
}
export function validatePassword(v: string, isNew = false) {
  if (!v) return 'Enter your password.';
  if (v.length < 8) return isNew ? 'Use at least 8 characters.' : 'Passwords are at least 8 characters.';
  return null;
}

/** Fired by api.ts when the server says the session has ended. */
export const SIGNED_OUT_EVENT = 'hdb:signed-out';

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new Error('Can’t reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? 'Something went wrong. Try again.');
  return data as T;
}

type AuthCtx = {
  /** undefined while checking the session, null when signed out. */
  user: User | null | undefined;
  providers: Providers;
  termsVersion: string | null;
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signUp: (name: string, email: string, password: string, acceptTerms: boolean) => Promise<void>;
  /** Leaves the site for Google / Facebook, which send people back signed in. */
  signInWith: (provider: Exclude<Provider, 'email'>, opts: {acceptTerms: boolean; remember: boolean; next: string}) => void;
  updateName: (name: string) => Promise<void>;
  /** A picture id from shared/avatars.js, or null for initials. */
  updateAvatar: (avatar: string | null) => Promise<void>;
  acceptTerms: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  requestReset: (email: string) => Promise<string>;
};
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [providers, setProviders] = useState<Providers>({google: false, facebook: false});
  const [termsVersion, setTermsVersion] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', {credentials: 'same-origin', headers: {Accept: 'application/json'}});
      const d = await r.json();
      setUser(d.user ?? null);
      setTermsVersion(d.termsVersion ?? null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh();
    fetch('/api/auth/providers', {headers: {Accept: 'application/json'}})
      .then(r => r.json())
      .then(p => setProviders({google: !!p.google, facebook: !!p.facebook}))
      .catch(() => {});
    const onOut = () => setUser(null);
    // Coming back to the tab: check the session is still good.
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    window.addEventListener(SIGNED_OUT_EVENT, onOut);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(SIGNED_OUT_EVENT, onOut);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const value = useMemo<AuthCtx>(() => ({
    user,
    providers,
    termsVersion,
    signIn: async (email, password, remember) => {
      const d = await post<{user: User}>('login', {email: email.trim(), password, remember});
      setUser(d.user);
    },
    signUp: async (name, email, password, acceptTerms) => {
      const d = await post<{user: User}>('signup', {name, email: email.trim(), password, acceptTerms, remember: true});
      setUser(d.user);
    },
    signInWith: (provider, {acceptTerms, remember, next}) => {
      const q = new URLSearchParams({accept: acceptTerms ? '1' : '0', remember: remember ? '1' : '0', next});
      window.location.assign(`/api/auth/oauth/${provider}/start?${q}`);
    },
    updateName: async name => {
      const d = await post<{user: User}>('me', {name});
      setUser(d.user);
    },
    updateAvatar: async avatar => {
      const d = await post<{user: User}>('me', {avatar});
      setUser(d.user);
    },
    acceptTerms: async () => {
      const d = await post<{user: User}>('accept-terms', {acceptTerms: true});
      setUser(d.user);
    },
    deleteAccount: async () => {
      await post('delete', {confirm: 'DELETE'});
      setUser(null);
      window.location.hash = '#/login';
    },
    signOut: async () => {
      await post('logout', {}).catch(() => {});
      setUser(null);
      window.location.hash = '#/login';
    },
    requestReset: async email => {
      const d = await post<{message: string}>('forgot', {email: email.trim()});
      return d.message;
    },
  }), [user, providers, termsVersion]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
