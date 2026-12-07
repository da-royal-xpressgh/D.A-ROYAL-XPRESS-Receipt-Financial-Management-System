import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import {
  AppError,
  getRepository,
  INITIAL_COMPANY_SETTINGS,
  type DatabaseRepository,
  type RepositoryUser,
} from './server/db';
import {
  buildGroundedAiSystemInstruction,
  classifyAssistantIntent,
} from './src/knowledge/companyKnowledge';
import {
  getDatabaseConfigDiagnostics,
  getMissingSupabaseEnvVars,
  getPgPool,
  getSignedAttachmentUrl,
  getSupabaseAdmin,
  getSupabasePublicKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  inspectAuthSyncDiagnostics,
  isPostgresConfigured,
  isSupabaseConfigured,
  uploadFileToSupabaseStorage,
  verifyPostgresSchema,
  verifySupabaseJwt,
} from './server/supabase';
import {
  cleanupVerifiedTestRecords,
  createLiveDatabaseBackupAndInventory,
} from './server/auditAndBackup';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

function isStrictSupabaseAuthActive(): boolean {
  return isSupabaseConfigured() && Boolean(getSupabaseServiceRoleKey());
}

function sanitizeUserForApi(user: RepositoryUser) {
  const { authUserId, profileUuid, ...safe } = user;
  return {
    ...safe,
    hasAuthAccount: Boolean(user.hasAuthAccount ?? authUserId),
  };
}

function handleRouteError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  console.error(fallbackMessage, err?.message || 'Unexpected server error');
  return res.status(500).json({
    success: false,
    error: err?.message || fallbackMessage,
  });
}

type AuthContextResult =
  | { status: 'authenticated'; user: RepositoryUser }
  | { status: 'missing_token'; httpStatus: 401; code: 'AUTH_REQUIRED'; error: string }
  | { status: 'invalid_token'; httpStatus: 401; code: 'INVALID_SESSION'; error: string }
  | { status: 'missing_profile'; httpStatus: 403; code: 'PROFILE_NOT_FOUND'; error: string }
  | { status: 'inactive_account'; httpStatus: 403; code: 'ACCOUNT_INACTIVE'; error: string };

async function resolveAuthContext(
  req: Request,
  repo: DatabaseRepository
): Promise<AuthContextResult> {
  if (isStrictSupabaseAuthActive()) {
    const authHeader = (req.headers.authorization || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return {
        status: 'missing_token',
        httpStatus: 401,
        code: 'AUTH_REQUIRED',
        error: 'Supabase authentication required. Sign in with your registered staff email and password.',
      };
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return {
        status: 'missing_token',
        httpStatus: 401,
        code: 'AUTH_REQUIRED',
        error: 'Supabase authentication required. Sign in with your registered staff email and password.',
      };
    }

    const verified = await verifySupabaseJwt(token);
    if (!verified) {
      return {
        status: 'invalid_token',
        httpStatus: 401,
        code: 'INVALID_SESSION',
        error: 'Your authentication session is invalid or expired. Please sign in again.',
      };
    }

    const lookup = await repo.resolveAuthUserStatus(verified.authUserId, verified.email);
    if (lookup.status === 'missing') {
      return {
        status: 'missing_profile',
        httpStatus: 403,
        code: 'PROFILE_NOT_FOUND',
        error:
          'Your Supabase account is authenticated, but no active staff profile exists in D.A ROYAL XPRESS. Contact an administrator.',
      };
    }
    if (lookup.status === 'inactive') {
      return {
        status: 'inactive_account',
        httpStatus: 403,
        code: 'ACCOUNT_INACTIVE',
        error:
          'Your staff account has been deactivated in D.A ROYAL XPRESS. Contact an administrator.',
      };
    }
    return { status: 'authenticated', user: lookup.user };
  }

  const userId = (req.headers['x-user-id'] as string | undefined)?.trim();
  const user = userId ? await repo.findUserById(userId) : await repo.getDefaultAdminUser();
  if (!user) {
    return {
      status: 'missing_profile',
      httpStatus: 403,
      code: 'PROFILE_NOT_FOUND',
      error:
        'Your Supabase account is authenticated, but no active staff profile exists in D.A ROYAL XPRESS. Contact an administrator.',
    };
  }
  return { status: 'authenticated', user };
}

async function resolveRequestUser(
  req: Request,
  repo: DatabaseRepository
): Promise<RepositoryUser | null> {
  const ctx = await resolveAuthContext(req, repo);
  if (ctx.status === 'authenticated') {
    return ctx.user;
  }
  if (ctx.status === 'missing_profile' || ctx.status === 'inactive_account') {
    throw new AppError(ctx.error, ctx.httpStatus);
  }
  return null;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Block direct HTTP access to internal server code, database files, backups, migrations, and env files
  app.use((req: Request, res: Response, next) => {
    const reqPath = (req.path || '').toLowerCase();
    const blockedPrefixes = [
      '/data',
      '/backups',
      '/server',
      '/supabase',
      '/scripts',
      '/.env',
      '/package.json',
      '/package-lock.json',
      '/qa_test_suite',
      '/tsconfig',
    ];
    if (blockedPrefixes.some((prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`) || reqPath.startsWith(`${prefix}.`))) {
      return res.status(403).json({ success: false, error: 'Access denied.' });
    }
    next();
  });

  // ============================================================================
  // 0. PUBLIC CONFIG & LIVE DATABASE HEALTH ENDPOINTS (NO SECRETS EXPOSED)
  // ============================================================================
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, status: 'up' });
  });

  app.get('/api/config/public', async (_req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      res.json({
        success: true,
        supabaseUrl: getSupabaseUrl(),
        supabaseAnonKey: getSupabasePublicKey(),
        authEnabled: isStrictSupabaseAuthActive(),
        dbMode: repo.getMode(),
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to read public configuration.');
    }
  });

  app.get('/api/system/db-status', async (_req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const missingEnvVars = getMissingSupabaseEnvVars();
      const pgStatus = isPostgresConfigured()
        ? await verifyPostgresSchema()
        : { connected: false, existingTables: [], appliedMigrations: [], error: 'DATABASE_URL is not configured.' };

      const authSync = await inspectAuthSyncDiagnostics(pgStatus.connected ? getPgPool() : null);

      res.json({
        success: true,
        dbMode: repo.getMode(),
        supabaseConfigured: isSupabaseConfigured(),
        authEnforced: isStrictSupabaseAuthActive(),
        postgresConnected: pgStatus.connected,
        tableCount: pgStatus.existingTables.length,
        existingTables: pgStatus.existingTables,
        appliedMigrations: pgStatus.appliedMigrations,
        recordCounts: (pgStatus as any).recordCounts || {},
        storageConfigured: Boolean(getSupabaseAdmin()),
        missingEnvVars,
        connectionDiagnostics: getDatabaseConfigDiagnostics(),
        authSync,
        error: pgStatus.error || null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to inspect database status.');
    }
  });

  // ============================================================================
  // 1. AUTHENTICATION & STAFF USERS
  // ============================================================================
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const authCtx = await resolveAuthContext(req, repo);
      if (authCtx.status !== 'authenticated') {
        return res.status(authCtx.httpStatus).json({
          success: false,
          code: authCtx.code,
          error: authCtx.error,
        });
      }
      res.json({ success: true, user: sanitizeUserForApi(authCtx.user) });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load current user.');
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const authCtx = await resolveAuthContext(req, repo);
        if (authCtx.status !== 'authenticated') {
          return res.status(authCtx.httpStatus).json({
            success: false,
            code: authCtx.code,
            error: authCtx.error,
          });
        }
        const currentUser = authCtx.user;
        await repo.recordAudit(
          currentUser,
          'USER_LOGIN',
          'AUTH',
          `Authenticated operator session verified: ${currentUser.name} (${currentUser.role})`,
          currentUser.id
        );
        return res.json({ success: true, user: sanitizeUserForApi(currentUser) });
      }

      const { userId, email } = req.body;
      const user = await repo.login({ userId, email });
      res.json({ success: true, user: sanitizeUserForApi(user) });
    } catch (err) {
      handleRouteError(res, err, 'Login failed.');
    }
  });

  app.post('/api/auth/register', async (_req: Request, res: Response) => {
    return res.status(403).json({
      success: false,
      code: 'PUBLIC_REGISTRATION_DISABLED',
      error:
        'Unrestricted public self-registration is disabled. D.A ROYAL XPRESS staff accounts must be provisioned by an authorized Administrator. Submit a staff access request or contact your administrator.',
    });
  });

  app.post('/api/auth/access-request', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const body = req.body || {};

      const fullName = String(body.fullName || body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const department = String(body.department || 'Operations').trim() || 'Operations';
      const requestedRole = String(body.requestedRole || 'staff').trim().toLowerCase() || 'staff';
      const notes = String(body.notes || '').trim();

      if (fullName.length < 2 || fullName.length > 120) {
        return res.status(400).json({
          success: false,
          error: 'Full name must be between 2 and 120 characters.',
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'Enter a valid work email address.',
        });
      }

      if (phone.length < 7 || phone.length > 30) {
        return res.status(400).json({
          success: false,
          error: 'Enter a valid contact phone number.',
        });
      }

      // Strictly prevent visitors from requesting Administrator or IT System Admin privileges
      if (
        requestedRole === 'admin' ||
        requestedRole === 'it_system_admin' ||
        body.isAdmin === true
      ) {
        return res.status(403).json({
          success: false,
          error:
            'Administrator and system-level privileges cannot be requested through onboarding forms. Select a standard staff role.',
        });
      }

      const allowedRequestedRoles = new Set([
        'staff',
        'receptionist',
        'customer_service_officer',
        'sales_marketing_officer',
        'records_officer',
        'finance_officer',
        'operations_manager',
      ]);
      const safeRequestedRole = allowedRequestedRoles.has(requestedRole) ? requestedRole : 'staff';

      // Duplicate check against active & inactive staff profiles
      const existingUsers = await repo.getUsers();
      if (existingUsers.some((u) => String(u.email || '').trim().toLowerCase() === email)) {
        return res.status(409).json({
          success: false,
          error:
            'A staff profile with this email already exists. Please sign in or use Forgot Password if you need to reset your credentials.',
        });
      }

      const requestRecord = await repo.createAccessRequest({
        fullName,
        email,
        phone,
        department,
        requestedRole: safeRequestedRole,
        notes,
      });

      return res.status(201).json({
        success: true,
        request: requestRecord,
        message:
          'Your staff access request has been submitted for Administrator approval. Once approved and provisioned, you will receive sign-in access.',
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to submit staff access request.');
    }
  });

  app.get('/api/auth/access-requests', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (
        currentUser.role !== 'admin' &&
        !(await repo.checkPermission(currentUser, 'staff:create')) &&
        !(await repo.checkPermission(currentUser, 'staff:view'))
      ) {
        return res.status(403).json({
          success: false,
          error: 'Only authorized administrators can review staff access requests.',
        });
      }
      const requests = await repo.getAccessRequests();
      res.json({ success: true, requests });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load staff access requests.');
    }
  });

  app.post('/api/auth/access-requests/:id/approve', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:create'))) {
        return res.status(403).json({
          success: false,
          error: 'Only administrators can approve staff access requests.',
        });
      }
      const updated = await repo.resolveAccessRequest(
        currentUser,
        req.params.id,
        'approved',
        String(req.body?.note || '')
      );
      res.json({ success: true, request: updated });
    } catch (err) {
      handleRouteError(res, err, 'Failed to approve access request.');
    }
  });

  app.post('/api/auth/access-requests/:id/decline', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:create'))) {
        return res.status(403).json({
          success: false,
          error: 'Only administrators can decline staff access requests.',
        });
      }
      const updated = await repo.resolveAccessRequest(
        currentUser,
        req.params.id,
        'declined',
        String(req.body?.note || '')
      );
      res.json({ success: true, request: updated, message: 'Staff access request declined.' });
    } catch (err) {
      handleRouteError(res, err, 'Failed to decline access request.');
    }
  });

  app.get('/api/users', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser) {
          return res.status(401).json({ success: false, error: 'Authentication required.' });
        }
        if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:view'))) {
          return res.json({ success: true, users: [sanitizeUserForApi(currentUser)] });
        }
      }
      const users = await repo.getUsers();
      res.json({ success: true, users: users.map(sanitizeUserForApi) });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch staff users.');
    }
  });

  app.post('/api/users', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:create'))) {
        return res.status(403).json({ success: false, error: 'Only administrators can create staff accounts.' });
      }

      const {
        name,
        email,
        phone,
        department,
        password,
        sendInvite,
        customPermissions,
        accessRequestId,
        inviteRedirectTo,
      } = req.body || {};
      const cleanName = String(name || '').trim();
      const requestedRole = String(req.body?.role || 'staff').trim() || 'staff';
      if (requestedRole.toLowerCase() === 'admin' && currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only an Administrator can provision Administrator accounts.' });
      }

      if (cleanName.length < 2 || cleanName.length > 120) {
        return res.status(400).json({ success: false, error: 'Staff full name must be between 2 and 120 characters.' });
      }

      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({ success: false, error: 'Enter a valid staff email address.' });
      }

      // Check for existing staff profile BEFORE provisioning Supabase Auth to prevent duplicate profiles
      const existingUsers = await repo.getUsers();
      if (existingUsers.some((u) => String(u.email || '').trim().toLowerCase() === normalizedEmail)) {
        return res.status(409).json({
          success: false,
          error:
            'A staff profile with this email already exists. Use "Provision Login" on the existing profile instead of creating a duplicate.',
        });
      }

      if (password !== undefined && password !== '') {
        const pwd = String(password);
        if (pwd.length < 8 || pwd.length > 128 || !/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) {
          return res.status(400).json({
            success: false,
            error: 'Password must be at least 8 characters and include both letters and numbers.',
          });
        }
      }

      let authUserId: string | undefined;
      let createdNewAuthUser = false;

      const adminClient = getSupabaseAdmin();
      if (adminClient && normalizedEmail) {
        if (password && String(password).length >= 8) {
          const { data, error } = await adminClient.auth.admin.createUser({
            email: normalizedEmail,
            password: String(password),
            email_confirm: true,
            user_metadata: { name: cleanName, full_name: cleanName, role: requestedRole },
            app_metadata: { role: requestedRole },
          });
          if (error) {
            if (error.message.toLowerCase().includes('already') || (error as any).status === 422) {
              const { data: listed } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });
              const existingAuth = (listed?.users || []).find(
                (u) => (u.email || '').trim().toLowerCase() === normalizedEmail
              );
              authUserId = existingAuth?.id;
              if (authUserId) {
                await adminClient.auth.admin.updateUserById(authUserId, {
                  password: String(password),
                  email_confirm: true,
                  user_metadata: { name: cleanName, full_name: cleanName, role: requestedRole },
                  app_metadata: { role: requestedRole },
                }).catch(() => {});
              }
            } else {
              throw new AppError(`Supabase Auth provisioning failed: ${error.message}`, 400);
            }
          } else {
            authUserId = data?.user?.id;
            createdNewAuthUser = Boolean(authUserId);
          }
        } else if (sendInvite) {
          const safeRedirect =
            typeof inviteRedirectTo === 'string' && /^https?:\/\//i.test(inviteRedirectTo)
              ? inviteRedirectTo
              : undefined;
          const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
            normalizedEmail,
            {
              data: { name: cleanName, full_name: cleanName, role: requestedRole },
              ...(safeRedirect ? { redirectTo: safeRedirect } : {}),
            }
          );
          if (error) {
            if (error.message.toLowerCase().includes('already')) {
              const { data: listed } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });
              const existingAuth = (listed?.users || []).find(
                (u) => (u.email || '').trim().toLowerCase() === normalizedEmail
              );
              authUserId = existingAuth?.id;
            } else {
              throw new AppError(`Supabase Auth invite failed: ${error.message}`, 400);
            }
          } else {
            authUserId = data?.user?.id;
            createdNewAuthUser = Boolean(authUserId);
          }
        }
      }

      try {
        const newUser = await repo.createUser(currentUser, {
          name: cleanName,
          email: normalizedEmail,
          role: requestedRole,
          phone,
          department,
          customPermissions,
          authUserId,
        });
        if (accessRequestId) {
          await repo
            .resolveAccessRequest(currentUser, String(accessRequestId), 'approved', 'Provisioned staff account')
            .catch(() => {});
        }
        res.status(201).json({
          success: true,
          user: sanitizeUserForApi(newUser),
          message: sendInvite
            ? `Staff profile created and Supabase onboarding invite sent to ${normalizedEmail}.`
            : authUserId
            ? `Staff account and Supabase login provisioned for ${cleanName}.`
            : `Staff profile created for ${cleanName}.`,
        });
      } catch (dbErr) {
        if (adminClient && createdNewAuthUser && authUserId) {
          await adminClient.auth.admin.deleteUser(authUserId).catch(() => {});
        }
        throw dbErr;
      }
    } catch (err) {
      handleRouteError(res, err, 'Failed to create staff account.');
    }
  });

  app.post('/api/users/:id/provision-auth', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const canProvision =
        currentUser.role === 'admin' ||
        ((await repo.checkPermission(currentUser, 'staff:create')) &&
          (await repo.checkPermission(currentUser, 'staff:edit')));
      if (!canProvision) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions: only administrators can provision staff authentication credentials.',
        });
      }

      const allUsers = await repo.getUsers();
      const targetUser = allUsers.find((u) => u.id === req.params.id);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'Staff profile not found.' });
      }
      if (targetUser.role === 'admin' && currentUser.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Only an Administrator can manage authentication for Administrator accounts.',
        });
      }

      const { password, sendInvite, inviteRedirectTo } = req.body || {};
      const cleanEmail = String(targetUser.email || '').trim().toLowerCase();
      if (!cleanEmail) {
        return res.status(400).json({ success: false, error: 'Staff profile does not have a valid email address.' });
      }

      const hasPassword = typeof password === 'string' && password.length > 0;
      if (hasPassword) {
        if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
          return res.status(400).json({
            success: false,
            error: 'Password must be at least 8 characters and include both letters and numbers.',
          });
        }
      } else if (!sendInvite) {
        return res.status(400).json({
          success: false,
          error: 'Provide an initial password (minimum 8 characters with letters and numbers) or choose to send a setup invite email.',
        });
      }

      const adminClient = getSupabaseAdmin();
      if (!adminClient) {
        return res.status(503).json({
          success: false,
          error: 'Supabase Admin authentication is not configured on this server.',
        });
      }

      const { data: listed, error: listErr } = await adminClient.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      if (listErr) {
        throw new AppError(`Unable to query Supabase Auth directory: ${listErr.message}`, 500);
      }

      const existingAuth = (listed?.users || []).find(
        (u) => (u.email || '').trim().toLowerCase() === cleanEmail
      );

      let authUserId: string | undefined = existingAuth?.id;
      let createdNewAuth = false;

      if (existingAuth) {
        if (hasPassword) {
          const { error: updErr } = await adminClient.auth.admin.updateUserById(existingAuth.id, {
            password,
            email_confirm: true,
            app_metadata: { role: targetUser.role },
            user_metadata: { name: targetUser.name, full_name: targetUser.name, role: targetUser.role },
          });
          if (updErr) {
            throw new AppError(`Failed to update staff password in Supabase Auth: ${updErr.message}`, 400);
          }
        }
      } else if (hasPassword) {
        const { data, error: createErr } = await adminClient.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: { name: targetUser.name, full_name: targetUser.name, role: targetUser.role },
          app_metadata: { role: targetUser.role },
        });
        if (createErr || !data?.user?.id) {
          throw new AppError(`Failed to provision Supabase Auth account: ${createErr?.message || 'Unknown error'}`, 400);
        }
        authUserId = data.user.id;
        createdNewAuth = true;
      } else if (sendInvite) {
        const redirectTo =
          typeof inviteRedirectTo === 'string' && inviteRedirectTo.startsWith('http')
            ? inviteRedirectTo
            : undefined;
        const { data, error: invErr } = await adminClient.auth.admin.inviteUserByEmail(cleanEmail, {
          data: { name: targetUser.name, full_name: targetUser.name, role: targetUser.role },
          ...(redirectTo ? { redirectTo } : {}),
        });
        if (invErr || !data?.user?.id) {
          throw new AppError(`Failed to send Supabase Auth invite: ${invErr?.message || 'Unknown error'}`, 400);
        }
        authUserId = data.user.id;
        createdNewAuth = true;
      }

      if (!authUserId) {
        throw new AppError('Unable to resolve verified Supabase Auth UUID for staff member.', 500);
      }

      try {
        const updatedUser = await repo.provisionStaffAuthLink(currentUser, targetUser.id, authUserId);
        return res.json({
          success: true,
          user: sanitizeUserForApi(updatedUser),
          message: sendInvite && !hasPassword
            ? `Password setup invite sent and linked to ${targetUser.name}.`
            : `Login credentials provisioned and linked to ${targetUser.name}.`,
        });
      } catch (dbErr) {
        if (createdNewAuth) {
          await adminClient.auth.admin.deleteUser(authUserId).catch(() => {});
        }
        throw dbErr;
      }
    } catch (err) {
      handleRouteError(res, err, 'Failed to provision staff authentication.');
    }
  });

  app.put('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:edit'))) {
        return res.status(403).json({ success: false, error: 'Only administrators can edit user accounts.' });
      }

      const allUsers = await repo.getUsers();
      const targetUser = allUsers.find((u) => u.id === req.params.id || u.profileUuid === req.params.id);
      if (!targetUser) {
        return res.status(404).json({ success: false, error: 'Staff account not found.' });
      }
      if (targetUser.role === 'admin' && currentUser.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Only an Administrator can modify Administrator accounts.',
        });
      }

      const incomingRole =
        req.body?.role !== undefined ? String(req.body.role).trim().toLowerCase() : undefined;
      if (incomingRole === 'admin' && currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only an Administrator can assign the Administrator role.' });
      }
      if (
        (incomingRole && incomingRole !== targetUser.role.toLowerCase()) ||
        req.body?.customPermissions !== undefined
      ) {
        if (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:assign_roles'))) {
          return res.status(403).json({
            success: false,
            error: 'Insufficient permissions to modify staff roles or custom permissions.',
          });
        }
      }

      const incomingEmail =
        req.body?.email !== undefined ? String(req.body.email).trim().toLowerCase() : undefined;
      if (incomingEmail !== undefined) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incomingEmail)) {
          return res.status(400).json({ success: false, error: 'Please enter a valid staff email address.' });
        }
        const duplicateUser = allUsers.find(
          (u) => u.id !== targetUser.id && String(u.email || '').trim().toLowerCase() === incomingEmail
        );
        if (duplicateUser) {
          return res.status(409).json({
            success: false,
            error: 'Another staff account already uses this email address.',
          });
        }
      }

      const incomingName =
        req.body?.name !== undefined ? String(req.body.name).trim() || targetUser.name : targetUser.name;
      const nextEmail = incomingEmail ?? String(targetUser.email || '').trim().toLowerCase();
      const nextRole = incomingRole || targetUser.role;

      const emailChanged = nextEmail !== String(targetUser.email || '').trim().toLowerCase();
      const identityChanged =
        emailChanged || incomingName !== targetUser.name || nextRole !== targetUser.role;

      const adminClient = getSupabaseAdmin();
      if (adminClient && targetUser.authUserId && identityChanged) {
        const { error: authSyncErr } = await adminClient.auth.admin.updateUserById(targetUser.authUserId, {
          ...(emailChanged ? { email: nextEmail, email_confirm: true } : {}),
          user_metadata: { name: incomingName, full_name: incomingName, role: nextRole },
          app_metadata: { role: nextRole },
        });
        if (authSyncErr) {
          throw new AppError(`Failed to sync staff login credentials: ${authSyncErr.message}`, 400);
        }
      }

      const user = await repo.updateUser(currentUser, req.params.id, {
        ...req.body,
        ...(incomingEmail !== undefined ? { email: incomingEmail } : {}),
      });
      res.json({ success: true, user: sanitizeUserForApi(user) });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update staff account.');
    }
  });

  app.delete('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can delete staff accounts.' });
      }
      const result = await repo.deleteUser(currentUser, req.params.id);
      res.json({ success: true, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete staff account.');
    }
  });

  // ============================================================================
  // 1b. SYSTEM ROLES & PERMISSIONS
  // ============================================================================
  app.get('/api/roles', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser) return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const data = await repo.getRoles();
      res.json({ success: true, roles: data.roles, permissions: data.permissions });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load roles.');
    }
  });

  app.post('/api/roles', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'roles:manage_permissions')))) {
        return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can create system roles.' });
      }
      const role = await repo.createRole(currentUser, req.body);
      res.json({ success: true, role, message: `Role "${role.name}" created successfully.` });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create role.');
    }
  });

  app.put('/api/roles/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'roles:manage_permissions')))) {
        return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can edit system roles.' });
      }
      const role = await repo.updateRole(currentUser, req.params.id, req.body);
      res.json({ success: true, role, message: `Role "${role.name}" updated successfully.` });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update role.');
    }
  });

  app.delete('/api/roles/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'roles:manage_permissions')))) {
        return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can delete roles.' });
      }
      const result = await repo.deleteRole(currentUser, req.params.id);
      res.json({ success: true, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete role.');
    }
  });

  app.post('/api/roles/:id/toggle', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'roles:manage_permissions')))) {
        return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can modify role status.' });
      }
      const role = await repo.toggleRole(currentUser, req.params.id);
      res.json({
        success: true,
        role,
        message: `Role "${role.name}" is now ${role.active ? 'Active' : 'Deactivated'}.`,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to toggle role.');
    }
  });

  app.post('/api/roles/:id/duplicate', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'roles:manage_permissions')))) {
        return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can duplicate roles.' });
      }
      const role = await repo.duplicateRole(currentUser, req.params.id, req.body?.name);
      res.json({ success: true, role, message: `Role "${role.name}" created from template.` });
    } catch (err) {
      handleRouteError(res, err, 'Failed to duplicate role.');
    }
  });

  // ============================================================================
  // 2. COMPANY SETTINGS & LOGO (USES SUPABASE STORAGE WHEN CONFIGURED)
  // ============================================================================
  app.get('/api/settings', async (_req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const settings = await repo.getSettings();
      res.json({ success: true, settings });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load company settings.');
    }
  });

  app.put('/api/settings', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can update company settings.' });
      }
      const settings = await repo.updateSettings(currentUser, req.body);
      res.json({ success: true, settings });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update settings.');
    }
  });

  app.post('/api/settings/logo', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can upload the official logo.' });
      }
      const { logoDataUrl } = req.body;
      if (logoDataUrl === undefined) {
        return res.status(400).json({ success: false, error: 'No logo data provided.' });
      }

      let finalLogoUrl = String(logoDataUrl);
      let storagePath = '';

      // If resetting to empty, clear stored custom URL
      if (finalLogoUrl && finalLogoUrl.startsWith('data:image/') && getSupabaseAdmin()) {
        const match = finalLogoUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          const mimeType = match[1];
          const base64Body = match[2];
          const ext = mimeType.includes('svg')
            ? 'svg'
            : mimeType.includes('png')
            ? 'png'
            : mimeType.includes('webp')
            ? 'webp'
            : 'jpg';
          const buffer = Buffer.from(base64Body, 'base64');
          const uploaded = await uploadFileToSupabaseStorage({
            bucket: 'company-assets',
            storagePath: `branding/official-logo-${Date.now()}.${ext}`,
            buffer,
            contentType: mimeType,
            upsert: true,
          });
          if (uploaded.publicUrl) {
            finalLogoUrl = uploaded.publicUrl;
            storagePath = uploaded.storagePath;
            await repo.recordAttachment(currentUser, {
              bucketId: 'company-assets',
              storagePath,
              fileName: `official-logo.${ext}`,
              mimeType,
              sizeBytes: buffer.byteLength,
              entityType: 'company_logo',
              entityId: '1',
              isPublic: true,
            });
          }
        }
      }

      const saved = await repo.saveLogo(currentUser, finalLogoUrl, storagePath);
      res.json({ success: true, logoUrl: saved.logoUrl, message: 'Official logo saved successfully.' });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save company logo.');
    }
  });

  // ============================================================================
  // 2b. SUPABASE STORAGE ATTACHMENTS (PRIVATE BUCKETS + SIGNED URLS)
  // ============================================================================
  app.get('/api/attachments', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const attachments = await repo.getAttachments(
        req.query.entityType as string | undefined,
        req.query.entityId as string | undefined
      );
      res.json({ success: true, attachments });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load attachments.');
    }
  });

  const ALLOWED_ATTACHMENT_BUCKETS = new Set([
    'company-assets',
    'staff-avatars',
    'receipt-attachments',
    'financial-documents',
  ]);
  const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

  app.post('/api/attachments', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required to upload files.' });
      }
      const { bucket, fileName, contentType, base64Data, entityType, entityId } = req.body;
      if (!bucket || !fileName || !contentType || !base64Data || !entityType || !entityId) {
        return res.status(400).json({ success: false, error: 'Missing required file upload metadata.' });
      }
      if (!ALLOWED_ATTACHMENT_BUCKETS.has(String(bucket))) {
        return res.status(400).json({ success: false, error: 'Invalid storage bucket specified.' });
      }
      if (
        bucket === 'company-assets' &&
        currentUser.role !== 'admin' &&
        !(await repo.checkPermission(currentUser, 'settings:edit_company'))
      ) {
        return res.status(403).json({ success: false, error: 'Insufficient permissions to upload company assets.' });
      }
      const rawBase64 = String(base64Data).includes(',') ? String(base64Data).split(',')[1] : String(base64Data);
      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.byteLength <= 0 || buffer.byteLength > MAX_ATTACHMENT_BYTES) {
        return res.status(400).json({ success: false, error: 'Attachment file must be between 1 byte and 10 MB.' });
      }
      const safeFileName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
      const safeEntityType = String(entityType).replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeEntityId = String(entityId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const storagePath = `${safeEntityType}/${safeEntityId}/${Date.now()}-${safeFileName}`;

      const uploaded = await uploadFileToSupabaseStorage({
        bucket,
        storagePath,
        buffer,
        contentType,
        upsert: false,
      });

      const attachment = await repo.recordAttachment(currentUser, {
        bucketId: bucket,
        storagePath: uploaded.storagePath,
        fileName: safeFileName,
        mimeType: contentType,
        sizeBytes: buffer.byteLength,
        entityType,
        entityId,
        isPublic: bucket === 'company-assets',
      });
      await repo.recordAudit(
        currentUser,
        'ATTACHMENT_UPLOADED',
        'SETTINGS',
        `Uploaded ${safeFileName} to bucket ${bucket} (${entityType}:${entityId})`,
        attachment.id
      );

      res.json({ success: true, attachment, url: uploaded.publicUrl || null });
    } catch (err) {
      handleRouteError(res, err, 'Failed to upload attachment.');
    }
  });

  app.get('/api/attachments/:id/url', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const att = await repo.getAttachmentById(req.params.id);
      if (!att) return res.status(404).json({ success: false, error: 'Attachment not found.' });
      const url = await getSignedAttachmentUrl(att.bucketId, att.storagePath, 3600);
      res.json({ success: true, url });
    } catch (err) {
      handleRouteError(res, err, 'Failed to generate signed URL.');
    }
  });

  // ============================================================================
  // 3. CUSTOMERS
  // ============================================================================
  app.get('/api/customers', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'customers:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view customers.' });
        }
      }
      const includeArchived = req.query.includeArchived === 'true';
      const customers = await repo.getCustomers(includeArchived);
      res.json({ success: true, customers });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch customers.');
    }
  });

  app.post('/api/customers', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'customers:create'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to create customers.' });
      }
      const result = await repo.createCustomer(currentUser, req.body);
      res.json({ success: true, customer: result.customer, duplicateWarning: result.duplicateWarning });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create customer.');
    }
  });

  app.put('/api/customers/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'customers:edit'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to edit customers.' });
      }
      const customer = await repo.updateCustomer(currentUser, req.params.id, req.body);
      res.json({ success: true, customer });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update customer.');
    }
  });

  app.delete('/api/customers/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can delete customer records.' });
      }
      const result = await repo.deleteCustomer(currentUser, req.params.id);
      res.json({ success: true, isArchived: result.isArchived, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete customer.');
    }
  });

  // ============================================================================
  // 4. PRODUCTS & SERVICES CATALOGUE
  // ============================================================================
  app.get('/api/products', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser) return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const products = await repo.getProducts();
      res.json({ success: true, products });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch products.');
    }
  });

  app.post('/api/products', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      const canManageCatalogue =
        currentUser &&
        (currentUser.role === 'admin' ||
          (await repo.checkPermission(currentUser, 'orders:manage')) ||
          (await repo.checkPermission(currentUser, 'settings:edit_company')));
      if (!canManageCatalogue) {
        return res.status(403).json({ success: false, error: 'Not authorized to add catalogue items.' });
      }
      const product = await repo.createProduct(currentUser, req.body);
      res.json({ success: true, product });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create product.');
    }
  });

  app.put('/api/products/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      const canManageCatalogue =
        currentUser &&
        (currentUser.role === 'admin' ||
          (await repo.checkPermission(currentUser, 'orders:manage')) ||
          (await repo.checkPermission(currentUser, 'settings:edit_company')));
      if (!canManageCatalogue) {
        return res.status(403).json({ success: false, error: 'Not authorized to modify catalogue items.' });
      }
      const product = await repo.updateProduct(currentUser, req.params.id, req.body);
      res.json({ success: true, product });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update product.');
    }
  });

  // ============================================================================
  // 5. TRANSACTIONS & SERVICE ORDERS
  // ============================================================================
  app.get('/api/transactions', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'transactions:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view transactions.' });
        }
      }
      const transactions = await repo.getTransactions();
      res.json({ success: true, transactions });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch transactions.');
    }
  });

  app.post('/api/transactions', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'transactions:create'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to create transactions.' });
      }
      const { transaction } = await repo.createTransaction(currentUser, req.body);
      res.json({ success: true, transaction });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create transaction.');
    }
  });

  app.put('/api/transactions/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (
        !currentUser ||
        (!(await repo.checkPermission(currentUser, 'transactions:edit')) &&
          !(await repo.checkPermission(currentUser, 'orders:update_status')))
      ) {
        return res.status(403).json({ success: false, error: 'Not authorized to update transactions.' });
      }
      const transaction = await repo.updateTransaction(currentUser, req.params.id, req.body);
      res.json({ success: true, transaction });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update transaction.');
    }
  });

  app.delete('/api/transactions/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Only administrators are authorized to delete transactions / service orders.',
        });
      }
      const result = await repo.deleteTransaction(currentUser, req.params.id);
      res.json({ success: true, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete transaction.');
    }
  });

  app.post('/api/transactions/clear-all', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'Only administrators are authorized to clear service orders.',
        });
      }
      const result = await repo.clearAllTransactions(currentUser);
      res.json({ success: true, count: result.count, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to clear service orders.');
    }
  });

  // ============================================================================
  // 6. PAYMENTS & RECEIPTS
  // ============================================================================
  app.get('/api/payments', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'finance:view_payments'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view payments.' });
        }
      }
      const payments = await repo.getPayments();
      res.json({ success: true, payments });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch payments.');
    }
  });

  app.post('/api/payments', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'finance:record_payments'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to record payments.' });
      }
      const result = await repo.recordPayment(currentUser, req.body);
      res.json({
        success: true,
        payment: result.payment,
        receipt: result.receipt,
        transaction: result.transaction,
        cachedDuplicate: Boolean(result.cachedDuplicate),
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to record payment.');
    }
  });

  app.post('/api/receipts/generate', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'receipts:create'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to issue official receipts.' });
      }
      const result = await repo.generateReceiptForPayment(currentUser, {
        paymentId: req.body?.paymentId,
        notes: req.body?.notes,
      });
      res.status(201).json({
        success: true,
        receipt: result.receipt,
        payment: result.payment,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to generate official receipt.');
    }
  });

  app.get('/api/receipts', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'receipts:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view receipts.' });
        }
      }
      const includeArchived = req.query.includeArchived === 'true';
      const receipts = await repo.getReceipts(includeArchived);
      res.json({ success: true, receipts });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch receipts.');
    }
  });

  app.get('/api/receipts/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'receipts:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view receipts.' });
        }
      }
      const receipt = await repo.getReceipt(req.params.id);
      if (!receipt) return res.status(404).json({ success: false, error: 'Receipt not found.' });
      res.json({ success: true, receipt });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch receipt.');
    }
  });

  app.delete('/api/receipts/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators are authorized to remove receipt records.' });
      }
      const result = await repo.deleteReceipt(currentUser, req.params.id);
      res.json({ success: true, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete receipt.');
    }
  });

  app.post('/api/receipts/clear-all', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators are authorized to clear receipt history.' });
      }
      if (req.body?.confirmationText !== 'CLEAR') {
        return res.status(400).json({
          success: false,
          error: 'Secondary confirmation failed. You must type CLEAR to authorize this bulk operation.',
        });
      }
      const result = await repo.clearAllReceipts(currentUser);
      res.json({ success: true, clearedCount: result.clearedCount, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to clear receipts.');
    }
  });

  app.post('/api/receipts/:id/void', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role === 'staff' || !(await repo.checkPermission(currentUser, 'receipts:void'))) {
        return res.status(403).json({ success: false, error: 'Only Managers and Administrators can void receipts.' });
      }
      const receipt = await repo.voidReceipt(currentUser, req.params.id, req.body?.voidReason);
      res.json({ success: true, receipt, message: 'Receipt marked as voided and balance adjusted.' });
    } catch (err) {
      handleRouteError(res, err, 'Failed to void receipt.');
    }
  });

  // ============================================================================
  // 8. CLIENT RECEIPT DELIVERY
  // ============================================================================
  app.get('/api/delivery/logs', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'receipts:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view delivery logs.' });
        }
      }
      const deliveryLogs = await repo.getDeliveryLogs();
      res.json({ success: true, deliveryLogs });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load delivery logs.');
    }
  });

  app.post('/api/delivery/send', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || !(await repo.checkPermission(currentUser, 'receipts:export'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to dispatch receipts.' });
      }
      const result = await repo.sendDelivery(currentUser, req.body);
      res.json({ success: true, log: result.log, duplicateWarning: result.duplicateWarning });
    } catch (err) {
      handleRouteError(res, err, 'Failed to dispatch receipt.');
    }
  });

  // ============================================================================
  // 9. FINANCIAL REPORTS (STRICTLY SEGREGATED BY CURRENCY)
  // ============================================================================
  app.get('/api/reports', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'reports:view'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view financial reports.' });
        }
      }
      const { startDate, endDate, currency, staffId, category } = req.query;
      const report = await repo.getReports({
        startDate: startDate as string | undefined,
        endDate: endDate as string | undefined,
        currency: currency as string | undefined,
        staffId: staffId as string | undefined,
        category: category as string | undefined,
      });
      res.json({ success: true, ...report });
    } catch (err) {
      handleRouteError(res, err, 'Failed to generate financial report.');
    }
  });

  // ============================================================================
  // 10. AUDIT LOGS & COMPLIANCE
  // ============================================================================
  app.get(['/api/audit-logs', '/api/audit'], async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser || !(await repo.checkPermission(currentUser, 'audit:view_logs'))) {
          return res.status(403).json({ success: false, error: 'Not authorized to view audit logs.' });
        }
      }
      const auditLogs = await repo.getAuditLogs();
      res.json({ success: true, auditLogs });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load audit logs.');
    }
  });

  app.post('/api/audit-logs/:id/annotate', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can annotate audit records.' });
      }
      const log = await repo.annotateAuditLog(currentUser, req.params.id, req.body);
      res.json({ success: true, log, message: 'Audit log successfully annotated.' });
    } catch (err) {
      handleRouteError(res, err, 'Failed to annotate audit record.');
    }
  });

  app.post('/api/audit-logs/retention-policy', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can apply retention policies.' });
      }
      await repo.applyAuditRetention(currentUser, req.body);
      res.json({
        success: true,
        message: 'Retention policy applied and logged to immutable security audit trail.',
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to apply retention policy.');
    }
  });

  // ============================================================================
  // 11. SYSTEM RESET & AI BUSINESS ASSISTANT
  // ============================================================================
  app.post('/api/system/reset-demo', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || currentUser.role !== 'admin') {
        return res.status(403).json({ success: false, error: 'Only administrators can reset test database.' });
      }
      const message = await repo.resetDemoData(currentUser);
      res.json({ success: true, message });
    } catch (err) {
      handleRouteError(res, err, 'Failed to reset database.');
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { message, history } = req.body;
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ success: false, error: 'Message text is required.' });
      }

      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (!(await repo.checkPermission(currentUser, 'dashboard:view'))) {
        return res.status(403).json({ success: false, error: 'Not authorized to access the business assistant.' });
      }

      const { settings, transactions, customers, products, receipts } = await repo.getAiGroundingData();
      const currencies = settings.supportedCurrencies || ['GHS', 'USD', 'GBP', 'EUR', 'NGN'];
      const currencySummaries: Record<string, { invoiced: number; paid: number; balance: number; count: number }> = {};

      currencies.forEach((curr) => {
        currencySummaries[curr] = { invoiced: 0, paid: 0, balance: 0, count: 0 };
      });

      transactions.forEach((tx) => {
        const curr = tx.currency || 'GHS';
        if (!currencySummaries[curr]) {
          currencySummaries[curr] = { invoiced: 0, paid: 0, balance: 0, count: 0 };
        }
        currencySummaries[curr].invoiced += Number(tx.grandTotal ?? tx.totalAmount ?? 0);
        currencySummaries[curr].paid += Number(tx.amountPaid ?? tx.paidAmount ?? 0);
        currencySummaries[curr].balance += Number(tx.outstandingBalance ?? tx.balanceDue ?? 0);
        currencySummaries[curr].count += 1;
      });

      const totalCustomers = customers.length;
      const customersWithBalances = customers.filter(
        (c) => Number(c.outstandingBalance ?? c.balanceDue ?? 0) > 0
      );

      const trainingCourses = products.filter(
        (p) =>
          p.category === 'AI and Technology Training' ||
          p.name.includes('Masterclass') ||
          p.name.includes('Master AI')
      );

      const statusCounts: Record<string, number> = { paid: 0, 'partially paid': 0, unpaid: 0 };
      transactions.forEach((tx) => {
        const st = (tx.paymentStatus || 'unpaid').toLowerCase();
        statusCounts[st] = (statusCounts[st] || 0) + 1;
      });

      const recentTransactions = transactions.slice(0, 10).map((t) => ({
        reference: t.reference || t.invoiceNumber,
        customerName: t.customerName,
        service: t.items?.map((i: any) => i.description || i.name).join(', ') || 'Service Order',
        totalAmount: `${t.currency} ${t.grandTotal ?? t.totalAmount ?? 0}`,
        paidAmount: `${t.currency} ${t.amountPaid ?? t.paidAmount ?? 0}`,
        balanceDue: `${t.currency} ${t.outstandingBalance ?? t.balanceDue ?? 0}`,
        paymentStatus: t.paymentStatus,
        date: t.transactionDate,
      }));

      const currencyBreakdownText = Object.entries(currencySummaries)
        .filter(([, data]) => data.count > 0 || data.invoiced > 0)
        .map(
          ([curr, data]) =>
            `  - ${curr}: Total Invoiced: ${curr} ${data.invoiced.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Paid/Collected: ${curr} ${data.paid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Outstanding: ${curr} ${data.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${data.count} transactions)`
        )
        .join('\n');

      const customerOverviewText = `Total Customers: ${totalCustomers}, Active with Balance Due: ${customersWithBalances.length}`;
      const historyTurns = Array.isArray(history)
        ? history
            .filter((h: any) => h?.role && typeof h.text === 'string' && h.text.trim())
            .slice(-6)
            .map((h: any) => ({ role: String(h.role), text: String(h.text) }))
        : [];
      const classifiedIntent = classifyAssistantIntent(message, historyTurns);
      const systemInstruction = buildGroundedAiSystemInstruction({
        intent: classifiedIntent,
        products: products.map((p: any) => ({
          name: p.name,
          category: p.category,
          currency: p.currency || 'GHS',
          unitPrice: Number(p.unitPrice || 0),
          description: p.description,
        })),
        currencyBreakdownText,
        customerOverviewText,
        statusCounts,
        receiptsCount: receipts.length,
        recentTransactions,
        operatorName: currentUser?.name || 'Operator',
        operatorRole: currentUser?.role || 'staff',
        dataSourceMode: repo.getMode(),
      });

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(503).json({
          success: false,
          error: 'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      if (Array.isArray(history)) {
        for (const h of history.slice(-6)) {
          if (h?.role && typeof h.text === 'string' && h.text.trim()) {
            contents.push({
              role: h.role === 'model' ? 'model' : 'user',
              parts: [{ text: h.text }],
            });
          }
        }
      }
      contents.push({ role: 'user', parts: [{ text: message }] });

      const activeModel = 'gemini-4-hydrogen';
      let aiReply = '';
      try {
        const response = await ai.models.generateContent({
          model: activeModel,
          contents,
          config: { systemInstruction },
        });
        aiReply = (response.text || '').trim();
      } catch (apiError: any) {
        const rawMsg = String(apiError?.message || 'Gemini API request failed.');
        const statusCode =
          typeof apiError?.status === 'number' && apiError.status >= 400 && apiError.status < 600
            ? apiError.status
            : 502;
        let userFriendlyError = rawMsg;
        if (statusCode === 400 || statusCode === 403 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
          userFriendlyError = 'Gemini API authorization failed. Please check your GEMINI_API_KEY in Settings > Secrets.';
        } else if (statusCode === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
          userFriendlyError = 'Gemini API rate limit or quota exceeded. Please try again shortly or verify your billing key in Settings > Secrets.';
        }
        return res.status(statusCode).json({
          success: false,
          error: userFriendlyError,
        });
      }

      if (!aiReply) {
        return res.status(502).json({
          success: false,
          error: 'Gemini API returned an empty response. Please try rephrasing your request.',
        });
      }

      res.json({
        success: true,
        reply: aiReply,
        model: activeModel,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Error in /api/ai/chat:', err);
      res.status(500).json({
        success: false,
        error: 'Failed to process AI assistant inquiry.',
        details: err?.message,
      });
    }
  });

  // ============================================================================
  // 12. PLATFORM INSTALLERS & PACKAGE DOWNLOAD SERVICE
  // ============================================================================
  const DOWNLOAD_DIR = path.resolve(__dirname, 'downloads');
  if (!fs.existsSync(DOWNLOAD_DIR)) {
    try {
      fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
    } catch (_) {}
  }

  const PLATFORM_CONFIG: Record<
    string,
    { filename: string; mime: string; label: string; minReq: string; buildCommand: string }
  > = {
    windows: {
      filename: 'DA-Royal-Xpress-Windows-Installer.zip',
      mime: 'application/zip',
      label: 'Windows Desktop Installation ZIP Package (64-bit)',
      minReq: 'Windows 10 / 11 (x64), 4 GB RAM, 500 MB disk space',
      buildCommand: 'npm run package:win && python3 scripts/pack_zip.py',
    },
    android: {
      filename: 'DA-Royal-Xpress.apk',
      mime: 'application/vnd.android.package-archive',
      label: 'Android Mobile Application Package',
      minReq: 'Android 8.0 (Oreo) or higher, 2 GB RAM',
      buildCommand: 'npm run package:android',
    },
    macos: {
      filename: 'DA-Royal-Xpress.dmg',
      mime: 'application/x-apple-diskimage',
      label: 'macOS Universal Disk Image',
      minReq: 'macOS 12 (Monterey) or higher (Apple Silicon & Intel)',
      buildCommand: 'npx @electron/packager . "D.A ROYAL XPRESS" --platform=darwin --arch=universal',
    },
  };

  app.get('/api/download/status', (_req: Request, res: Response) => {
    const status: Record<string, any> = {};
    for (const [key, cfg] of Object.entries(PLATFORM_CONFIG)) {
      const filePath = path.join(DOWNLOAD_DIR, cfg.filename);
      const exists = fs.existsSync(filePath);
      let size = 0;
      if (exists) {
        try {
          size = fs.statSync(filePath).size;
        } catch (_) {}
      }
      status[key] = {
        available: exists && size > 0,
        filename: cfg.filename,
        label: cfg.label,
        mime: cfg.mime,
        minReq: cfg.minReq,
        buildCommand: cfg.buildCommand,
        size,
        downloadUrl: `/api/download/${key}`,
      };
    }

    const exePath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Setup.exe');
    const zipPath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Windows-Installer.zip');
    const exeExists = fs.existsSync(exePath);
    const zipExists = fs.existsSync(zipPath);
    let exeSize = 0;
    if (exeExists) {
      try {
        exeSize = fs.statSync(exePath).size;
      } catch (_) {}
    } else if (zipExists) {
      try {
        exeSize = fs.statSync(zipPath).size;
      } catch (_) {}
    }
    status['windows-exe'] = {
      available: (exeExists || zipExists) && exeSize > 0,
      filename: 'DA-Royal-Xpress-Setup.exe',
      label: 'Windows Standalone Executable Setup (Raw Binary)',
      mime: 'application/vnd.microsoft.portable-executable',
      minReq: 'Windows 10 / 11 (x64)',
      buildCommand: 'npm run package:win && makensis installer.nsi',
      size: exeSize,
      downloadUrl: '/api/download/windows-exe',
    };

    status['ios'] = {
      available: false,
      filename: 'DA-Royal-Xpress.ipa',
      label: 'iOS / iPadOS Enterprise Distribution',
      mime: 'application/octet-stream',
      minReq: 'iOS 16.0 or higher',
      buildCommand: 'npx cap sync ios && xcodebuild -workspace ios/App/App.xcworkspace',
      distributionMethod: 'Apple Developer Enterprise / TestFlight',
      size: 0,
      downloadUrl: null,
    };

    res.json({ success: true, platforms: status });
  });

  app.get('/api/download/:platform', (req: Request, res: Response) => {
    const platform = req.params.platform.toLowerCase();
    let targetFilename = '';
    let targetMime = '';

    if (platform === 'windows' || platform === 'windows-zip') {
      targetFilename = 'DA-Royal-Xpress-Windows-Installer.zip';
      targetMime = 'application/zip';
    } else if (platform === 'windows-exe') {
      targetFilename = 'DA-Royal-Xpress-Setup.exe';
      targetMime = 'application/vnd.microsoft.portable-executable';
    } else {
      const cfg = PLATFORM_CONFIG[platform];
      if (!cfg) {
        return res.status(404).json({
          success: false,
          error: `Unknown platform: "${req.params.platform}". Supported platforms: windows, android, macos, ios.`,
        });
      }
      targetFilename = cfg.filename;
      targetMime = cfg.mime;
    }

    const filePath = path.join(DOWNLOAD_DIR, targetFilename);

    if (platform === 'windows-exe' && !fs.existsSync(filePath)) {
      const zipPath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Windows-Installer.zip');
      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Disposition', 'attachment; filename="DA-Royal-Xpress-Setup.exe"');
        res.setHeader('Content-Type', targetMime);
        const child = execFile(
          'unzip',
          ['-p', zipPath, 'DA-Royal-Xpress-Windows-Installer/DA-Royal-Xpress-Setup.exe'],
          { maxBuffer: 50 * 1024 * 1024 }
        );
        child.stdout?.pipe(res);
        child.on('error', () => {
          if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Failed to stream installer executable from package.' });
          }
        });
        return;
      }
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        available: false,
        platform,
        filename: targetFilename,
        message: 'The installer for this platform is not yet available.',
        reason:
          'This server instance operates in a Linux cloud runtime without native platform toolchains. Pre-compiled packages must be generated via CI/CD build runners or hosted by an administrator.',
        buildCommand: PLATFORM_CONFIG[platform]?.buildCommand || 'python3 scripts/pack_zip.py',
      });
    }

    const stat = fs.statSync(filePath);
    if (stat.size === 0) {
      return res.status(404).json({
        success: false,
        available: false,
        platform,
        filename: targetFilename,
        message: 'The installer for this platform is not yet available.',
        reason: 'Empty package file on server.',
      });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${targetFilename}"`);
    res.setHeader('Content-Type', targetMime);
    res.setHeader('Content-Length', stat.size);
    res.sendFile(filePath);
  });

  // ============================================================================
  // 13. ANDROID TWA / PWABUILDER & VITE / STATIC SERVING (PRESERVED)
  // ============================================================================
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const packageName = process.env.ANDROID_PACKAGE_NAME || 'com.daroyalxpress.app';
    const rawFingerprints = process.env.ANDROID_SHA256_FINGERPRINT || '';
    const fingerprints = rawFingerprints
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  app.use((req: Request, res: Response, next) => {
    if (req.path === '/manifest.json' || req.path === '/manifest.webmanifest') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    } else if (req.path === '/sw.js' || req.path === '/dev-sw.js') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    }
    next();
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');
  let viteServerInstance: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;

  if (!isProduction || !fs.existsSync(distPath)) {
    console.log('Mounting Vite dev server middleware on Express...');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: !hmrDisabled,
          ws: hmrDisabled ? false : ({ server: httpServer } as any),
        },
        appType: 'spa',
      });
      viteServerInstance = vite;
      console.log('Vite dev middleware ready.');
      return vite;
    })();

    viteReadyPromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req: Request, res: Response, next) => {
      viteReadyPromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch((err) => next(err));
    });
  } else {
    console.log('Serving production static build from dist...');
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('manifest.json') || filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  let shuttingDown = false;
  const shutdownGracefully = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}, shutting down cleanly...`);
    try {
      if (viteServerInstance) {
        await viteServerInstance.close();
      }
    } catch {
      // Ignore Vite close errors during shutdown
    }
    try {
      const pool = getPgPool();
      if (pool) {
        await pool.end().catch(() => undefined);
      }
    } catch {
      // Ignore pool close errors during shutdown
    }
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };

  process.once('SIGTERM', () => void shutdownGracefully('SIGTERM'));
  process.once('SIGINT', () => void shutdownGracefully('SIGINT'));

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`[Server] HTTP server error on port ${PORT}:`, err.message || err);
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`D.A ROYAL XPRESS server running on port ${PORT}`);
    console.log(`Official website: ${INITIAL_COMPANY_SETTINGS.website}`);
    if (isPostgresConfigured()) {
      getRepository()
        .then(async (repo) => {
          const pool = getPgPool();
          if (repo.getMode() === 'postgres' && pool) {
            const { inventoryPath } = await createLiveDatabaseBackupAndInventory(pool);
            console.log(`[Backup] Live PostgreSQL inventory & backup verified (${path.basename(inventoryPath)}).`);
            const cleanup = await cleanupVerifiedTestRecords(pool);
            if (!cleanup.alreadyCleaned) {
              console.log(
                `[Cleanup] Removed QA test records (${cleanup.deleted.customers} customers, ${cleanup.deleted.products_services} products, ${cleanup.deleted.transactions} transactions, ${cleanup.deleted.payments} payments, ${cleanup.deleted.receipts} receipts, ${cleanup.deleted.notification_logs} delivery logs). Next receipt seq: ${cleanup.nextReceiptSequence}.`
              );
            }
          }
        })
        .catch((err) => {
          console.warn('[Backup] Startup PostgreSQL maintenance warning:', err?.message || err);
        });
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
