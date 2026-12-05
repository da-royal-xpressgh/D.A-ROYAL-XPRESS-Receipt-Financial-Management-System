import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Pool } from 'pg';

let pgPool: Pool | null = null;
let supabaseAdmin: SupabaseClient | null = null;

export function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
}

export function getSupabasePublicKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
}

export function getSupabaseServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function getDatabaseUrl(): string {
  return (process.env.DATABASE_URL || '').trim();
}

export function getMissingSupabaseEnvVars(): string[] {
  const missing: string[] = [];
  if (!getSupabaseUrl()) missing.push('SUPABASE_URL');
  if (!getSupabasePublicKey()) missing.push('SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY)');
  if (!getSupabaseServiceRoleKey()) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!getDatabaseUrl()) missing.push('DATABASE_URL');
  return missing;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabasePublicKey());
}

export function isPostgresConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getPgPool(): Pool | null {
  const connectionString = getDatabaseUrl();
  if (!connectionString) return null;
  if (!pgPool) {
    const isLocal =
      connectionString.includes('127.0.0.1') || connectionString.includes('localhost');
    pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!url || !serviceKey) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return supabaseAdmin;
}

export async function verifySupabaseJwt(token: string): Promise<{
  authUserId: string;
  email: string;
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !token) return null;
  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user) return null;
    return {
      authUserId: data.user.id,
      email: data.user.email || '',
    };
  } catch {
    return null;
  }
}

export async function verifyPostgresSchema(): Promise<{
  connected: boolean;
  existingTables: string[];
  appliedMigrations: string[];
  error?: string;
}> {
  const pool = getPgPool();
  if (!pool) {
    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: 'DATABASE_URL is not configured.',
    };
  }

  try {
    const tablesRes = await pool.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
    );
    const existingTables = tablesRes.rows.map((r: any) => r.tablename as string);

    let appliedMigrations: string[] = [];
    if (existingTables.includes('darx_migration_history')) {
      const migRes = await pool.query(
        `SELECT version FROM public.darx_migration_history ORDER BY version ASC`
      );
      appliedMigrations = migRes.rows.map((r: any) => r.version as string);
    }

    return {
      connected: true,
      existingTables,
      appliedMigrations,
    };
  } catch (err: any) {
    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: err?.message || 'Database connection failed.',
    };
  }
}

const ALLOWED_STORAGE_BUCKETS = new Set([
  'company-assets',
  'staff-avatars',
  'receipt-attachments',
  'financial-documents',
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'text/csv',
]);

export async function uploadFileToSupabaseStorage(params: {
  bucket: string;
  storagePath: string;
  buffer: Buffer;
  contentType: string;
  upsert?: boolean;
}): Promise<{ publicUrl?: string; storagePath: string }> {
  if (!ALLOWED_STORAGE_BUCKETS.has(params.bucket)) {
    throw new Error(`Unsupported storage bucket: ${params.bucket}`);
  }
  if (!ALLOWED_MIME_TYPES.has(params.contentType)) {
    throw new Error(`Disallowed file content type: ${params.contentType}`);
  }
  if (params.buffer.byteLength > 10 * 1024 * 1024) {
    throw new Error('File exceeds 10 MB maximum upload limit.');
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    throw new Error('Supabase Storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  }

  const cleanPath = params.storagePath.replace(/^\/+/, '').replace(/\.\./g, '');
  const { error } = await admin.storage.from(params.bucket).upload(cleanPath, params.buffer, {
    contentType: params.contentType,
    upsert: Boolean(params.upsert),
  });
  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  if (params.bucket === 'company-assets') {
    const { data } = admin.storage.from(params.bucket).getPublicUrl(cleanPath);
    return { publicUrl: data.publicUrl, storagePath: cleanPath };
  }

  const { data: signed, error: signErr } = await admin.storage
    .from(params.bucket)
    .createSignedUrl(cleanPath, 3600);
  if (signErr) {
    return { storagePath: cleanPath };
  }
  return { publicUrl: signed.signedUrl, storagePath: cleanPath };
}

export async function getSignedAttachmentUrl(bucket: string, storagePath: string, expiresIn = 3600): Promise<string> {
  if (!ALLOWED_STORAGE_BUCKETS.has(bucket)) {
    throw new Error(`Unsupported storage bucket: ${bucket}`);
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    throw new Error('Supabase Storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  }
  if (bucket === 'company-assets') {
    return admin.storage.from(bucket).getPublicUrl(storagePath).data.publicUrl;
  }
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(storagePath, expiresIn);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate signed attachment URL.');
  }
  return data.signedUrl;
}
