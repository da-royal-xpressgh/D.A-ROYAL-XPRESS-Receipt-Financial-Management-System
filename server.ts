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
  getMissingSupabaseEnvVars,
  getSignedAttachmentUrl,
  getSupabaseAdmin,
  getSupabasePublicKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  isPostgresConfigured,
  isSupabaseConfigured,
  uploadFileToSupabaseStorage,
  verifyPostgresSchema,
  verifySupabaseJwt,
} from './server/supabase';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

function isStrictSupabaseAuthActive(): boolean {
  return isSupabaseConfigured() && Boolean(getSupabaseServiceRoleKey());
}

function handleRouteError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({
    success: false,
    error: err?.message || fallbackMessage,
  });
}

async function resolveRequestUser(
  req: Request,
  repo: DatabaseRepository
): Promise<RepositoryUser | null> {
  const authHeader = (req.headers.authorization || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ') && isStrictSupabaseAuthActive()) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const verified = await verifySupabaseJwt(token);
    if (!verified) return null;
    return repo.findUserByAuthIdOrEmail(verified.authUserId, verified.email);
  }

  // When full Supabase Auth is active in production, do not allow header spoofing
  if (isStrictSupabaseAuthActive()) {
    return null;
  }

  const userId = (req.headers['x-user-id'] as string | undefined)?.trim();
  if (userId) {
    return repo.findUserById(userId);
  }
  return repo.getDefaultAdminUser();
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // ============================================================================
  // 0. PUBLIC CONFIG & LIVE DATABASE HEALTH ENDPOINTS (NO SECRETS EXPOSED)
  // ============================================================================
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

      res.json({
        success: true,
        dbMode: repo.getMode(),
        supabaseConfigured: isSupabaseConfigured(),
        authEnforced: isStrictSupabaseAuthActive(),
        postgresConnected: pgStatus.connected,
        tableCount: pgStatus.existingTables.length,
        existingTables: pgStatus.existingTables,
        appliedMigrations: pgStatus.appliedMigrations,
        storageConfigured: Boolean(getSupabaseAdmin()),
        missingEnvVars,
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
      const user = await resolveRequestUser(req, repo);
      if (!user) {
        return res
          .status(401)
          .json({ success: false, error: 'User session not found or account is deactivated.' });
      }
      res.json({ success: true, user });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load current user.');
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser) {
          return res.status(401).json({
            success: false,
            error: 'Supabase authentication required. Sign in with your registered staff email and password.',
          });
        }
        await repo.recordAudit(
          currentUser,
          'USER_LOGIN',
          'AUTH',
          `Authenticated operator session verified: ${currentUser.name} (${currentUser.role})`,
          currentUser.id
        );
        return res.json({ success: true, user: currentUser });
      }

      const { userId, email } = req.body;
      const user = await repo.login({ userId, email });
      res.json({ success: true, user });
    } catch (err) {
      handleRouteError(res, err, 'Login failed.');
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
      }
      const users = await repo.getUsers();
      res.json({ success: true, users });
    } catch (err) {
      handleRouteError(res, err, 'Failed to fetch staff users.');
    }
  });

  app.post('/api/users', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:create')))) {
        return res.status(403).json({ success: false, error: 'Only administrators can create staff accounts.' });
      }

      const { name, email, role, phone, password, sendInvite } = req.body;
      let authUserId: string | undefined;

      const adminClient = getSupabaseAdmin();
      if (adminClient && email) {
        if (password && String(password).length >= 8) {
          const { data, error } = await adminClient.auth.admin.createUser({
            email: String(email).trim().toLowerCase(),
            password: String(password),
            email_confirm: true,
            user_metadata: { name, role },
          });
          if (error && !error.message.toLowerCase().includes('already')) {
            throw new AppError(`Supabase Auth provisioning failed: ${error.message}`, 400);
          }
          authUserId = data?.user?.id;
        } else if (sendInvite) {
          const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
            String(email).trim().toLowerCase(),
            { data: { name, role } }
          );
          if (error && !error.message.toLowerCase().includes('already')) {
            throw new AppError(`Supabase Auth invite failed: ${error.message}`, 400);
          }
          authUserId = data?.user?.id;
        }
      }

      const newUser = await repo.createUser(currentUser, { name, email, role, phone, authUserId });
      res.json({ success: true, user: newUser });
    } catch (err) {
      handleRouteError(res, err, 'Failed to create staff account.');
    }
  });

  app.put('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const repo = await getRepository();
      const currentUser = await resolveRequestUser(req, repo);
      if (!currentUser || (currentUser.role !== 'admin' && !(await repo.checkPermission(currentUser, 'staff:edit')))) {
        return res.status(403).json({ success: false, error: 'Only administrators can edit user accounts.' });
      }
      const user = await repo.updateUser(currentUser, req.params.id, req.body);
      res.json({ success: true, user });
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
      if (isStrictSupabaseAuthActive()) {
        const currentUser = await resolveRequestUser(req, repo);
        if (!currentUser) return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const attachments = await repo.getAttachments(
        req.query.entityType as string | undefined,
        req.query.entityId as string | undefined
      );
      res.json({ success: true, attachments });
    } catch (err) {
      handleRouteError(res, err, 'Failed to load attachments.');
    }
  });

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
      const rawBase64 = String(base64Data).includes(',') ? String(base64Data).split(',')[1] : String(base64Data);
      const buffer = Buffer.from(rawBase64, 'base64');
      const safeFileName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${entityType}/${entityId}/${Date.now()}-${safeFileName}`;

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
      if (!currentUser || currentUser.role === 'staff' || currentUser.role === 'internal_auditor') {
        return res.status(403).json({ success: false, error: 'Staff members cannot add catalogue items.' });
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
      if (!currentUser || currentUser.role === 'staff' || currentUser.role === 'internal_auditor') {
        return res.status(403).json({ success: false, error: 'Staff cannot modify catalogue items.' });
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
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to record payment.');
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
      if (isStrictSupabaseAuthActive() && !currentUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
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
      const courseOverviewText = trainingCourses.map((c) => `  - ${c.name} (${c.currency} ${c.unitPrice})`).join('\n');

      const systemInstruction = `You are the official D.A ROYAL XPRESS AI BUSINESS ASSISTANT.
You provide intelligent financial analytics, transaction insights, customer ledger reviews, and operational guidance for D.A ROYAL XPRESS.

SYSTEM IDENTITY & DIRECTIVES:
- Company Name: D.A ROYAL XPRESS
- Tagline: DESIGN • BRAND • PRINT • INNOVATE
- Motto: Learn • Build • Innovate
- Corporate Statement: Empowering Minds Through Technology, Innovation, and Practical Digital Skills.
- Founder & Lead AI Trainer: Amponsah Dennis, MIT
- Location: Accra – Abeka, Greater Accra Region, Ghana
- Official Website: https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app
- Strict Domain Prohibition: NEVER mention, display, or reference "www.daroyalenterprise.com".
- Phone Contacts: +233 245 929 496, +233 241 327 771
- Official Emails: amponsahd9@gmail.com, daroyalxpressgh@gmail.com

STRICT FINANCIAL AND OPERATIONAL RULES:
1. READ-ONLY SAFETY: You are an analytical assistant. You CANNOT create, update, or delete transactions, customers, receipts, or users directly.
2. STRICT CURRENCY SEGREGATION: NEVER combine or sum different currencies (e.g. GHS + USD). Always report each currency independently.
3. GROUNDED DATABASE RECORDS: Use the real-time business facts provided below.
4. TONE: Professional, executive, helpful, and concise.

REAL-TIME SYSTEM GROUNDING DATA (Source: ${repo.getMode()}):
- Segregated Currency Ledgers:
${currencyBreakdownText || '  - No transactions recorded yet.'}
- Customer Ledger Summary: ${customerOverviewText}
- Transaction Status Counts: Paid in Full: ${statusCounts.paid || 0}, Partial Payments: ${statusCounts['partially paid'] || 0}, Unpaid: ${statusCounts.unpaid || 0}
- Total Receipts Issued: ${receipts.length}
- Official Training Masterclasses in Catalogue:
${courseOverviewText}
- Recent Transactions Sample:
${JSON.stringify(recentTransactions, null, 2)}
- Current Requesting User: ${currentUser?.name || 'Operator'} (${currentUser?.role || 'staff'})
`;

      let aiReply = '';
      const apiKey = process.env.GEMINI_API_KEY;

      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const contents: any[] = [];
          if (Array.isArray(history)) {
            for (const h of history.slice(-6)) {
              if (h.role && h.text) {
                contents.push({
                  role: h.role === 'model' ? 'model' : 'user',
                  parts: [{ text: h.text }],
                });
              }
            }
          }
          contents.push({ role: 'user', parts: [{ text: message }] });

          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents,
            config: { systemInstruction, temperature: 0.2 },
          });
          aiReply = response.text || '';
        } catch (apiError: any) {
          console.warn('Gemini API call failed or quota reached, using local business reasoning:', apiError?.message);
        }
      }

      if (!aiReply) {
        const lower = message.toLowerCase();
        if (lower.includes('balance') || lower.includes('revenue') || lower.includes('total') || lower.includes('money') || lower.includes('financial')) {
          aiReply = `**D.A ROYAL XPRESS Financial Overview (Segregated by Currency):**\n\n` +
            (currencyBreakdownText || 'No recorded transactions yet.') +
            `\n\n**Order Pipeline Status:**\n- Fully Settled: ${statusCounts.paid || 0}\n- Partial Payments: ${statusCounts['partially paid'] || 0}\n- Unpaid: ${statusCounts.unpaid || 0}\n\n*All currency values are strictly segregated per financial audit requirements.*`;
        } else if (lower.includes('course') || lower.includes('masterclass') || lower.includes('training') || lower.includes('ai')) {
          aiReply = `**D.A ROYAL XPRESS Official AI & Technology Training Masterclasses:**\n\n` +
            courseOverviewText +
            `\n\nLead AI Trainer: Amponsah Dennis, MIT.\nTo issue a receipt for any participant, select the course level in the receipt creator.`;
        } else if (lower.includes('customer') || lower.includes('client') || lower.includes('debt') || lower.includes('who owes')) {
          const oweList = customersWithBalances
            .map((c) => `- **${c.name}**: Due GHS ${Number(c.outstandingBalance ?? c.balanceDue ?? 0).toFixed(2)} (${c.phone || 'No phone'})`)
            .join('\n');
          aiReply = `**Customer Ledger Status:**\n- Total Registered Customers: ${totalCustomers}\n- Customers with Outstanding Balance: ${customersWithBalances.length}\n\n` +
            (oweList ? `**Outstanding Accounts:**\n${oweList}` : 'All active customers are currently settled in full.');
        } else if (lower.includes('contact') || lower.includes('founder') || lower.includes('address') || lower.includes('location')) {
          aiReply = `Here are the official contact details for **D.A ROYAL XPRESS**:\n\n` +
            `**Location:** Accra – Abeka, Ghana.\n\n` +
            `**Phone/WhatsApp:**\n+233 245 929 496\n+233 241 327 771\n\n` +
            `**Email:**\namponsahd9@gmail.com\ndaroyalxpressgh@gmail.com\n\n` +
            `**Official Website:**\nhttps://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app\n\n` +
            `**DESIGN • BRAND • PRINT • INNOVATE**\n\n` +
            `*Learn • Build • Innovate.*`;
        } else {
          aiReply = `Welcome to D.A ROYAL XPRESS AI Business Assistant.\n\nHere is your current operational snapshot:\n- **Total Customers:** ${totalCustomers} registered\n- **Recent Orders:** ${transactions.length} service records\n- **Receipts Issued:** ${receipts.length} verified receipts\n\n**Currencies Active:**\n${currencyBreakdownText || 'No transactions yet.'}\n\nHow can I help you analyze receipts, customer ledgers, masterclass enrollments, or financial reports today?`;
        }
      }

      res.json({
        success: true,
        reply: aiReply,
        model: apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? 'gemini-2.5-flash' : 'darx-business-analytics',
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

  if (!isProduction || !fs.existsSync(distPath)) {
    console.log('Mounting Vite dev server middleware on Express...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`D.A ROYAL XPRESS server running on port ${PORT}`);
    console.log(`Official website: ${INITIAL_COMPANY_SETTINGS.website}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
