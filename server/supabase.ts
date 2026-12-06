import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Pool, types, type PoolConfig } from 'pg';

// Keep PostgreSQL DATE (OID 1082) as YYYY-MM-DD string to prevent timezone shifts and Invalid Date truncation bugs
types.setTypeParser(1082, (val: string) => val);

let pgPool: Pool | null = null;
let supabaseAdmin: SupabaseClient | null = null;
let lastDatabaseUrlUsed = '';
let cachedConfigError: string | null = null;

function cleanEnvValue(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export interface ParsedPgConnection {
  host: string;
  port: number;
  user: string;
  password: string;
  rawPassword?: string;
  database: string;
  ssl: false | { rejectUnauthorized: false };
}

function parsePostgresConnectionString(rawUrl: string): {
  config?: ParsedPgConnection;
  error?: string;
} {
  const cleaned = cleanEnvValue(rawUrl);
  if (!cleaned) {
    return { error: 'DATABASE_URL is not configured.' };
  }

  const protoMatch = cleaned.match(/^postgres(?:ql)?:\/\/(.*)$/i);
  if (!protoMatch) {
    return {
      error:
        'DATABASE_URL must start with postgresql:// or postgres:// (check AI Studio Secrets).',
    };
  }

  const body = protoMatch[1];
  const lastAtIdx = body.lastIndexOf('@');
  if (lastAtIdx === -1) {
    return {
      error:
        'DATABASE_URL is missing the "@" separator between credentials and host.',
    };
  }

  const authPart = body.slice(0, lastAtIdx);
  const hostPathPart = body.slice(lastAtIdx + 1);

  const firstColonIdx = authPart.indexOf(':');
  if (firstColonIdx === -1) {
    return {
      error:
        'DATABASE_URL is missing the database password (expected user:password@host).',
    };
  }

  const rawUser = authPart.slice(0, firstColonIdx);
  const rawPassword = authPart.slice(firstColonIdx + 1);
  const user = safeDecodeURIComponent(rawUser).trim() || 'postgres';
  const password = safeDecodeURIComponent(rawPassword);

  if (
    !password ||
    /^\[?YOUR[_-]?(?:DB[_-]?)?PASSWORD\]?$/i.test(password.trim())
  ) {
    return {
      error:
        'DATABASE_URL still contains the placeholder password. Replace [YOUR_DB_PASSWORD] with your actual Supabase database password (without square brackets).',
    };
  }

  const qIdx = hostPathPart.indexOf('?');
  const hostAndPath = qIdx >= 0 ? hostPathPart.slice(0, qIdx) : hostPathPart;
  const slashIdx = hostAndPath.indexOf('/');
  const hostPort = slashIdx >= 0 ? hostAndPath.slice(0, slashIdx) : hostAndPath;
  const database =
    (slashIdx >= 0 ? hostAndPath.slice(slashIdx + 1) : '') || 'postgres';

  let host = hostPort;
  let port = 5432;
  if (hostPort.startsWith('[')) {
    // IPv6 host [::1]:5432
    const closeBracket = hostPort.indexOf(']');
    host = hostPort.slice(0, closeBracket + 1);
    const portPart = hostPort.slice(closeBracket + 2);
    if (portPart) port = Number(portPart) || 5432;
  } else {
    const colonIdx = hostPort.lastIndexOf(':');
    if (colonIdx > -1) {
      host = hostPort.slice(0, colonIdx);
      port = Number(hostPort.slice(colonIdx + 1)) || 5432;
    }
  }

  if (!host || host.includes('YOUR_PROJECT_REF')) {
    return {
      error:
        'DATABASE_URL still contains a placeholder host (YOUR_PROJECT_REF). Copy your real Supabase connection string.',
    };
  }

  const isLocal = host === '127.0.0.1' || host === 'localhost';
  return {
    config: {
      host,
      port,
      user,
      password,
      rawPassword,
      database,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    },
  };
}

function buildPoolFromParsed(cfg: ParsedPgConnection): Pool {
  const poolConfig: PoolConfig = {
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: cfg.ssl,
  };
  return new Pool(poolConfig);
}

function getSupabaseProjectRefFromUrl(): string | null {
  const url = getSupabaseUrl();
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function getSupabaseUrl(): string {
  return cleanEnvValue(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  );
}

export function getSupabasePublicKey(): string {
  return cleanEnvValue(
    process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY
  );
}

export function getSupabaseServiceRoleKey(): string {
  return cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getDatabaseUrl(): string {
  return cleanEnvValue(process.env.DATABASE_URL);
}

export function getMissingSupabaseEnvVars(): string[] {
  const missing: string[] = [];
  if (!getSupabaseUrl()) missing.push('SUPABASE_URL');
  if (!getSupabasePublicKey())
    missing.push('SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY)');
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

export function getDatabaseConfigDiagnostics(): {
  configured: boolean;
  hostType: 'session_pooler' | 'transaction_pooler' | 'direct_db' | 'other' | 'invalid' | 'unset';
  port: number | null;
  userHasProjectRef: boolean;
  projectRefMatchesSupabaseUrl: boolean;
  passwordWrappedInBrackets: boolean;
} {
  const raw = getDatabaseUrl();
  if (!raw) {
    return {
      configured: false,
      hostType: 'unset',
      port: null,
      userHasProjectRef: false,
      projectRefMatchesSupabaseUrl: false,
      passwordWrappedInBrackets: false,
    };
  }
  const parsed = parsePostgresConnectionString(raw);
  if (!parsed.config) {
    return {
      configured: true,
      hostType: 'invalid',
      port: null,
      userHasProjectRef: false,
      projectRefMatchesSupabaseUrl: false,
      passwordWrappedInBrackets: false,
    };
  }
  const { host, port, user, password } = parsed.config;
  const supabaseRef = getSupabaseProjectRefFromUrl();
  const userRef = user.startsWith('postgres.') ? user.slice('postgres.'.length) : '';
  const directMatch = host.match(/^db\.([a-z0-9-]+)\.supabase\.co$/i);
  const hostRef = directMatch?.[1] || '';
  let hostType: 'session_pooler' | 'transaction_pooler' | 'direct_db' | 'other' = 'other';
  if (host.includes('pooler.supabase.com')) {
    hostType = port === 6543 ? 'transaction_pooler' : 'session_pooler';
  } else if (directMatch) {
    hostType = 'direct_db';
  }
  return {
    configured: true,
    hostType,
    port,
    userHasProjectRef: userRef.length > 0,
    projectRefMatchesSupabaseUrl: Boolean(
      supabaseRef && (userRef === supabaseRef || hostRef === supabaseRef)
    ),
    passwordWrappedInBrackets:
      password.startsWith('[') && password.endsWith(']') && password.length > 2,
  };
}

export function getPgPool(): Pool | null {
  const connectionString = getDatabaseUrl();
  if (!connectionString) return null;

  if (pgPool && lastDatabaseUrlUsed === connectionString) {
    return pgPool;
  }

  lastDatabaseUrlUsed = connectionString;
  const parsed = parsePostgresConnectionString(connectionString);
  if (!parsed.config) {
    cachedConfigError = parsed.error || 'Invalid DATABASE_URL format.';
    return null;
  }

  cachedConfigError = null;
  pgPool = buildPoolFromParsed(parsed.config);
  return pgPool;
}

export function getLastDatabaseConfigError(): string | null {
  return cachedConfigError;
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

function maskEmailAddress(email: string): string {
  const clean = (email || '').trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return '(invalid)';
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  const prefix = local.length <= 2 ? local.charAt(0) : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export async function inspectAuthSyncDiagnostics(pool: Pool | null) {
  const admin = getSupabaseAdmin();
  let adminApiReachable = false;
  let adminApiError: string | null = null;
  let authUsers: Array<{
    id: string;
    email: string;
    emailConfirmed: boolean;
    banned: boolean;
    lastSignInAt: string | null;
  }> = [];

  if (admin) {
    try {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (error) {
        adminApiError = error.message;
      } else {
        adminApiReachable = true;
        authUsers = (data?.users || []).map((u: any) => ({
          id: u.id,
          email: (u.email || '').toLowerCase(),
          emailConfirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
          banned: Boolean(u.banned_until && new Date(u.banned_until).getTime() > Date.now()),
          lastSignInAt: u.last_sign_in_at || null,
        }));
      }
    } catch (err: any) {
      adminApiError = err?.message || 'Failed to list Supabase Auth users.';
    }
  } else {
    adminApiError = 'Supabase Admin client not configured.';
  }

  let profileRows: Array<{
    email: string;
    authUserId: string | null;
    profileActive: boolean;
    staffActive: boolean | null;
    roleSlug: string | null;
  }> = [];

  if (pool) {
    try {
      const res = await pool.query(
        `SELECT p.email, p.auth_user_id, p.active AS profile_active,
                s.active AS staff_active, r.slug AS role_slug
         FROM public.profiles p
         LEFT JOIN public.staff s ON s.profile_id = p.id
         LEFT JOIN public.roles r ON r.id = s.role_id
         ORDER BY p.created_at ASC`
      );
      profileRows = res.rows.map((r: any) => ({
        email: String(r.email || '').toLowerCase(),
        authUserId: r.auth_user_id ? String(r.auth_user_id) : null,
        profileActive: Boolean(r.profile_active),
        staffActive: r.staff_active === null ? null : Boolean(r.staff_active),
        roleSlug: r.role_slug || null,
      }));
    } catch {
      // ignore if schema not ready
    }
  }

  const authByEmail = new Map(authUsers.map((u) => [u.email, u]));
  const authById = new Map(authUsers.map((u) => [u.id, u]));
  const profileByEmail = new Map(profileRows.map((p) => [p.email, p]));
  const profileByAuthId = new Map(
    profileRows.filter((p) => p.authUserId).map((p) => [p.authUserId as string, p])
  );

  const profilesStatus = profileRows.map((p) => {
    const matchedAuth =
      (p.authUserId ? authById.get(p.authUserId) : undefined) || authByEmail.get(p.email);
    return {
      maskedEmail: maskEmailAddress(p.email),
      role: p.roleSlug,
      profileActive: p.profileActive,
      staffActive: p.staffActive,
      hasLinkedAuthUserId: Boolean(p.authUserId),
      supabaseAuthAccountExists: Boolean(matchedAuth),
      authUserIdMatchesProfile: Boolean(
        p.authUserId && matchedAuth && p.authUserId === matchedAuth.id
      ),
      emailConfirmed: Boolean(matchedAuth?.emailConfirmed),
      lastSignInAt: matchedAuth?.lastSignInAt || null,
    };
  });

  const authUsersStatus = authUsers.map((u) => {
    const matchedProfile = profileByAuthId.get(u.id) || profileByEmail.get(u.email);
    return {
      maskedEmail: maskEmailAddress(u.email),
      emailConfirmed: u.emailConfirmed,
      banned: u.banned,
      lastSignInAt: u.lastSignInAt,
      hasMatchingProfile: Boolean(matchedProfile),
      profileActive: Boolean(matchedProfile?.profileActive),
      staffActive: matchedProfile ? Boolean(matchedProfile.staffActive ?? true) : false,
      role: matchedProfile?.roleSlug || null,
      authUserIdMatchesProfile: Boolean(
        matchedProfile?.authUserId && matchedProfile.authUserId === u.id
      ),
    };
  });

  return {
    adminApiReachable,
    adminApiError,
    supabaseAuthUserCount: authUsers.length,
    profileCount: profileRows.length,
    profilesWithAuthUserIdCount: profileRows.filter((p) => Boolean(p.authUserId)).length,
    profilesStatus,
    authUsersStatus,
  };
}

async function querySchemaFromPool(pool: Pool) {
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

  const recordCounts: Record<string, number> = {};
  const countTargets = [
    'profiles',
    'staff',
    'roles',
    'customers',
    'products_services',
    'transactions',
    'service_orders',
    'payments',
    'receipts',
    'audit_logs',
  ];
  const presentTargets = countTargets.filter((t) => existingTables.includes(t));
  if (presentTargets.length > 0) {
    const sqlParts = presentTargets.map(
      (t) => `(SELECT COUNT(*)::int FROM public.${t}) AS "${t}"`
    );
    const countsRes = await pool.query(`SELECT ${sqlParts.join(', ')}`);
    const row = countsRes.rows[0] || {};
    for (const t of presentTargets) {
      recordCounts[t] = Number(row[t] ?? 0);
    }
  }

  return { existingTables, appliedMigrations, recordCounts };
}

export async function verifyPostgresSchema(): Promise<{
  connected: boolean;
  existingTables: string[];
  appliedMigrations: string[];
  recordCounts?: Record<string, number>;
  error?: string;
}> {
  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: 'DATABASE_URL is not configured.',
    };
  }

  const parsed = parsePostgresConnectionString(connectionString);
  if (!parsed.config) {
    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: parsed.error || 'Invalid DATABASE_URL format.',
    };
  }

  const pool = getPgPool();
  if (!pool) {
    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: cachedConfigError || 'DATABASE_URL could not be initialized.',
    };
  }

  try {
    const result = await querySchemaFromPool(pool);
    return {
      connected: true,
      existingTables: result.existingTables,
      appliedMigrations: result.appliedMigrations,
      recordCounts: result.recordCounts,
    };
  } catch (err: any) {
    const msg = err?.message || 'Database connection failed.';
    const errCode = String(err?.code || '');
    const isAuthFailure =
      errCode === '28P01' || msg.toLowerCase().includes('password authentication failed');
    const isNetworkUnreachable =
      errCode === 'ECONNREFUSED' ||
      errCode === 'ENETUNREACH' ||
      errCode === 'EHOSTUNREACH' ||
      errCode === 'ETIMEDOUT';

    const base = parsed.config;
    const unwrappedPass =
      base.password.startsWith('[') && base.password.endsWith(']') && base.password.length > 2
        ? base.password.slice(1, -1)
        : null;
    const directHostMatch = base.host.match(/^db\.([a-z0-9-]+)\.supabase\.co$/i);
    const projectRef = directHostMatch?.[1] || getSupabaseProjectRefFromUrl();
    const candidates: ParsedPgConnection[] = [];

    if (isAuthFailure) {
      const poolerUser =
        base.host.includes('pooler.supabase.com') &&
        base.user === 'postgres' &&
        projectRef
          ? `postgres.${projectRef}`
          : null;
      const rawDiffers =
        Boolean(base.rawPassword) && base.rawPassword !== base.password;

      if (unwrappedPass) {
        candidates.push({ ...base, password: unwrappedPass });
      }
      if (rawDiffers && base.rawPassword) {
        candidates.push({ ...base, password: base.rawPassword });
      }
      if (poolerUser) {
        candidates.push({ ...base, user: poolerUser });
        if (unwrappedPass) {
          candidates.push({ ...base, user: poolerUser, password: unwrappedPass });
        }
        if (rawDiffers && base.rawPassword) {
          candidates.push({ ...base, user: poolerUser, password: base.rawPassword });
        }
      }
    }

    if (isNetworkUnreachable && directHostMatch && projectRef) {
      // Direct db.<ref>.supabase.co resolves to IPv6 only; fall back to Supabase IPv4 Session Pooler
      const poolerHosts = [
        'aws-0-eu-west-1.pooler.supabase.com',
        'aws-1-eu-west-1.pooler.supabase.com',
        'aws-0-eu-west-2.pooler.supabase.com',
        'aws-1-eu-west-2.pooler.supabase.com',
      ];
      const poolerUser = `postgres.${projectRef}`;
      for (const pHost of poolerHosts) {
        candidates.push({ ...base, host: pHost, port: 5432, user: poolerUser });
        if (unwrappedPass) {
          candidates.push({
            ...base,
            host: pHost,
            port: 5432,
            user: poolerUser,
            password: unwrappedPass,
          });
        }
      }
    }

    let lastCandidateError: string | null = null;
    for (const candidate of candidates) {
      const testPool = buildPoolFromParsed(candidate);
      try {
        const result = await querySchemaFromPool(testPool);
        await pool.end().catch(() => {});
        pgPool = testPool;
        lastDatabaseUrlUsed = connectionString;
        cachedConfigError = null;
        return {
          connected: true,
          existingTables: result.existingTables,
          appliedMigrations: result.appliedMigrations,
        };
      } catch (candErr: any) {
        const candMsg = String(candErr?.message || '');
        if (
          !lastCandidateError ||
          candMsg.toLowerCase().includes('password authentication failed')
        ) {
          lastCandidateError = candMsg || lastCandidateError;
        }
        await testPool.end().catch(() => {});
      }
    }

    const effectiveError = lastCandidateError || msg;
    const effectiveAuthFail =
      isAuthFailure ||
      effectiveError.toLowerCase().includes('password authentication failed');

    return {
      connected: false,
      existingTables: [],
      appliedMigrations: [],
      error: effectiveAuthFail
        ? `${effectiveError}. Verify the database password in Supabase Dashboard (Project Settings -> Database), use the Session Pooler URI for IPv4 runtimes, remove square brackets [ ] around the password, and reset the database password if needed.`
        : effectiveError,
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
