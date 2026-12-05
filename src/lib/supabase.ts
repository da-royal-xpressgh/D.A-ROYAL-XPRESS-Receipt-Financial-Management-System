import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;
let cachedPublicConfig: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  authEnabled: boolean;
  dbMode: string;
} | null = null;

function getBuildTimeConfig() {
  const url = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const key =
    (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ||
    (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    '';
  return { url: String(url).trim(), key: String(key).trim() };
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

    supabaseClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    return supabaseClient;
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;
  const { url, key } = getBuildTimeConfig();
  if (url && key) {
    supabaseClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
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

export async function getSupabaseAccessToken(): Promise<string | null> {
  const client = await initSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token || null;
}

export async function signInWithSupabasePassword(
  email: string,
  password: string
): Promise<{ session: Session | null; error?: string }> {
  const client = await initSupabaseClient();
  if (!client) {
    return { session: null, error: 'Supabase Authentication is not configured in environment variables yet.' };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    return { session: null, error: error.message };
  }
  return { session: data.session };
}

export async function sendSupabasePasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  const client = await initSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase Authentication is not configured in environment variables yet.' };
  }
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOutSupabase(): Promise<void> {
  const client = await initSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => {});
  }
}
