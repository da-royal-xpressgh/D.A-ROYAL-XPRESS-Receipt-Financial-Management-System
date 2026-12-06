import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;
let cachedPublicConfig: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  authEnabled: boolean;
  dbMode: string;
} | null = null;

const REMEMBER_ME_KEY = 'darx_remember_me';

export function getRememberMePreference(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = window.localStorage.getItem(REMEMBER_ME_KEY);
  if (stored === 'false') return false;
  if (stored === 'true') return true;
  return true;
}

export function setRememberMePreference(remember: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(REMEMBER_ME_KEY, remember ? 'true' : 'false');
}

export function clearSupabaseStorageArtifacts(): void {
  if (typeof window === 'undefined') return;
  const stores = [window.localStorage, window.sessionStorage];
  for (const store of stores) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && key.startsWith('sb-')) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        store.removeItem(key);
      }
    } catch {
      // Ignore storage access failures in restricted browser modes
    }
  }
}

const dynamicAuthStorage = {
  getItem: (key: string): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      const primary = getRememberMePreference()
        ? window.localStorage
        : window.sessionStorage;
      const secondary = getRememberMePreference()
        ? window.sessionStorage
        : window.localStorage;
      const primaryVal = primary.getItem(key);
      if (primaryVal !== null) return primaryVal;
      // PKCE code-verifier or recovery link tokens may exist across storage tabs
      if (key.includes('code-verifier')) {
        return secondary.getItem(key);
      }
      return secondary.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    if (typeof window === 'undefined') return;
    try {
      const remember = getRememberMePreference();
      if (remember) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore quota/storage errors
    }
  },
  removeItem: (key: string): void => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore
    }
  },
};

function getBuildTimeConfig() {
  const url = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const key =
    (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ||
    (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    '';
  return { url: String(url).trim(), key: String(key).trim() };
}

function buildClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: dynamicAuthStorage,
    },
  });
}

export async function initSupabaseClient(): Promise<SupabaseClient | null> {
  if (supabaseClient) return supabaseClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const buildCfg = getBuildTimeConfig();
    let url = buildCfg.url;
    let key = buildCfg.key;

    if (!url || !key) {
      try {
        const res = await fetch('/api/config/public');
        if (res.ok) {
          const data = await res.json();
          cachedPublicConfig = {
            supabaseUrl: data.supabaseUrl || '',
            supabaseAnonKey: data.supabaseAnonKey || '',
            authEnabled: Boolean(data.authEnabled),
            dbMode: data.dbMode || 'json_fallback',
          };
          url = cachedPublicConfig.supabaseUrl;
          key = cachedPublicConfig.supabaseAnonKey;
        }
      } catch {
        // Server unavailable or offline; leave client unconfigured
      }
    } else {
      cachedPublicConfig = {
        supabaseUrl: url,
        supabaseAnonKey: key,
        authEnabled: true,
        dbMode: 'supabase',
      };
    }

    if (!url || !key) {
      return null;
    }

    supabaseClient = buildClient(url, key);
    return supabaseClient;
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;
  const { url, key } = getBuildTimeConfig();
  if (url && key) {
    supabaseClient = buildClient(url, key);
    return supabaseClient;
  }
  return null;
}

export async function getPublicBackendConfig() {
  if (!cachedPublicConfig) {
    await initSupabaseClient();
  }
  return cachedPublicConfig;
}

export async function getSupabaseSession(): Promise<Session | null> {
  const client = await initSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session || null;
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  const session = await getSupabaseSession();
  return session?.access_token || null;
}

export async function signInWithSupabasePassword(
  email: string,
  password: string,
  rememberMe = true
): Promise<{ session: Session | null; error?: string }> {
  setRememberMePreference(rememberMe);
  const client = await initSupabaseClient();
  if (!client) {
    return {
      session: null,
      error: 'Supabase Authentication is not configured in environment variables yet.',
    };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    return { session: null, error: error.message };
  }
  return { session: data.session };
}

export async function sendSupabasePasswordReset(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await initSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Supabase Authentication is not configured in environment variables yet.',
    };
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateSupabasePassword(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await initSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Supabase Authentication is not configured.',
    };
  }
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOutSupabase(): Promise<void> {
  const client = await initSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => {});
  }
  clearSupabaseStorageArtifacts();
}

export interface ParsedAuthUrlState {
  isRecoveryFlow: boolean;
  hasRecoveryTokenOrCode: boolean;
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

export function parseAuthUrlState(): ParsedAuthUrlState {
  if (typeof window === 'undefined') {
    return {
      isRecoveryFlow: false,
      hasRecoveryTokenOrCode: false,
      error: null,
      errorCode: null,
      errorDescription: null,
    };
  }
  const searchParams = new URLSearchParams(window.location.search || '');
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const type = hashParams.get('type') || searchParams.get('type') || '';
  const code = searchParams.get('code') || '';
  const accessToken = hashParams.get('access_token') || '';
  const error = hashParams.get('error') || searchParams.get('error');
  const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
  const errorDescription =
    hashParams.get('error_description') || searchParams.get('error_description');

  const pathname = window.location.pathname.toLowerCase();
  const isRecoveryFlow =
    pathname === '/reset-password' ||
    type === 'recovery' ||
    type === 'invite';

  return {
    isRecoveryFlow,
    hasRecoveryTokenOrCode: Boolean(
      code || accessToken || type === 'recovery' || type === 'invite'
    ),
    error,
    errorCode,
    errorDescription,
  };
}
