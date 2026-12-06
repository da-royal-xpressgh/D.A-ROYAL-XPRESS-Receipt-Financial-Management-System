import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Pool, PoolClient } from 'pg';
import {
  DEFAULT_SYSTEM_ROLES,
  PERMISSION_DEFINITIONS,
  userHasPermission,
} from '../src/constants/rolesAndPermissions';
import {
  getPgPool,
  isPostgresConfigured,
  verifyPostgresSchema,
} from './supabase';
import { linkPrimaryAdminAccount, runFullSupabaseBootstrap, runSqlMigrations } from './migrate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'darx_db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const INITIAL_COMPANY_SETTINGS = {
  companyName: 'D.A ROYAL XPRESS',
  tagline: 'DESIGN • BRAND • PRINT • INNOVATE',
  motto: 'Learn • Build • Innovate',
  corporateStatement: 'Empowering Minds Through Technology, Innovation, and Practical Digital Skills.',
  brandStatement: 'Transforming Ideas into Digital Solutions for a Smarter Future.',
  location: 'Accra – Abeka, Ghana',
  address: 'Accra – Abeka, Greater Accra Region, Ghana',
  website: 'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
  email: 'amponsahd9@gmail.com',
  phoneNumbers: ['+233 24 592 9496', '+233 24 132 7771'],
  founder: 'Amponsah Dennis, MIT',
  founderTitle: 'Founder & Lead AI Trainer',
  logoUrl: '',
  logoIsCustom: false,
  supportedCurrencies: ['GHS', 'USD', 'GBP', 'EUR', 'NGN'],
  exchangeRates: {
    GHS: 1,
    USD: 15.5,
    GBP: 19.8,
    EUR: 16.7,
    NGN: 0.01,
  } as Record<string, number>,
  receiptPrefix: 'DARX-REC',
  receiptNumberSequence: 1001,
  receiptTerms: `1. OFFICIAL RECEIPT: Valid proof of payment for services rendered or products supplied by D.A ROYAL XPRESS.\n2. INSTALMENTS & DEPOSITS: Deposits secure project scheduling and production queues. All deposits are recognized strictly against this transaction reference.\n3. RELEASES & DELIVERABLES: Complete final deliverable files, production prints, framed plaques, or source code builds are released upon 100% full settlement of balance.\n4. VALIDATION: Any alteration, correction, or reprint is tracked via authenticated audit logs. For queries, contact +233 24 592 9496.`,
  defaultCurrency: 'GHS',
  taxRatePercent: 0,
  signatureTitle: 'Amponsah Dennis, MIT - Founder & Lead AI Trainer',
  signatureImage: '',
};

export interface DatabaseSchema {
  settings: typeof INITIAL_COMPANY_SETTINGS;
  users: any[];
  roles: any[];
  customers: any[];
  products: any[];
  transactions: any[];
  payments: any[];
  receipts: any[];
  deliveryLogs: any[];
  auditLogs: any[];
  attachments?: any[];
  accessRequests?: StaffAccessRequestRecord[];
}

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: unknown): string {
  return String(raw || '').trim().toLowerCase();
}

function assertValidEmail(raw: unknown, fieldLabel = 'Email address'): string {
  const normalized = normalizeEmail(raw);
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    throw new AppError(`Please provide a valid ${fieldLabel.toLowerCase()}.`, 400);
  }
  return normalized;
}

function normalizeDateOnly(value: unknown, fallback = ''): string {
  if (value === null || value === undefined || value === '') return fallback;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? fallback : value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  if (!str) return fallback;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const candidate = str.slice(0, 10);
    const parsed = new Date(`${candidate}T12:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? fallback : candidate;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return fallback;
}

function safeIsoTimestamp(value: unknown, fallbackIso?: string): string {
  const defaultIso = fallbackIso || new Date().toISOString();
  if (value === null || value === undefined || value === '') return defaultIso;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? defaultIso : value.toISOString();
  }
  const str = String(value).trim();
  if (!str) return defaultIso;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = new Date(`${str}T12:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? defaultIso : d.toISOString();
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return defaultIso;
}

function parseOptionalPaymentTimestamp(rawDate: unknown): string {
  if (rawDate === null || rawDate === undefined || rawDate === '') {
    return new Date().toISOString();
  }
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = new Date(`${str}T12:00:00.000Z`);
    if (Number.isNaN(d.getTime())) throw new AppError('Invalid payment date.', 400);
    return d.toISOString();
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Invalid payment date format. Use YYYY-MM-DD.', 400);
  }
  return parsed.toISOString();
}

function getInitialDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const adminUser = {
    id: 'usr_admin_01',
    name: 'Amponsah Dennis, MIT',
    email: 'admin@daroyalxpress.com',
    role: 'admin',
    phone: '+233 24 592 9496',
    active: true,
    createdAt: now,
  };
  const managerUser = {
    id: 'usr_mgr_01',
    name: 'Nana Kwame Boateng',
    email: 'manager@daroyalxpress.com',
    role: 'manager',
    phone: '+233 24 132 7771',
    active: true,
    createdAt: now,
  };
  const staffUser = {
    id: 'usr_stf_01',
    name: 'Kofi Mensah',
    email: 'staff@daroyalxpress.com',
    role: 'staff',
    phone: '+233 50 123 4567',
    active: true,
    createdAt: now,
  };
  const staffUser2 = {
    id: 'usr_stf_02',
    name: 'Evelyn Kyeremaa',
    email: 'evelyn@daroyalxpress.com',
    role: 'staff',
    phone: '+233 24 999 1111',
    active: true,
    createdAt: now,
  };

  return {
    settings: { ...INITIAL_COMPANY_SETTINGS, receiptNumberSequence: 1006 },
    users: [adminUser, managerUser, staffUser, staffUser2],
    roles: JSON.parse(JSON.stringify(DEFAULT_SYSTEM_ROLES)),
    customers: [],
    products: [],
    transactions: [],
    payments: [],
    receipts: [],
    deliveryLogs: [],
    auditLogs: [
      {
        id: 'aud_01',
        userId: 'usr_admin_01',
        userName: 'Amponsah Dennis, MIT',
        userRole: 'admin',
        action: 'SYSTEM_INITIALIZED',
        category: 'SETTINGS',
        details: 'D.A ROYAL XPRESS Enterprise Financial & Receipt System initialized.',
        createdAt: now,
      },
    ],
    attachments: [],
  };
}

export interface RepositoryUser {
  id: string;
  profileUuid?: string;
  authUserId?: string;
  hasAuthAccount?: boolean;
  name: string;
  email: string;
  role: string;
  phone?: string;
  department?: string;
  avatar?: string;
  active: boolean;
  customPermissions?: string[];
  createdAt: string;
}

export interface StaffAccessRequestRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  requestedRole: string;
  notes: string;
  status: 'pending' | 'approved' | 'declined';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type AuthUserLookupResult =
  | { status: 'active'; user: RepositoryUser }
  | { status: 'inactive' }
  | { status: 'missing' };

export interface DatabaseRepository {
  getMode(): 'postgres' | 'json_fallback';
  findUserById(id: string): Promise<RepositoryUser | null>;
  findUserByAuthIdOrEmail(authUserId: string, email: string): Promise<RepositoryUser | null>;
  resolveAuthUserStatus(authUserId: string, email: string): Promise<AuthUserLookupResult>;
  getDefaultAdminUser(): Promise<RepositoryUser | null>;
  linkAuthUser(userId: string, authUserId: string): Promise<void>;
  provisionStaffAuthLink(actor: RepositoryUser, id: string, authUserId: string): Promise<RepositoryUser>;
  login(payload: { userId?: string; email?: string }): Promise<RepositoryUser>;
  recordAudit(user: RepositoryUser | null, action: string, category: string, details: string, recordId?: string): Promise<void>;

  getUsers(): Promise<RepositoryUser[]>;
  createUser(actor: RepositoryUser, payload: any): Promise<RepositoryUser>;
  registerStaffAccount(payload: { name: string; email: string; authUserId?: string }): Promise<RepositoryUser>;
  updateUser(actor: RepositoryUser, id: string, payload: any): Promise<RepositoryUser>;
  deleteUser(actor: RepositoryUser, id: string): Promise<{ message: string }>;
  getAccessRequests(): Promise<StaffAccessRequestRecord[]>;
  createAccessRequest(payload: {
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    requestedRole?: string;
    notes?: string;
  }): Promise<StaffAccessRequestRecord>;
  resolveAccessRequest(
    actor: RepositoryUser,
    id: string,
    status: 'approved' | 'declined',
    reviewNote?: string
  ): Promise<StaffAccessRequestRecord>;

  getRoles(): Promise<{ roles: any[]; permissions: typeof PERMISSION_DEFINITIONS }>;
  createRole(actor: RepositoryUser, payload: any): Promise<any>;
  updateRole(actor: RepositoryUser, id: string, payload: any): Promise<any>;
  deleteRole(actor: RepositoryUser, id: string): Promise<{ message: string }>;
  toggleRole(actor: RepositoryUser, id: string): Promise<any>;
  duplicateRole(actor: RepositoryUser, id: string, customName?: string): Promise<any>;
  checkPermission(user: RepositoryUser | null, permissionId: string): Promise<boolean>;

  getSettings(): Promise<typeof INITIAL_COMPANY_SETTINGS>;
  updateSettings(actor: RepositoryUser, incoming: any): Promise<typeof INITIAL_COMPANY_SETTINGS>;
  saveLogo(actor: RepositoryUser, logoUrl: string, storagePath?: string): Promise<{ logoUrl: string }>;

  getCustomers(includeArchived?: boolean): Promise<any[]>;
  createCustomer(actor: RepositoryUser, payload: any): Promise<{ customer: any; duplicateWarning: string | null }>;
  updateCustomer(actor: RepositoryUser, id: string, payload: any): Promise<any>;
  deleteCustomer(actor: RepositoryUser, id: string): Promise<{ isArchived: boolean; message: string }>;

  getProducts(): Promise<any[]>;
  createProduct(actor: RepositoryUser, payload: any): Promise<any>;
  updateProduct(actor: RepositoryUser, id: string, payload: any): Promise<any>;

  getTransactions(): Promise<any[]>;
  createTransaction(actor: RepositoryUser, payload: any): Promise<{ transaction: any; cachedDuplicate?: boolean }>;
  updateTransaction(actor: RepositoryUser, id: string, payload: any): Promise<any>;
  deleteTransaction(actor: RepositoryUser, id: string): Promise<{ message: string }>;
  clearAllTransactions(actor: RepositoryUser): Promise<{ count: number; message: string }>;

  getPayments(): Promise<any[]>;
  recordPayment(actor: RepositoryUser, payload: any): Promise<{ payment: any; receipt: any | null; transaction: any; cachedDuplicate?: boolean }>;
  generateReceiptForPayment(actor: RepositoryUser, payload: { paymentId: string; notes?: string }): Promise<{ receipt: any; payment: any }>;

  getReceipts(includeArchived?: boolean): Promise<any[]>;
  getReceipt(idOrNumber: string): Promise<any | null>;
  deleteReceipt(actor: RepositoryUser, idOrNumber: string): Promise<{ message: string }>;
  clearAllReceipts(actor: RepositoryUser): Promise<{ clearedCount: number; message: string }>;
  voidReceipt(actor: RepositoryUser, idOrNumber: string, voidReason: string): Promise<any>;

  getDeliveryLogs(): Promise<any[]>;
  sendDelivery(actor: RepositoryUser, payload: any): Promise<{ log: any; duplicateWarning: string | null }>;

  getReports(filters: {
    startDate?: string;
    endDate?: string;
    currency?: string;
    staffId?: string;
    category?: string;
  }): Promise<any>;

  getAuditLogs(): Promise<any[]>;
  annotateAuditLog(actor: RepositoryUser, id: string, payload: { note?: string; retentionTag?: string }): Promise<any>;
  applyAuditRetention(actor: RepositoryUser, payload: { policyName?: string; description?: string }): Promise<void>;

  recordAttachment(actor: RepositoryUser, meta: {
    bucketId: string;
    storagePath: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    entityType: string;
    entityId: string;
    isPublic: boolean;
  }): Promise<any>;
  getAttachments(entityType?: string, entityId?: string): Promise<any[]>;
  getAttachmentById(id: string): Promise<any | null>;

  getAiGroundingData(): Promise<{
    settings: typeof INITIAL_COMPANY_SETTINGS;
    transactions: any[];
    customers: any[];
    products: any[];
    receipts: any[];
  }>;
  resetDemoData(actor: RepositoryUser): Promise<string>;
}

const recentSubmissions = new Map<string, { timestamp: number; transaction: any }>();

// ============================================================================
// 1. JSON FILE REPOSITORY (Local Fallback when DATABASE_URL is not configured)
// ============================================================================
class JsonFileRepository implements DatabaseRepository {
  getMode(): 'postgres' | 'json_fallback' {
    return 'json_fallback';
  }

  private readDB(): DatabaseSchema {
    try {
      if (!fs.existsSync(DB_FILE)) {
        const initial = getInitialDatabase();
        this.writeDB(initial);
        return initial;
      }
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!parsed.settings) parsed.settings = { ...INITIAL_COMPANY_SETTINGS };
      if (!parsed.users) parsed.users = [];
      if (!parsed.customers) parsed.customers = [];
      if (!parsed.products) parsed.products = [];
      if (!parsed.transactions) parsed.transactions = [];
      if (!parsed.payments) parsed.payments = [];
      if (!parsed.receipts) parsed.receipts = [];
      if (!parsed.deliveryLogs) parsed.deliveryLogs = [];
      if (!parsed.auditLogs) parsed.auditLogs = [];
      if (!parsed.attachments) parsed.attachments = [];

      let dbNeedsUpdate = false;
      if (!parsed.roles || !Array.isArray(parsed.roles) || parsed.roles.length === 0) {
        parsed.roles = JSON.parse(JSON.stringify(DEFAULT_SYSTEM_ROLES));
        dbNeedsUpdate = true;
      } else {
        DEFAULT_SYSTEM_ROLES.forEach((defaultRole) => {
          const found = parsed.roles.find((r: any) => r.id === defaultRole.id);
          if (!found) {
            parsed.roles.push(JSON.parse(JSON.stringify(defaultRole)));
            dbNeedsUpdate = true;
          }
        });
      }

      if (Array.isArray(parsed.receipts)) {
        parsed.receipts.forEach((r: any) => {
          if (!r.issueDate) {
            r.issueDate = r.createdAt || new Date().toISOString();
            dbNeedsUpdate = true;
          }
          if (r.snapshot) {
            if (!r.snapshot.payment) {
              r.snapshot.payment = {};
              dbNeedsUpdate = true;
            }
            if (r.snapshot.payment.amountPaidThisReceipt === undefined) {
              r.snapshot.payment.amountPaidThisReceipt = Number(r.snapshot.payment.amount ?? r.amount ?? 0);
              dbNeedsUpdate = true;
            }
            if (r.snapshot.payment.remainingBalance === undefined) {
              r.snapshot.payment.remainingBalance = Number(r.snapshot.payment.balanceRemaining ?? r.balanceRemaining ?? 0);
              dbNeedsUpdate = true;
            }
            if (r.snapshot.payment.cumulativePaid === undefined) {
              r.snapshot.payment.cumulativePaid = Number(r.snapshot.payment.amountPaidThisReceipt ?? r.amount ?? 0);
              dbNeedsUpdate = true;
            }
          }
        });
      }

      if (parsed.settings.website && parsed.settings.website.includes('daroyalenterprise.com')) {
        parsed.settings.website = INITIAL_COMPANY_SETTINGS.website;
        dbNeedsUpdate = true;
      }

      if (dbNeedsUpdate) {
        this.writeDB(parsed);
      }
      return parsed;
    } catch (err) {
      console.error('Error reading JSON DB, recreating default:', err);
      const initial = getInitialDatabase();
      this.writeDB(initial);
      return initial;
    }
  }

  private writeDB(data: DatabaseSchema): void {
    const tempPath = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  }

  private pushAudit(
    db: DatabaseSchema,
    user: { id?: string; name?: string; role?: string } | null,
    action: string,
    category: string,
    details: string,
    recordId?: string
  ) {
    const log = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId: user?.id || 'usr_sys',
      userName: user?.name || 'System / Automated',
      userRole: user?.role || 'admin',
      action,
      category,
      details,
      recordId,
      createdAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(log);
    if (db.auditLogs.length > 500) {
      db.auditLogs = db.auditLogs.slice(0, 500);
    }
  }

  async findUserById(id: string): Promise<RepositoryUser | null> {
    const db = this.readDB();
    return db.users.find((u) => u.id === id && u.active) || null;
  }

  async findUserByAuthIdOrEmail(_authUserId: string, email: string): Promise<RepositoryUser | null> {
    const res = await this.resolveAuthUserStatus(_authUserId, email);
    return res.status === 'active' ? res.user : null;
  }

  async resolveAuthUserStatus(_authUserId: string, email: string): Promise<AuthUserLookupResult> {
    const db = this.readDB();
    const target = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!target) return { status: 'missing' };
    if (!target.active) return { status: 'inactive' };
    return { status: 'active', user: { ...target, hasAuthAccount: Boolean(target.authUserId) } };
  }

  async getDefaultAdminUser(): Promise<RepositoryUser | null> {
    const db = this.readDB();
    return db.users.find((u) => u.role === 'admin' && u.active) || db.users[0] || null;
  }

  async linkAuthUser(): Promise<void> {}

  async provisionStaffAuthLink(actor: RepositoryUser, id: string, authUserId: string): Promise<RepositoryUser> {
    const db = this.readDB();
    const target = db.users.find((u) => u.id === id);
    if (!target) throw new AppError('Staff account not found.', 404);
    target.authUserId = authUserId;
    target.hasAuthAccount = true;
    this.pushAudit(db, actor, 'STAFF_AUTH_PROVISIONED', 'AUTH', `Provisioned login auth for ${target.name} (${target.email})`, target.id);
    this.writeDB(db);
    return target;
  }

  async login(payload: { userId?: string; email?: string }): Promise<RepositoryUser> {
    const db = this.readDB();
    let target: any = null;
    if (payload.userId) {
      target = db.users.find((u) => u.id === payload.userId);
    } else if (payload.email) {
      target = db.users.find((u) => u.email.toLowerCase() === payload.email!.toLowerCase());
    }
    if (!target) throw new AppError('User account not found.', 404);
    if (!target.active) throw new AppError('This user account has been deactivated or removed.', 403);
    this.pushAudit(db, target, 'USER_LOGIN', 'AUTH', `Operator logged in: ${target.name} (${target.role})`, target.id);
    this.writeDB(db);
    return target;
  }

  async recordAudit(
    user: RepositoryUser | null,
    action: string,
    category: string,
    details: string,
    recordId?: string
  ): Promise<void> {
    const db = this.readDB();
    this.pushAudit(db, user, action, category, details, recordId);
    this.writeDB(db);
  }

  async getUsers(): Promise<RepositoryUser[]> {
    return this.readDB().users;
  }

  async createUser(actor: RepositoryUser, payload: any): Promise<RepositoryUser> {
    const db = this.readDB();
    const { name, email, role, phone, authUserId } = payload;
    if (!name || !email || !role) {
      throw new AppError('Name, email, and role are required.', 400);
    }
    const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      throw new AppError('A staff member with this email already exists.', 400);
    }
    const newUser: RepositoryUser = {
      id: `usr_${Date.now()}`,
      ...(authUserId ? { authUserId } : {}),
      name: name.trim(),
      email: email.trim(),
      role,
      phone: phone || '',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    this.pushAudit(db, actor, 'USER_CREATED', 'AUTH', `Created staff account for ${name} (${role})`, newUser.id);
    this.writeDB(db);
    return newUser;
  }

  async registerStaffAccount(payload: { name: string; email: string; authUserId?: string }): Promise<RepositoryUser> {
    const db = this.readDB();
    const cleanName = String(payload.name || '').trim();
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();
    if (!cleanName || !normalizedEmail) {
      throw new AppError('Full name and staff email are required.', 400);
    }
    const existing = db.users.find((u) => String(u.email || '').trim().toLowerCase() === normalizedEmail);
    if (existing) {
      throw new AppError('An account with this staff email already exists.', 409);
    }
    const newUser: RepositoryUser = {
      id: `usr_${Date.now()}`,
      ...(payload.authUserId ? { authUserId: payload.authUserId } : {}),
      name: cleanName,
      email: normalizedEmail,
      role: 'staff',
      phone: '',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    this.pushAudit(
      db,
      newUser,
      'STAFF_REGISTERED',
      'AUTH',
      `Staff account registered for ${cleanName} (${normalizedEmail}) with default role 'staff'.`,
      newUser.id
    );
    this.writeDB(db);
    return newUser;
  }

  async updateUser(actor: RepositoryUser, id: string, payload: any): Promise<RepositoryUser> {
    const db = this.readDB();
    const index = db.users.findIndex((u) => u.id === id);
    if (index === -1) throw new AppError('User not found.', 404);
    const { name, email, role, phone, department, active, customPermissions } = payload;
    let nextEmail = db.users[index].email;
    if (email !== undefined) {
      nextEmail = assertValidEmail(email);
      const dup = db.users.find(
        (u, idx) => idx !== index && normalizeEmail(u.email) === nextEmail
      );
      if (dup) {
        throw new AppError('A staff member with this email already exists.', 409);
      }
    }
    db.users[index] = {
      ...db.users[index],
      name: name !== undefined ? String(name).trim() || db.users[index].name : db.users[index].name,
      email: nextEmail,
      role: role ?? db.users[index].role,
      phone: phone !== undefined ? String(phone).trim() : db.users[index].phone,
      ...(department !== undefined ? { department: String(department).trim() } : {}),
      active: active !== undefined ? Boolean(active) : db.users[index].active,
      ...(customPermissions !== undefined ? { customPermissions } : {}),
    };
    this.pushAudit(
      db,
      actor,
      'USER_UPDATED',
      'AUTH',
      `Updated account details for ${db.users[index].name} (${db.users[index].email})`,
      id
    );
    this.writeDB(db);
    return db.users[index];
  }

  async deleteUser(actor: RepositoryUser, id: string): Promise<{ message: string }> {
    const db = this.readDB();
    const targetIndex = db.users.findIndex((u) => u.id === id);
    if (targetIndex === -1) throw new AppError('Staff account not found.', 404);
    const targetUser = db.users[targetIndex];
    if (targetUser.id === actor.id) {
      throw new AppError('Administrators cannot delete their own active account.', 400);
    }
    if (targetUser.role === 'admin') {
      const remainingAdmins = db.users.filter((u) => u.role === 'admin' && u.active && u.id !== targetUser.id);
      if (remainingAdmins.length === 0) {
        throw new AppError('Cannot delete the only remaining active administrator account.', 400);
      }
    }
    db.users.splice(targetIndex, 1);
    this.pushAudit(
      db,
      actor,
      'STAFF_DELETED',
      'AUTH',
      `Deleted staff member: ${targetUser.name} (${targetUser.role}, ${targetUser.email}). Account access revoked.`,
      targetUser.id
    );
    this.writeDB(db);
    return { message: `Staff member ${targetUser.name} has been permanently removed and access revoked.` };
  }

  async getAccessRequests(): Promise<StaffAccessRequestRecord[]> {
    const db = this.readDB();
    return Array.isArray(db.accessRequests) ? db.accessRequests : [];
  }

  async createAccessRequest(payload: {
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    requestedRole?: string;
    notes?: string;
  }): Promise<StaffAccessRequestRecord> {
    const db = this.readDB();
    if (!Array.isArray(db.accessRequests)) db.accessRequests = [];
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();
    const existingPending = db.accessRequests.find(
      (r) => r.email.toLowerCase() === normalizedEmail && r.status === 'pending'
    );
    if (existingPending) {
      throw new AppError(
        'An onboarding request for this email is already pending Administrator review.',
        409
      );
    }
    const now = new Date().toISOString();
    const record: StaffAccessRequestRecord = {
      id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fullName: String(payload.fullName || '').trim(),
      email: normalizedEmail,
      phone: String(payload.phone || '').trim(),
      department: String(payload.department || 'Operations').trim() || 'Operations',
      requestedRole: String(payload.requestedRole || 'staff').trim() || 'staff',
      notes: String(payload.notes || '').trim(),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    db.accessRequests.unshift(record);
    this.pushAudit(
      db,
      { id: 'usr_onboarding', name: record.fullName, role: 'applicant' },
      'ACCESS_REQUEST_SUBMITTED',
      'AUTH',
      `Staff onboarding access request submitted for ${record.fullName} (${record.email}, requested role: ${record.requestedRole}).`,
      record.id
    );
    this.writeDB(db);
    return record;
  }

  async resolveAccessRequest(
    actor: RepositoryUser,
    id: string,
    status: 'approved' | 'declined',
    reviewNote = ''
  ): Promise<StaffAccessRequestRecord> {
    const db = this.readDB();
    if (!Array.isArray(db.accessRequests)) db.accessRequests = [];
    const target = db.accessRequests.find((r) => r.id === id);
    if (!target) throw new AppError('Staff access request not found.', 404);
    target.status = status;
    target.reviewedByName = actor.name;
    target.reviewedAt = new Date().toISOString();
    target.reviewNote = reviewNote.trim();
    target.updatedAt = new Date().toISOString();
    this.pushAudit(
      db,
      actor,
      status === 'approved' ? 'ACCESS_REQUEST_APPROVED' : 'ACCESS_REQUEST_DECLINED',
      'AUTH',
      `${status === 'approved' ? 'Approved' : 'Declined'} staff access request for ${target.fullName} (${target.email}).`,
      target.id
    );
    this.writeDB(db);
    return target;
  }

  async getRoles() {
    const db = this.readDB();
    const rolesList = db.roles && db.roles.length > 0 ? db.roles : DEFAULT_SYSTEM_ROLES;
    const rolesWithCounts = rolesList.map((role: any) => ({
      ...role,
      assignedCount: db.users.filter((u: any) => u.role === role.id && u.active).length,
    }));
    return { roles: rolesWithCounts, permissions: PERMISSION_DEFINITIONS };
  }

  async createRole(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const { name, description, category, permissions, colorBadge } = payload;
    if (!name || !name.trim()) throw new AppError('Role name is required.', 400);
    const trimmedName = name.trim();
    const existing = (db.roles || []).find((r: any) => r.name.toLowerCase() === trimmedName.toLowerCase());
    if (existing) throw new AppError(`A role named "${trimmedName}" already exists.`, 400);
    const newRole = {
      id: `role_${Date.now()}`,
      name: trimmedName,
      description: description?.trim() || 'Custom organizational role.',
      category: category?.trim() || 'Custom',
      isSystem: false,
      active: true,
      permissions: Array.isArray(permissions) ? permissions : [],
      colorBadge: colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!db.roles) db.roles = [];
    db.roles.push(newRole);
    this.pushAudit(db, actor, 'ROLE_CREATED', 'AUTH', `Created custom role "${newRole.name}" with ${newRole.permissions.length} permissions.`, newRole.id);
    this.writeDB(db);
    return { ...newRole, assignedCount: 0 };
  }

  async updateRole(actor: RepositoryUser, id: string, payload: any) {
    const db = this.readDB();
    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === id);
    if (roleIndex === -1) throw new AppError('Role not found.', 404);
    const targetRole = db.roles[roleIndex];
    const { name, description, category, permissions, colorBadge, active } = payload;
    let newPermissions = targetRole.permissions;
    if (Array.isArray(permissions)) {
      newPermissions = targetRole.id === 'admin' ? DEFAULT_SYSTEM_ROLES[0].permissions : permissions;
    }
    db.roles[roleIndex] = {
      ...targetRole,
      name: targetRole.id === 'admin' ? targetRole.name : (name?.trim() || targetRole.name),
      description: description !== undefined ? description.trim() : targetRole.description,
      category: category !== undefined ? category.trim() : targetRole.category,
      permissions: newPermissions,
      colorBadge: colorBadge || targetRole.colorBadge,
      active: targetRole.id === 'admin' ? true : (active !== undefined ? Boolean(active) : targetRole.active),
      updatedAt: new Date().toISOString(),
    };
    this.pushAudit(db, actor, 'ROLE_UPDATED', 'AUTH', `Updated permissions & details for role "${db.roles[roleIndex].name}".`, targetRole.id);
    this.writeDB(db);
    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    return { ...db.roles[roleIndex], assignedCount };
  }

  async deleteRole(actor: RepositoryUser, id: string) {
    const db = this.readDB();
    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === id);
    if (roleIndex === -1) throw new AppError('Role not found.', 404);
    const targetRole = db.roles[roleIndex];
    if (targetRole.isSystem) {
      throw new AppError('System default roles cannot be deleted. You may deactivate custom roles instead.', 400);
    }
    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    if (assignedCount > 0) {
      throw new AppError(
        `Cannot delete role "${targetRole.name}" because it is currently assigned to ${assignedCount} active staff member(s). Please reassign staff first.`,
        400
      );
    }
    db.roles.splice(roleIndex, 1);
    this.pushAudit(db, actor, 'ROLE_DELETED', 'AUTH', `Permanently deleted custom role "${targetRole.name}".`, id);
    this.writeDB(db);
    return { message: `Custom role "${targetRole.name}" has been permanently removed.` };
  }

  async toggleRole(actor: RepositoryUser, id: string) {
    const db = this.readDB();
    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === id);
    if (roleIndex === -1) throw new AppError('Role not found.', 404);
    const targetRole = db.roles[roleIndex];
    if (targetRole.id === 'admin') {
      throw new AppError('The Administrator role cannot be deactivated.', 400);
    }
    targetRole.active = !targetRole.active;
    targetRole.updatedAt = new Date().toISOString();
    this.pushAudit(
      db,
      actor,
      'ROLE_STATUS_TOGGLED',
      'AUTH',
      `${targetRole.active ? 'Activated' : 'Deactivated'} role "${targetRole.name}".`,
      targetRole.id
    );
    this.writeDB(db);
    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    return { ...targetRole, assignedCount };
  }

  async duplicateRole(actor: RepositoryUser, id: string, customName?: string) {
    const db = this.readDB();
    const sourceRole = (db.roles || []).find((r: any) => r.id === id);
    if (!sourceRole) throw new AppError('Source role not found.', 404);
    const name = customName?.trim() || `${sourceRole.name} (Copy)`;
    const duplicatedRole = {
      id: `role_${Date.now()}`,
      name,
      description: `Template based on ${sourceRole.name}. ${sourceRole.description}`,
      category: sourceRole.category || 'Custom',
      isSystem: false,
      active: true,
      permissions: [...sourceRole.permissions],
      colorBadge: sourceRole.colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!db.roles) db.roles = [];
    db.roles.push(duplicatedRole);
    this.pushAudit(db, actor, 'ROLE_DUPLICATED', 'AUTH', `Duplicated role "${sourceRole.name}" as "${name}".`, duplicatedRole.id);
    this.writeDB(db);
    return { ...duplicatedRole, assignedCount: 0 };
  }

  async checkPermission(user: RepositoryUser | null, permissionId: string): Promise<boolean> {
    if (!user) return false;
    const db = this.readDB();
    return userHasPermission(user, permissionId, db.roles || DEFAULT_SYSTEM_ROLES);
  }

  async getSettings() {
    return this.readDB().settings;
  }

  async updateSettings(actor: RepositoryUser, incoming: any) {
    const db = this.readDB();
    const sanitized = { ...incoming };
    if (sanitized.website && String(sanitized.website).includes('daroyalenterprise.com')) {
      sanitized.website = INITIAL_COMPANY_SETTINGS.website;
    }
    db.settings = {
      ...db.settings,
      ...sanitized,
      companyName: sanitized.companyName || 'D.A ROYAL XPRESS',
      website: sanitized.website || INITIAL_COMPANY_SETTINGS.website,
    };
    this.pushAudit(db, actor, 'SETTINGS_UPDATED', 'SETTINGS', 'Updated company profile and financial parameters.');
    this.writeDB(db);
    return db.settings;
  }

  async saveLogo(actor: RepositoryUser, logoUrl: string) {
    const db = this.readDB();
    db.settings.logoUrl = logoUrl;
    db.settings.logoIsCustom = Boolean(logoUrl);
    this.pushAudit(db, actor, 'LOGO_UPLOADED', 'SETTINGS', 'Uploaded new official D.A ROYAL XPRESS brand logo.');
    this.writeDB(db);
    return { logoUrl: db.settings.logoUrl };
  }

  async getCustomers(includeArchived = false) {
    const db = this.readDB();
    const sourceCustomers = includeArchived ? db.customers : db.customers.filter((c: any) => !c.isArchived);
    return sourceCustomers.map((cust) => {
      const custTxns = db.transactions.filter((t) => t.customerId === cust.id);
      const custPayments = db.payments.filter((p) => p.customerId === cust.id);
      return {
        ...cust,
        totalPurchases: custTxns.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0),
        totalPaid: custPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
        outstandingBalance: custTxns.reduce((sum, t) => sum + Number(t.outstandingBalance || 0), 0),
        transactionsCount: custTxns.length,
        receiptsCount: custPayments.length,
      };
    });
  }

  async createCustomer(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const { name, phone, email, address, category, notes } = payload;
    if (!name || !phone) throw new AppError('Customer name and phone number are required.', 400);
    const duplicate = db.customers.find(
      (c) =>
        c.phone.replace(/[\s-]/g, '') === phone.replace(/[\s-]/g, '') ||
        (email && c.email.toLowerCase() === email.toLowerCase()) ||
        c.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    const newCustomer = {
      id: `cust_${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      email: (email || '').trim(),
      address: (address || 'Accra, Ghana').trim(),
      category: category || 'Corporate',
      notes: notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.customers.unshift(newCustomer);
    this.pushAudit(db, actor, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${newCustomer.name}`, newCustomer.id);
    this.writeDB(db);
    return {
      customer: newCustomer,
      duplicateWarning: duplicate ? `Note: A customer with similar details already exists (${duplicate.name}).` : null,
    };
  }

  async updateCustomer(actor: RepositoryUser, id: string, payload: any) {
    const db = this.readDB();
    const index = db.customers.findIndex((c) => c.id === id);
    if (index === -1) throw new AppError('Customer not found.', 404);
    const { name, phone, email, address, category, notes } = payload;
    db.customers[index] = {
      ...db.customers[index],
      name: name ?? db.customers[index].name,
      phone: phone ?? db.customers[index].phone,
      email: email ?? db.customers[index].email,
      address: address ?? db.customers[index].address,
      category: category ?? db.customers[index].category,
      notes: notes ?? db.customers[index].notes,
      updatedAt: new Date().toISOString(),
    };
    this.pushAudit(db, actor, 'CUSTOMER_UPDATED', 'CUSTOMER', `Updated customer: ${db.customers[index].name}`, id);
    this.writeDB(db);
    return db.customers[index];
  }

  async deleteCustomer(actor: RepositoryUser, id: string) {
    const db = this.readDB();
    const index = db.customers.findIndex((c) => c.id === id);
    if (index === -1) throw new AppError('Customer record not found.', 404);
    const targetCustomer = db.customers[index];
    const linkedTxns = db.transactions.filter((t) => t.customerId === id);
    const linkedPayments = db.payments.filter((p) => p.customerId === id);
    const linkedReceipts = db.receipts.filter((r) => r.customerId === id || r.snapshot?.customer?.id === id);

    if (linkedTxns.length > 0 || linkedPayments.length > 0 || linkedReceipts.length > 0) {
      targetCustomer.isArchived = true;
      targetCustomer.archivedAt = new Date().toISOString();
      targetCustomer.archivedBy = `${actor.name} (${actor.role})`;
      this.pushAudit(
        db,
        actor,
        'CUSTOMER_ARCHIVED',
        'CUSTOMER',
        `Customer "${targetCustomer.name}" archived from active management. Preserved ${linkedTxns.length} orders, ${linkedPayments.length} payments, and ${linkedReceipts.length} statutory receipts intact.`,
        targetCustomer.id
      );
      this.writeDB(db);
      return {
        isArchived: true,
        message: `Customer "${targetCustomer.name}" safely removed from active directory. Financial records (${linkedTxns.length} orders, ${linkedReceipts.length} receipts) remain fully preserved.`,
      };
    }

    db.customers.splice(index, 1);
    this.pushAudit(
      db,
      actor,
      'CUSTOMER_DELETED',
      'CUSTOMER',
      `Deleted customer "${targetCustomer.name}" (No associated financial records).`,
      id
    );
    this.writeDB(db);
    return { isArchived: false, message: `Customer "${targetCustomer.name}" deleted successfully.` };
  }

  async getProducts() {
    return this.readDB().products;
  }

  async createProduct(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const { name, description, category, unitPrice, currency, unit, costPrice } = payload;
    if (!name || unitPrice === undefined) throw new AppError('Service name and price are required.', 400);
    const newProduct = {
      id: `prd_${Date.now()}`,
      name: name.trim(),
      description: (description || '').trim(),
      category: category || 'Custom Services',
      unitPrice: Number(unitPrice),
      currency: currency || db.settings.defaultCurrency || 'GHS',
      unit: unit || 'Unit',
      costPrice: costPrice !== undefined ? Number(costPrice) : undefined,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.products.push(newProduct);
    this.pushAudit(db, actor, 'PRODUCT_CREATED', 'PRODUCT', `Added service: ${newProduct.name}`, newProduct.id);
    this.writeDB(db);
    return newProduct;
  }

  async updateProduct(actor: RepositoryUser, id: string, payload: any) {
    const db = this.readDB();
    const index = db.products.findIndex((p) => p.id === id);
    if (index === -1) throw new AppError('Product not found.', 404);
    const { name, description, category, unitPrice, currency, unit, costPrice, active } = payload;
    db.products[index] = {
      ...db.products[index],
      name: name ?? db.products[index].name,
      description: description ?? db.products[index].description,
      category: category ?? db.products[index].category,
      unitPrice: unitPrice !== undefined ? Number(unitPrice) : db.products[index].unitPrice,
      currency: currency ?? db.products[index].currency,
      unit: unit ?? db.products[index].unit,
      costPrice: costPrice !== undefined ? Number(costPrice) : db.products[index].costPrice,
      active: active !== undefined ? Boolean(active) : db.products[index].active,
    };
    this.pushAudit(db, actor, 'PRODUCT_UPDATED', 'PRODUCT', `Updated service item: ${db.products[index].name}`, id);
    this.writeDB(db);
    return db.products[index];
  }

  async getTransactions() {
    return this.readDB().transactions;
  }

  async createTransaction(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      saveAsCustomer,
      transactionDate,
      currency,
      items,
      discountAmount,
      taxAmount,
      notes,
      orderStatus,
      idempotencyKey,
    } = payload;

    const itemsFingerprint = (items || [])
      .map((i: any) => `${i.name || ''}_${i.quantity || 1}_${i.unitPrice || 0}`)
      .join('|');
    const submissionKey = idempotencyKey || `${actor.id}_${(customerName || customerId || '').trim()}_${itemsFingerprint}`;
    const existingSubmission = recentSubmissions.get(submissionKey);
    if (existingSubmission && Date.now() - existingSubmission.timestamp < 3000) {
      return { transaction: existingSubmission.transaction, cachedDuplicate: true };
    }

    const existingCustomer = customerId ? db.customers.find((c) => c.id === customerId) : null;
    let resolvedName = (customerName || existingCustomer?.name || '').trim();
    let resolvedPhone = (customerPhone || existingCustomer?.phone || '').trim();
    let resolvedEmail = (customerEmail || existingCustomer?.email || '').trim();
    let resolvedAddress = (customerAddress || existingCustomer?.address || 'Accra, Ghana').trim();
    let resolvedCustId = existingCustomer?.id || customerId;

    if (!resolvedName) throw new AppError('Customer name is required.', 400);

    if (!resolvedCustId) {
      const match = db.customers.find(
        (c) =>
          c.name.toLowerCase() === resolvedName.toLowerCase() ||
          (resolvedPhone && c.phone.replace(/[\s-]/g, '') === resolvedPhone.replace(/[\s-]/g, ''))
      );
      if (match) {
        resolvedCustId = match.id;
        if (!resolvedPhone) resolvedPhone = match.phone;
        if (!resolvedEmail) resolvedEmail = match.email;
        if (!resolvedAddress) resolvedAddress = match.address;
      } else if (saveAsCustomer) {
        resolvedCustId = `cust_${Date.now()}`;
        db.customers.unshift({
          id: resolvedCustId,
          name: resolvedName,
          phone: resolvedPhone || '+233 24 000 0000',
          email: resolvedEmail,
          address: resolvedAddress,
          category: 'Individual',
          notes: 'Auto-registered during transaction creation',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        this.pushAudit(db, actor, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${resolvedName}`, resolvedCustId);
      } else {
        resolvedCustId = `cust_guest_${Date.now()}`;
      }
    }

    if (!items || !items.length) {
      throw new AppError('At least one service/product line item is required.', 400);
    }

    const resolvedTxnDate = transactionDate || new Date().toISOString().slice(0, 10);
    const txnCurrency = currency || db.settings.defaultCurrency || 'GHS';

    const formattedItems = items.map((item: any, idx: number) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const price = Number(item.unitPrice) || 0;
      let resolvedProductId = item.productId || '';

      if (item.saveToCatalogue && !resolvedProductId && (actor.role === 'admin' || actor.role === 'manager')) {
        const existingPrd = db.products.find(
          (p) => p.name.toLowerCase() === (item.name || '').trim().toLowerCase()
        );
        if (!existingPrd) {
          const newCatalogueItem = {
            id: `prd_${Date.now()}_${idx}`,
            name: (item.name || 'Custom Service').trim(),
            description: (item.description || '').trim(),
            category: item.category || 'Custom Services',
            unitPrice: price,
            currency: txnCurrency,
            unit: 'Unit',
            active: true,
            createdAt: new Date().toISOString(),
          };
          db.products.push(newCatalogueItem);
          this.pushAudit(
            db,
            actor,
            'PRODUCT_CREATED',
            'PRODUCT',
            `Saved custom item to catalogue from transaction: ${newCatalogueItem.name}`,
            newCatalogueItem.id
          );
          resolvedProductId = newCatalogueItem.id;
        } else {
          resolvedProductId = existingPrd.id;
        }
      }

      return {
        id: `item_${Date.now()}_${idx}`,
        productId: resolvedProductId,
        name: (item.name || 'Custom Service').trim(),
        description: (item.description || '').trim(),
        category: item.category || 'Custom Services',
        quantity: qty,
        unitPrice: price,
        lineTotal: qty * price,
      };
    });

    const subtotal = formattedItems.reduce((acc: number, item: any) => acc + item.lineTotal, 0);
    const discount = Math.max(0, Number(discountAmount) || 0);
    const tax = Math.max(0, Number(taxAmount) || 0);
    const grandTotal = Math.max(0, subtotal - discount + tax);

    const count = db.transactions.length + 1;
    const year = new Date().getFullYear();
    const reference = `DARX-TXN-${year}-${String(count).padStart(4, '0')}`;

    const newTransaction = {
      id: `txn_${Date.now()}`,
      reference,
      customerId: resolvedCustId,
      customerName: resolvedName,
      customerPhone: resolvedPhone,
      customerEmail: resolvedEmail,
      customerAddress: resolvedAddress,
      transactionDate: resolvedTxnDate,
      currency: txnCurrency,
      items: formattedItems,
      subtotal,
      discountAmount: discount,
      taxAmount: tax,
      grandTotal,
      amountPaid: 0,
      outstandingBalance: grandTotal,
      paymentStatus: 'Unpaid',
      orderStatus: orderStatus || 'New',
      notes: notes || '',
      staffId: actor.id,
      staffName: actor.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.transactions.unshift(newTransaction);
    this.pushAudit(
      db,
      actor,
      'TRANSACTION_CREATED',
      'TRANSACTION',
      `Created transaction ${reference} for ${resolvedName} (Total: ${txnCurrency} ${grandTotal.toFixed(2)}, Date: ${resolvedTxnDate})`,
      newTransaction.id
    );
    this.writeDB(db);
    recentSubmissions.set(submissionKey, { timestamp: Date.now(), transaction: newTransaction });
    return { transaction: newTransaction };
  }

  async updateTransaction(actor: RepositoryUser, id: string, payload: any) {
    const db = this.readDB();
    const index = db.transactions.findIndex((t) => t.id === id);
    if (index === -1) throw new AppError('Transaction not found.', 404);
    const currentTxn = db.transactions[index];
    if (payload.orderStatus) currentTxn.orderStatus = payload.orderStatus;
    if (payload.notes !== undefined) currentTxn.notes = payload.notes;
    currentTxn.updatedAt = new Date().toISOString();
    this.pushAudit(
      db,
      actor,
      'TRANSACTION_UPDATED',
      'TRANSACTION',
      `Updated transaction ${currentTxn.reference} order status to ${currentTxn.orderStatus}`,
      currentTxn.id
    );
    this.writeDB(db);
    return currentTxn;
  }

  async deleteTransaction(actor: RepositoryUser, id: string) {
    const db = this.readDB();
    const index = db.transactions.findIndex((t) => t.id === id);
    if (index === -1) throw new AppError('Transaction not found.', 404);
    const targetTxn = db.transactions[index];
    db.transactions.splice(index, 1);
    this.pushAudit(
      db,
      actor,
      'ORDER_DELETED',
      'TRANSACTION',
      `Deleted service order ${targetTxn.reference} for customer ${targetTxn.customerName} (Total: ${targetTxn.currency} ${Number(targetTxn.grandTotal || 0).toFixed(2)}). Customer records, payments, and generated receipts remain intact.`,
      targetTxn.id
    );
    this.writeDB(db);
    return {
      message: `Service order ${targetTxn.reference} deleted successfully. Customer accounts and financial receipts remain preserved.`,
    };
  }

  async clearAllTransactions(actor: RepositoryUser) {
    const db = this.readDB();
    const clearedCount = db.transactions.length;
    db.transactions = [];
    this.pushAudit(
      db,
      actor,
      'ALL_ORDERS_CLEARED',
      'TRANSACTION',
      `Cleared ${clearedCount} active service orders. Customer ledgers, receipts, and payment records remain preserved.`
    );
    this.writeDB(db);
    return {
      count: clearedCount,
      message: `Cleared ${clearedCount} service order(s) successfully. Receipts and customer records are safely preserved.`,
    };
  }

  async getPayments() {
    return this.readDB().payments;
  }

  async recordPayment(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const {
      transactionId,
      amount,
      paymentMethod,
      paymentType,
      referenceNote,
      paymentDate,
      idempotencyKey,
      allowDuplicate,
    } = payload;
    const txn = db.transactions.find((t) => t.id === transactionId);
    if (!txn) throw new AppError('Transaction not found.', 404);

    if (idempotencyKey) {
      const existingByKey = db.payments.find((p) => p.idempotencyKey === idempotencyKey);
      if (existingByKey) {
        return { payment: existingByKey, receipt: null, transaction: txn, cachedDuplicate: true };
      }
    }

    const payAmount = Number(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400);
    }
    if (payAmount > Number(txn.outstandingBalance || 0) + 0.001) {
      throw new AppError(
        `Payment amount (${txn.currency} ${payAmount.toFixed(2)}) exceeds remaining balance (${txn.currency} ${Number(txn.outstandingBalance || 0).toFixed(2)}).`,
        400
      );
    }

    const method = paymentMethod || 'Cash';
    const createdIso = parseOptionalPaymentTimestamp(paymentDate);
    if (!allowDuplicate) {
      const recentDup = db.payments.find(
        (p) =>
          p.transactionId === txn.id &&
          Math.abs(Number(p.amount) - payAmount) < 0.005 &&
          p.paymentMethod === method &&
          Date.now() - new Date(p.createdAt).getTime() < 15000
      );
      if (recentDup) {
        throw new AppError(
          'A matching payment for this transaction was just recorded. Please review the payment ledger before recording another.',
          409
        );
      }
    }

    const paymentId = `pay_${Date.now()}`;
    const previousPaid = Number(txn.amountPaid || 0);
    const newCumulativePaid = previousPaid + payAmount;
    const newRemainingBalance = Math.max(0, Number(txn.grandTotal) - newCumulativePaid);

    let paymentStatus = 'Partially Paid';
    if (newRemainingBalance <= 0.001) paymentStatus = 'Paid';
    else if (newCumulativePaid <= 0) paymentStatus = 'Unpaid';

    const type =
      paymentType ||
      (newRemainingBalance <= 0.001 ? 'Full Payment' : previousPaid === 0 ? 'Deposit' : 'Instalment');

    const newPayment = {
      id: paymentId,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      transactionId: txn.id,
      transactionReference: txn.reference,
      customerId: txn.customerId,
      customerName: txn.customerName,
      receiptId: '',
      receiptNumber: '',
      amount: payAmount,
      currency: txn.currency,
      paymentMethod: method,
      paymentType: type,
      referenceNote: referenceNote || '',
      staffId: actor.id,
      staffName: actor.name,
      createdAt: createdIso,
    };

    txn.amountPaid = newCumulativePaid;
    txn.outstandingBalance = newRemainingBalance;
    txn.paymentStatus = paymentStatus;
    txn.updatedAt = new Date().toISOString();

    db.payments.unshift(newPayment);

    this.pushAudit(
      db,
      actor,
      'PAYMENT_RECORDED',
      'PAYMENT',
      `Recorded ${type} of ${txn.currency} ${payAmount.toFixed(2)} on ${txn.reference}. Receipt not yet generated. Outstanding: ${txn.currency} ${newRemainingBalance.toFixed(2)}`,
      paymentId
    );
    this.writeDB(db);
    return { payment: newPayment, receipt: null, transaction: txn };
  }

  async generateReceiptForPayment(actor: RepositoryUser, payload: { paymentId: string; notes?: string }) {
    const db = this.readDB();
    const { paymentId, notes } = payload || {};
    if (!paymentId) throw new AppError('Payment ID is required to generate a receipt.', 400);
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment) throw new AppError('Payment record not found.', 404);
    if (payment.receiptId || db.receipts.some((r) => r.paymentId === payment.id)) {
      throw new AppError('An official receipt has already been generated for this payment.', 409);
    }

    const txn = db.transactions.find((t) => t.id === payment.transactionId);
    if (!txn) throw new AppError('Linked transaction not found for this payment.', 404);
    const customer = db.customers.find((c) => c.id === txn.customerId);

    const currentSeq = Number(db.settings.receiptNumberSequence || 1001);
    const year = new Date().getFullYear();
    const receiptPrefix = db.settings.receiptPrefix || 'DARX-REC';
    const receiptNumber = `${receiptPrefix}-${year}-${String(currentSeq).padStart(6, '0')}`;
    db.settings.receiptNumberSequence = currentSeq + 1;

    const receiptId = `rec_${Date.now()}`;
    const txnPayments = db.payments
      .filter((p) => p.transactionId === txn.id && p.paymentType !== 'Refund')
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    let cumulativeAtPayment = 0;
    for (const p of txnPayments) {
      cumulativeAtPayment += Number(p.amount || 0);
      if (p.id === payment.id) break;
    }
    if (cumulativeAtPayment === 0) cumulativeAtPayment = Number(payment.amount || 0);
    const previousPaid = Math.max(0, cumulativeAtPayment - Number(payment.amount || 0));
    const remainingBalance = Math.max(0, Number(txn.grandTotal || 0) - cumulativeAtPayment);
    const status = remainingBalance <= 0.001 ? 'Paid' : cumulativeAtPayment > 0 ? 'Partially Paid' : 'Unpaid';

    const receiptSnapshot = {
      company: {
        companyName: db.settings.companyName,
        tagline: db.settings.tagline,
        motto: db.settings.motto,
        corporateStatement: db.settings.corporateStatement,
        brandStatement: db.settings.brandStatement,
        location: db.settings.location,
        address: db.settings.address,
        website: db.settings.website,
        email: db.settings.email,
        phoneNumbers: db.settings.phoneNumbers,
        founder: db.settings.founder,
        logoUrl: db.settings.logoUrl || '',
        signatureTitle: db.settings.signatureTitle,
        signatureImage: db.settings.signatureImage || '',
      },
      customer: {
        id: txn.customerId,
        name: txn.customerName,
        phone: txn.customerPhone,
        email: txn.customerEmail,
        address: txn.customerAddress || customer?.address || 'Accra, Ghana',
      },
      transaction: {
        reference: txn.reference,
        transactionDate: normalizeDateOnly(txn.transactionDate, safeIsoTimestamp(txn.createdAt).slice(0, 10)),
        items: JSON.parse(JSON.stringify(txn.items || [])),
        subtotal: Number(txn.subtotal || 0),
        discountAmount: Number(txn.discountAmount || 0),
        taxAmount: Number(txn.taxAmount || 0),
        grandTotal: Number(txn.grandTotal || 0),
        currency: txn.currency,
        orderStatus: txn.orderStatus,
      },
      payment: {
        paymentId: payment.id,
        amountPaidThisReceipt: Number(payment.amount || 0),
        cumulativePaid: cumulativeAtPayment,
        previousPaid,
        remainingBalance,
        paymentMethod: payment.paymentMethod,
        paymentType: payment.paymentType,
        paymentStatus: status,
      },
    };

    const receiptIssueDate = safeIsoTimestamp(payment.createdAt);
    const newReceipt = {
      id: receiptId,
      receiptNumber,
      transactionId: txn.id,
      paymentId: payment.id,
      amount: Number(payment.amount || 0),
      currency: payment.currency || txn.currency,
      balanceRemaining: remainingBalance,
      issueDate: receiptIssueDate,
      staffId: actor.id,
      staffName: actor.name,
      snapshot: receiptSnapshot,
      notes:
        (notes && notes.trim()) ||
        payment.referenceNote ||
        (remainingBalance <= 0.001
          ? 'Full payment completed.'
          : `Balance of ${txn.currency} ${remainingBalance.toFixed(2)} remaining.`),
      status,
      createdAt: new Date().toISOString(),
    };

    payment.receiptId = receiptId;
    payment.receiptNumber = receiptNumber;
    db.receipts.unshift(newReceipt);

    this.pushAudit(
      db,
      actor,
      'RECEIPT_ISSUED',
      'RECEIPT',
      `Explicitly generated official receipt ${receiptNumber} for payment ${payment.id} (${txn.customerName})`,
      receiptId
    );
    this.writeDB(db);
    return { receipt: newReceipt, payment };
  }

  async getReceipts(includeArchived = false) {
    const db = this.readDB();
    return includeArchived ? db.receipts : db.receipts.filter((r) => !r.clearedFromView);
  }

  async getReceipt(idOrNumber: string) {
    const db = this.readDB();
    return db.receipts.find((r) => r.id === idOrNumber || r.receiptNumber === idOrNumber) || null;
  }

  async deleteReceipt(actor: RepositoryUser, idOrNumber: string) {
    const db = this.readDB();
    const receipt = db.receipts.find((r) => r.id === idOrNumber || r.receiptNumber === idOrNumber);
    if (!receipt) throw new AppError('Receipt record not found.', 404);
    receipt.clearedFromView = true;
    receipt.isArchived = true;
    receipt.archivedAt = new Date().toISOString();
    receipt.archivedBy = `${actor.name} (${actor.role})`;
    this.pushAudit(
      db,
      actor,
      'RECEIPT_REMOVED_ARCHIVED',
      'RECEIPT',
      `Administrator removed receipt #${receipt.receiptNumber} from active view (archived for statutory compliance). Customer: ${receipt.snapshot?.customer?.name || 'Customer'}. Original payment evidence preserved.`,
      receipt.id
    );
    this.writeDB(db);
    return { message: `Receipt #${receipt.receiptNumber} safely cleared from active history and archived.` };
  }

  async clearAllReceipts(actor: RepositoryUser) {
    const db = this.readDB();
    let clearedCount = 0;
    const nowIso = new Date().toISOString();
    db.receipts.forEach((r) => {
      if (!r.clearedFromView) {
        r.clearedFromView = true;
        r.isArchived = true;
        r.archivedAt = nowIso;
        r.archivedBy = `${actor.name} (${actor.role})`;
        clearedCount += 1;
      }
    });
    this.pushAudit(
      db,
      actor,
      'RECEIPT_HISTORY_BULK_CLEARED',
      'RECEIPT',
      `Administrator cleared ${clearedCount} active receipt(s) from history view. All underlying payments, transaction references, and audit records remain preserved.`
    );
    this.writeDB(db);
    return {
      clearedCount,
      message: `Successfully cleared and archived ${clearedCount} receipt records from active view. Financial audit trails and payments remain preserved.`,
    };
  }

  async voidReceipt(actor: RepositoryUser, idOrNumber: string, voidReason: string) {
    const db = this.readDB();
    if (!voidReason || !voidReason.trim()) {
      throw new AppError('A traceable reason for voiding this receipt is required.', 400);
    }
    const receipt = db.receipts.find((r) => r.id === idOrNumber || r.receiptNumber === idOrNumber);
    if (!receipt) throw new AppError('Receipt not found.', 404);
    if (receipt.status === 'Voided') throw new AppError('Receipt is already voided.', 400);

    receipt.status = 'Voided';
    receipt.voidReason = voidReason;
    receipt.voidedAt = new Date().toISOString();
    receipt.voidedBy = `${actor.name} (${actor.role})`;

    const payment = db.payments.find((p) => p.id === receipt.paymentId);
    if (payment) {
      payment.paymentType = 'Refund';
      const txn = db.transactions.find((t) => t.id === payment.transactionId);
      if (txn) {
        txn.amountPaid = Math.max(0, txn.amountPaid - payment.amount);
        txn.outstandingBalance = Math.min(txn.grandTotal, txn.outstandingBalance + payment.amount);
        txn.paymentStatus = txn.amountPaid === 0 ? 'Unpaid' : 'Partially Paid';
        txn.updatedAt = new Date().toISOString();
      }
    }

    this.pushAudit(
      db,
      actor,
      'RECEIPT_VOIDED',
      'RECEIPT',
      `Voided receipt ${receipt.receiptNumber}. Reason: "${voidReason}". Linked payment reversed in balances.`,
      receipt.id
    );
    this.writeDB(db);
    return receipt;
  }

  async getDeliveryLogs() {
    return this.readDB().deliveryLogs;
  }

  async sendDelivery(actor: RepositoryUser, payload: any) {
    const db = this.readDB();
    const { receiptNumber, customerId, recipientContact, channel, exportFormat, messageText } = payload;
    const receipt = db.receipts.find((r) => r.receiptNumber === receiptNumber || r.id === receiptNumber);
    if (!receipt) throw new AppError('Receipt not found.', 404);

    const customer = db.customers.find((c) => c.id === customerId) || {
      name: receipt.snapshot?.customer?.name || 'Valued Customer',
    };
    const duplicateDelivery = db.deliveryLogs.find(
      (l) => l.receiptNumber === receipt.receiptNumber && l.channel === channel && (l.status === 'Delivered' || l.status === 'Sent')
    );

    let deliveryStatus: 'Pending' | 'Prepared' | 'Sent' | 'Delivered' | 'Failed' = 'Prepared';
    let providerDetails = '';
    if (channel === 'Email') {
      deliveryStatus = 'Sent';
      providerDetails = `Dispatched via D.A ROYAL XPRESS Mail Gateway to ${recipientContact} (Provider Message-ID: <${Date.now()}@daroyalxpress.com>)`;
    } else if (channel === 'WhatsApp') {
      deliveryStatus = 'Prepared';
      providerDetails = `WhatsApp Web / Native intent prepared for ${recipientContact}. Attachment requires user native dispatch confirmation.`;
    } else {
      deliveryStatus = 'Delivered';
      providerDetails = `Exported as ${exportFormat || 'PDF'} for direct client physical handover.`;
    }

    const logEntry = {
      id: `del_${Date.now()}`,
      receiptNumber: receipt.receiptNumber,
      receiptId: receipt.id,
      customerId: receipt.snapshot?.customer?.id || customerId,
      customerName: receipt.snapshot?.customer?.name || customer.name,
      recipientContact: recipientContact || customer.phone || customer.email,
      channel: channel || 'Email',
      exportFormat: exportFormat || 'PDF',
      status: deliveryStatus,
      messageText: messageText || '',
      providerDetails,
      staffId: actor.id,
      staffName: actor.name,
      createdAt: new Date().toISOString(),
    };

    db.deliveryLogs.unshift(logEntry);
    this.pushAudit(
      db,
      actor,
      'RECEIPT_DELIVERED',
      'DELIVERY',
      `Receipt ${receipt.receiptNumber} dispatched via ${channel} to ${logEntry.recipientContact} (Status: ${deliveryStatus})`,
      logEntry.id
    );
    this.writeDB(db);
    return {
      log: logEntry,
      duplicateWarning: duplicateDelivery
        ? `Warning: Receipt ${receipt.receiptNumber} was previously sent via ${channel} on ${new Date(duplicateDelivery.createdAt).toLocaleDateString()}.`
        : null,
    };
  }

  async getReports(filters: {
    startDate?: string;
    endDate?: string;
    currency?: string;
    staffId?: string;
    category?: string;
  }) {
    const db = this.readDB();
    return computeReportsPayload(db.settings, db.transactions, db.payments, db.receipts.length, db.customers.length, filters);
  }

  async getAuditLogs() {
    return this.readDB().auditLogs;
  }

  async annotateAuditLog(actor: RepositoryUser, id: string, payload: { note?: string; retentionTag?: string }) {
    const db = this.readDB();
    const log = db.auditLogs.find((l) => l.id === id);
    if (!log) throw new AppError('Audit log entry not found.', 404);
    const { note, retentionTag } = payload;
    if (!note && !retentionTag) throw new AppError('Annotation note or retention tag is required.', 400);
    log.annotation = note || log.annotation;
    log.retentionTag = retentionTag || log.retentionTag;
    log.annotatedBy = actor.name;
    log.annotatedAt = new Date().toISOString();
    this.pushAudit(
      db,
      actor,
      'AUDIT_LOG_ANNOTATED',
      'AUDIT',
      `Administrator annotated audit record ${log.id} (${log.action}): ${note || retentionTag}`,
      log.id
    );
    this.writeDB(db);
    return log;
  }

  async applyAuditRetention(actor: RepositoryUser, payload: { policyName?: string; description?: string }) {
    const db = this.readDB();
    this.pushAudit(
      db,
      actor,
      'AUDIT_RETENTION_APPLIED',
      'AUDIT',
      `Retention policy enforced: ${payload.policyName || 'Standard 7-Year Enterprise Compliance'}. ${payload.description || 'Historical integrity validated and archived for compliance.'}`
    );
    this.writeDB(db);
  }

  async recordAttachment(actor: RepositoryUser, meta: any) {
    const db = this.readDB();
    if (!db.attachments) db.attachments = [];
    const entry = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...meta,
      uploadedBy: actor.id,
      createdAt: new Date().toISOString(),
    };
    db.attachments.unshift(entry);
    this.writeDB(db);
    return entry;
  }

  async getAttachments(entityType?: string, entityId?: string) {
    const db = this.readDB();
    return (db.attachments || []).filter(
      (a: any) => (!entityType || a.entityType === entityType) && (!entityId || a.entityId === entityId)
    );
  }

  async getAttachmentById(id: string) {
    const db = this.readDB();
    return (db.attachments || []).find((a: any) => a.id === id) || null;
  }

  async getAiGroundingData() {
    const db = this.readDB();
    return {
      settings: db.settings,
      transactions: db.transactions,
      customers: db.customers,
      products: db.products,
      receipts: db.receipts,
    };
  }

  async resetDemoData() {
    const fresh = getInitialDatabase();
    this.writeDB(fresh);
    return 'System reset to official initial state.';
  }
}

// ============================================================================
// 2. POSTGRESQL REPOSITORY (Live Supabase PostgreSQL via pg Pool)
// ============================================================================
class PostgresRepository implements DatabaseRepository {
  private pool: Pool;
  constructor(pool: Pool) {
    this.pool = pool;
  }

  getMode(): 'postgres' | 'json_fallback' {
    return 'postgres';
  }

  private async resolveProfileUuid(client: Pool | PoolClient, userId?: string): Promise<string | null> {
    if (!userId) return null;
    const res = await client.query(
      `SELECT id FROM public.profiles WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`,
      [userId]
    );
    return res.rows[0]?.id || null;
  }

  private async resolveCustomerUuid(client: Pool | PoolClient, custId?: string): Promise<string | null> {
    if (!custId) return null;
    const res = await client.query(
      `SELECT id FROM public.customers WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`,
      [custId]
    );
    return res.rows[0]?.id || null;
  }

  private async resolveTransactionUuid(client: Pool | PoolClient, txnId?: string): Promise<string | null> {
    if (!txnId) return null;
    const res = await client.query(
      `SELECT id FROM public.transactions WHERE legacy_id = $1 OR id::text = $1 OR reference = $1 LIMIT 1`,
      [txnId]
    );
    return res.rows[0]?.id || null;
  }

  private mapUserRow(row: any): RepositoryUser {
    return {
      id: row.legacy_id || row.profile_id,
      profileUuid: row.profile_id,
      authUserId: row.auth_user_id || undefined,
      hasAuthAccount: Boolean(row.auth_user_id),
      name: row.full_name,
      email: row.email,
      role: row.role_slug || 'staff',
      phone: row.phone || '',
      department: row.department || 'Operations',
      avatar: row.avatar_url || '',
      active: Boolean(row.active && row.staff_active !== false && row.role_active !== false),
      customPermissions: Array.isArray(row.custom_permissions) ? row.custom_permissions : [],
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private async insertAudit(
    client: Pool | PoolClient,
    user: { id?: string; profileUuid?: string; name?: string; role?: string } | null,
    action: string,
    category: string,
    details: string,
    recordId?: string
  ) {
    const profileUuid = user?.profileUuid || (await this.resolveProfileUuid(client, user?.id));
    const legacyAuditId = `aud_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await client.query(
      `INSERT INTO public.audit_logs (
        legacy_id, user_id, user_legacy_id, user_name, user_role, action, category, details, record_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        legacyAuditId,
        profileUuid,
        user?.id || 'usr_sys',
        user?.name || 'System / Automated',
        user?.role || 'admin',
        action,
        category,
        details,
        recordId || null,
      ]
    );
  }

  async findUserById(id: string): Promise<RepositoryUser | null> {
    const { rows } = await this.pool.query(
      `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
              p.avatar_url, p.active, p.created_at, s.active AS staff_active, s.department,
              s.custom_permissions, r.slug AS role_slug
       FROM public.profiles p
       LEFT JOIN public.staff s ON s.profile_id = p.id
       LEFT JOIN public.roles r ON r.id = s.role_id
       WHERE (p.legacy_id = $1 OR p.id::text = $1) AND p.active = TRUE AND COALESCE(s.active, TRUE) = TRUE
       LIMIT 1`,
      [id]
    );
    return rows[0] ? this.mapUserRow(rows[0]) : null;
  }

  async findUserByAuthIdOrEmail(authUserId: string, email: string): Promise<RepositoryUser | null> {
    const res = await this.resolveAuthUserStatus(authUserId, email);
    return res.status === 'active' ? res.user : null;
  }

  async resolveAuthUserStatus(authUserId: string, email: string): Promise<AuthUserLookupResult> {
    const { rows } = await this.pool.query(
      `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
              p.avatar_url, p.active, p.created_at, s.active AS staff_active, s.department,
              s.custom_permissions, r.slug AS role_slug, r.active AS role_active
       FROM public.profiles p
       LEFT JOIN public.staff s ON s.profile_id = p.id
       LEFT JOIN public.roles r ON r.id = s.role_id
       WHERE ($1 <> '' AND p.auth_user_id::text = $1)
          OR ($2 <> '' AND LOWER(p.email) = LOWER($2))
       ORDER BY CASE WHEN p.auth_user_id::text = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [authUserId || '', email || '']
    );
    if (!rows[0]) return { status: 'missing' };

    const row = rows[0];
    const isActive =
      Boolean(row.active) && row.staff_active !== false && row.role_active !== false;
    if (!isActive) return { status: 'inactive' };

    if (
      authUserId &&
      !row.auth_user_id &&
      email &&
      String(row.email || '').trim().toLowerCase() === email.trim().toLowerCase()
    ) {
      await this.pool.query(
        `UPDATE public.profiles SET auth_user_id = $1, updated_at = NOW() WHERE id = $2`,
        [authUserId, row.profile_id]
      );
      row.auth_user_id = authUserId;
    }

    return { status: 'active', user: this.mapUserRow(row) };
  }

  async getDefaultAdminUser(): Promise<RepositoryUser | null> {
    const { rows } = await this.pool.query(
      `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
              p.avatar_url, p.active, p.created_at, s.active AS staff_active,
              s.custom_permissions, r.slug AS role_slug
       FROM public.profiles p
       JOIN public.staff s ON s.profile_id = p.id
       JOIN public.roles r ON r.id = s.role_id
       WHERE p.active = TRUE AND s.active = TRUE
       ORDER BY CASE WHEN r.slug = 'admin' THEN 0 ELSE 1 END, p.created_at ASC
       LIMIT 1`
    );
    return rows[0] ? this.mapUserRow(rows[0]) : null;
  }

  async linkAuthUser(userId: string, authUserId: string): Promise<void> {
    await this.pool.query(
      `UPDATE public.profiles SET auth_user_id = $1 WHERE legacy_id = $2 OR id::text = $2`,
      [authUserId, userId]
    );
  }

  async provisionStaffAuthLink(
    actor: RepositoryUser,
    id: string,
    authUserId: string
  ): Promise<RepositoryUser> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email,
                r.slug AS role_slug
         FROM public.profiles p
         LEFT JOIN public.staff s ON s.profile_id = p.id
         LEFT JOIN public.roles r ON r.id = s.role_id
         WHERE p.legacy_id = $1 OR p.id::text = $1
         LIMIT 1
         FOR UPDATE OF p`,
        [id]
      );
      if (!found.rows[0]) {
        throw new AppError('Staff account not found.', 404);
      }
      const target = found.rows[0];
      if (target.auth_user_id && target.auth_user_id !== authUserId) {
        throw new AppError(
          'This staff profile is already linked to a different Supabase Auth user ID.',
          409
        );
      }
      const conflict = await client.query(
        `SELECT id FROM public.profiles WHERE auth_user_id = $1 AND id <> $2 LIMIT 1`,
        [authUserId, target.profile_id]
      );
      if (conflict.rows[0]) {
        throw new AppError(
          'This Supabase Auth user ID is already linked to another staff profile.',
          409
        );
      }

      await client.query(
        `UPDATE public.profiles SET auth_user_id = $1, updated_at = NOW() WHERE id = $2`,
        [authUserId, target.profile_id]
      );
      await this.insertAudit(
        client,
        actor,
        'STAFF_AUTH_PROVISIONED',
        'AUTH',
        `Provisioned Supabase Auth login for ${target.full_name} (${target.email}, role: ${target.role_slug || 'staff'}).`,
        target.legacy_id || target.profile_id
      );
      await client.query('COMMIT');
      const updated = await this.findUserById(target.legacy_id || target.profile_id);
      if (!updated) throw new AppError('Unable to reload provisioned staff profile.', 500);
      return updated;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async login(payload: { userId?: string; email?: string }): Promise<RepositoryUser> {
    const { rows } = await this.pool.query(
      `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
              p.avatar_url, p.active, p.created_at, s.active AS staff_active,
              s.custom_permissions, r.slug AS role_slug
       FROM public.profiles p
       LEFT JOIN public.staff s ON s.profile_id = p.id
       LEFT JOIN public.roles r ON r.id = s.role_id
       WHERE ($1 <> '' AND (p.legacy_id = $1 OR p.id::text = $1))
          OR ($2 <> '' AND LOWER(p.email) = LOWER($2))
       LIMIT 1`,
      [payload.userId || '', payload.email || '']
    );
    if (!rows[0]) throw new AppError('User account not found.', 404);
    const mapped = this.mapUserRow(rows[0]);
    if (!mapped.active) throw new AppError('This user account has been deactivated or removed.', 403);
    await this.insertAudit(this.pool, mapped, 'USER_LOGIN', 'AUTH', `Operator logged in: ${mapped.name} (${mapped.role})`, mapped.id);
    return mapped;
  }

  async recordAudit(
    user: RepositoryUser | null,
    action: string,
    category: string,
    details: string,
    recordId?: string
  ): Promise<void> {
    await this.insertAudit(this.pool, user, action, category, details, recordId);
  }

  async getUsers(): Promise<RepositoryUser[]> {
    const { rows } = await this.pool.query(
      `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
              p.avatar_url, p.active, p.created_at, s.active AS staff_active, s.department,
              s.custom_permissions, r.slug AS role_slug, r.active AS role_active
       FROM public.profiles p
       LEFT JOIN public.staff s ON s.profile_id = p.id
       LEFT JOIN public.roles r ON r.id = s.role_id
       ORDER BY p.created_at ASC`
    );
    return rows.map((r) => this.mapUserRow(r));
  }

  async createUser(actor: RepositoryUser, payload: any): Promise<RepositoryUser> {
    const { name, email, phone, authUserId, department, customPermissions } = payload;
    const role = String(payload.role || 'staff').trim() || 'staff';
    const cleanDepartment = String(department || 'Operations').trim() || 'Operations';
    if (!name || !email) throw new AppError('Name and email are required.', 400);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const dup = await client.query(`SELECT id FROM public.profiles WHERE LOWER(email) = LOWER($1)`, [email.trim()]);
      if (dup.rowCount && dup.rowCount > 0) {
        throw new AppError('A staff member with this email already exists.', 409);
      }
      const roleRes = await client.query(`SELECT id, slug FROM public.roles WHERE slug = $1 OR id::text = $1 LIMIT 1`, [role]);
      const roleRow = roleRes.rows[0] || (await client.query(`SELECT id, slug FROM public.roles WHERE slug = 'staff' LIMIT 1`)).rows[0];
      const legacyId = `usr_${Date.now()}`;
      const profRes = await client.query(
        `INSERT INTO public.profiles (auth_user_id, legacy_id, full_name, email, phone, active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id, created_at`,
        [authUserId || null, legacyId, name.trim(), email.trim().toLowerCase(), phone || '']
      );
      const profileId = profRes.rows[0].id;
      await client.query(
        `INSERT INTO public.staff (profile_id, role_id, legacy_user_id, department, custom_permissions, active, created_by)
         VALUES ($1, $2, $3, $4, COALESCE($5, '{}'::text[]), TRUE, $6)`,
        [
          profileId,
          roleRow.id,
          legacyId,
          cleanDepartment,
          Array.isArray(customPermissions) ? customPermissions : null,
          actor.profileUuid || null,
        ]
      );
      const created: RepositoryUser = {
        id: legacyId,
        profileUuid: profileId,
        authUserId: authUserId || undefined,
        hasAuthAccount: Boolean(authUserId),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: roleRow.slug,
        phone: phone || '',
        department: cleanDepartment,
        customPermissions: Array.isArray(customPermissions) ? customPermissions : [],
        active: true,
        createdAt: new Date(profRes.rows[0].created_at).toISOString(),
      };
      await this.insertAudit(client, actor, 'USER_CREATED', 'AUTH', `Created staff account for ${name} (${roleRow.slug}, ${cleanDepartment})`, created.id);
      await client.query('COMMIT');
      return created;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async registerStaffAccount(payload: { name: string; email: string; authUserId?: string }): Promise<RepositoryUser> {
    const cleanName = String(payload.name || '').trim();
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();
    if (!cleanName || !normalizedEmail) {
      throw new AppError('Full name and staff email are required.', 400);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const dup = await client.query(`SELECT id FROM public.profiles WHERE LOWER(email) = LOWER($1)`, [normalizedEmail]);
      if (dup.rowCount && dup.rowCount > 0) {
        throw new AppError('An account with this staff email already exists.', 409);
      }
      const staffRoleRes = await client.query(`SELECT id, slug FROM public.roles WHERE slug = 'staff' LIMIT 1`);
      if (!staffRoleRes.rows[0]) {
        throw new AppError('Default staff role is not configured in database.', 500);
      }
      const roleRow = staffRoleRes.rows[0];
      const legacyId = `usr_${Date.now()}`;
      const profRes = await client.query(
        `INSERT INTO public.profiles (auth_user_id, legacy_id, full_name, email, phone, active)
         VALUES ($1, $2, $3, $4, '', TRUE)
         RETURNING id, created_at`,
        [payload.authUserId || null, legacyId, cleanName, normalizedEmail]
      );
      const profileId = profRes.rows[0].id;
      await client.query(
        `INSERT INTO public.staff (profile_id, role_id, legacy_user_id, active, created_by)
         VALUES ($1, $2, $3, TRUE, $4)`,
        [profileId, roleRow.id, legacyId, profileId]
      );
      const created: RepositoryUser = {
        id: legacyId,
        profileUuid: profileId,
        authUserId: payload.authUserId || undefined,
        hasAuthAccount: Boolean(payload.authUserId),
        name: cleanName,
        email: normalizedEmail,
        role: 'staff',
        phone: '',
        active: true,
        createdAt: new Date(profRes.rows[0].created_at).toISOString(),
      };
      await this.insertAudit(
        client,
        created,
        'STAFF_REGISTERED',
        'AUTH',
        `Staff account registered for ${cleanName} (${normalizedEmail}) with default role 'staff'.`,
        created.id
      );
      await client.query('COMMIT');
      return created;
    } catch (err: any) {
      await client.query('ROLLBACK');
      if (err?.code === '23505') {
        throw new AppError('An account with this staff email already exists.', 409);
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async updateUser(actor: RepositoryUser, id: string, payload: any): Promise<RepositoryUser> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT p.id AS profile_id, p.legacy_id, p.full_name, p.email, p.phone, p.active,
                s.role_id, s.custom_permissions
         FROM public.profiles p
         LEFT JOIN public.staff s ON s.profile_id = p.id
         WHERE p.legacy_id = $1 OR p.id::text = $1 LIMIT 1
         FOR UPDATE OF p`,
        [id]
      );
      if (!found.rows[0]) throw new AppError('User not found.', 404);
      const row = found.rows[0];
      const nextName =
        payload.name !== undefined ? String(payload.name).trim() || row.full_name : row.full_name;
      const nextPhone = payload.phone !== undefined ? String(payload.phone).trim() : row.phone;
      const nextActive = payload.active !== undefined ? Boolean(payload.active) : row.active;

      let nextEmail = row.email;
      if (payload.email !== undefined) {
        nextEmail = assertValidEmail(payload.email);
        if (nextEmail !== normalizeEmail(row.email)) {
          const dupEmail = await client.query(
            `SELECT id FROM public.profiles WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1`,
            [nextEmail, row.profile_id]
          );
          if (dupEmail.rowCount && dupEmail.rowCount > 0) {
            throw new AppError('A staff member with this email already exists.', 409);
          }
        }
      }

      let nextRoleId = row.role_id;
      if (payload.role) {
        const rRes = await client.query(`SELECT id FROM public.roles WHERE slug = $1 OR id::text = $1 LIMIT 1`, [payload.role]);
        if (rRes.rows[0]) nextRoleId = rRes.rows[0].id;
      }

      await client.query(
        `UPDATE public.profiles SET full_name = $1, email = $2, phone = $3, active = $4 WHERE id = $5`,
        [nextName, nextEmail, nextPhone, nextActive, row.profile_id]
      );
      await client.query(
        `UPDATE public.staff SET role_id = $1, department = COALESCE($2, department), active = $3, custom_permissions = COALESCE($4, custom_permissions) WHERE profile_id = $5`,
        [nextRoleId, payload.department ? String(payload.department).trim() : null, nextActive, payload.customPermissions ?? null, row.profile_id]
      );

      const reloaded = await client.query(
        `SELECT p.id AS profile_id, p.legacy_id, p.auth_user_id, p.full_name, p.email, p.phone,
                p.avatar_url, p.active, p.created_at, s.active AS staff_active, s.department,
                s.custom_permissions, r.slug AS role_slug, r.active AS role_active
         FROM public.profiles p
         LEFT JOIN public.staff s ON s.profile_id = p.id
         LEFT JOIN public.roles r ON r.id = s.role_id
         WHERE p.id = $1 LIMIT 1`,
        [row.profile_id]
      );
      await this.insertAudit(
        client,
        actor,
        'USER_UPDATED',
        'AUTH',
        `Updated account details for ${nextName} (${nextEmail})`,
        id
      );
      await client.query('COMMIT');
      return reloaded.rows[0]
        ? this.mapUserRow(reloaded.rows[0])
        : {
            id: row.legacy_id || row.profile_id,
            name: nextName,
            email: nextEmail,
            role: payload.role || 'staff',
            phone: nextPhone,
            active: nextActive,
            createdAt: new Date().toISOString(),
          };
    } catch (err: any) {
      await client.query('ROLLBACK').catch(() => {});
      if (err?.code === '23505') {
        throw new AppError('A staff member with this email already exists.', 409);
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteUser(actor: RepositoryUser, id: string): Promise<{ message: string }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT p.id AS profile_id, p.legacy_id, p.full_name, p.email, p.active, r.slug AS role_slug
         FROM public.profiles p
         LEFT JOIN public.staff s ON s.profile_id = p.id
         LEFT JOIN public.roles r ON r.id = s.role_id
         WHERE p.legacy_id = $1 OR p.id::text = $1 LIMIT 1`,
        [id]
      );
      if (!found.rows[0]) throw new AppError('Staff account not found.', 404);
      const target = found.rows[0];
      const targetPublicId = target.legacy_id || target.profile_id;
      if (targetPublicId === actor.id || target.profile_id === actor.profileUuid) {
        throw new AppError('Administrators cannot delete their own active account.', 400);
      }
      if (target.role_slug === 'admin') {
        const adminsRes = await client.query(
          `SELECT p.id FROM public.profiles p
           JOIN public.staff s ON s.profile_id = p.id
           JOIN public.roles r ON r.id = s.role_id
           WHERE r.slug = 'admin' AND p.active = TRUE AND s.active = TRUE AND p.id <> $1`,
          [target.profile_id]
        );
        if (!adminsRes.rowCount || adminsRes.rowCount === 0) {
          throw new AppError('Cannot delete the only remaining active administrator account.', 400);
        }
      }

      await client.query(`DELETE FROM public.staff WHERE profile_id = $1`, [target.profile_id]);
      await client.query(`DELETE FROM public.profiles WHERE id = $1`, [target.profile_id]);
      await this.insertAudit(
        client,
        actor,
        'STAFF_DELETED',
        'AUTH',
        `Deleted staff member: ${target.full_name} (${target.role_slug}, ${target.email}). Account access revoked.`,
        targetPublicId
      );
      await client.query('COMMIT');
      return { message: `Staff member ${target.full_name} has been permanently removed and access revoked.` };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getAccessRequests(): Promise<StaffAccessRequestRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, full_name, email, phone, department, requested_role, notes,
              status, reviewed_by_name, reviewed_at, review_note, created_at, updated_at
       FROM public.staff_access_requests
       ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC`
    );
    return rows.map((r: any) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone || '',
      department: r.department || 'Operations',
      requestedRole: r.requested_role || 'staff',
      notes: r.notes || '',
      status: r.status,
      reviewedByName: r.reviewed_by_name || undefined,
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined,
      reviewNote: r.review_note || '',
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }

  async createAccessRequest(payload: {
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    requestedRole?: string;
    notes?: string;
  }): Promise<StaffAccessRequestRecord> {
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();
    const cleanName = String(payload.fullName || '').trim();
    const cleanPhone = String(payload.phone || '').trim();
    const cleanDept = String(payload.department || 'Operations').trim() || 'Operations';
    const cleanRole = String(payload.requestedRole || 'staff').trim() || 'staff';
    const cleanNotes = String(payload.notes || '').trim();

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const existingPending = await client.query(
        `SELECT id FROM public.staff_access_requests WHERE LOWER(email) = LOWER($1) AND status = 'pending' LIMIT 1`,
        [normalizedEmail]
      );
      if (existingPending.rowCount && existingPending.rowCount > 0) {
        throw new AppError(
          'An onboarding request for this email is already pending Administrator review.',
          409
        );
      }

      const res = await client.query(
        `INSERT INTO public.staff_access_requests (
          full_name, email, phone, department, requested_role, notes, status
        ) VALUES ($1, $2, $3, $4, $5, $6, 'pending')
        RETURNING id, full_name, email, phone, department, requested_role, notes, status, created_at, updated_at`,
        [cleanName, normalizedEmail, cleanPhone, cleanDept, cleanRole, cleanNotes]
      );
      const r = res.rows[0];
      await this.insertAudit(
        client,
        { id: 'usr_onboarding', name: cleanName, role: 'applicant' },
        'ACCESS_REQUEST_SUBMITTED',
        'AUTH',
        `Staff onboarding access request submitted for ${cleanName} (${normalizedEmail}, role: ${cleanRole}, dept: ${cleanDept}).`,
        r.id
      );
      await client.query('COMMIT');
      return {
        id: r.id,
        fullName: r.full_name,
        email: r.email,
        phone: r.phone || '',
        department: r.department || 'Operations',
        requestedRole: r.requested_role || 'staff',
        notes: r.notes || '',
        status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async resolveAccessRequest(
    actor: RepositoryUser,
    id: string,
    status: 'approved' | 'declined',
    reviewNote = ''
  ): Promise<StaffAccessRequestRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const actorProfileUuid = actor.profileUuid || (await this.resolveProfileUuid(client, actor.id));
      const res = await client.query(
        `UPDATE public.staff_access_requests
         SET status = $1,
             reviewed_by = $2,
             reviewed_by_name = $3,
             reviewed_at = NOW(),
             review_note = $4,
             updated_at = NOW()
         WHERE id::text = $5
         RETURNING id, full_name, email, phone, department, requested_role, notes,
                   status, reviewed_by_name, reviewed_at, review_note, created_at, updated_at`,
        [status, actorProfileUuid, actor.name, reviewNote.trim(), id]
      );
      if (!res.rows[0]) {
        throw new AppError('Staff access request not found.', 404);
      }
      const r = res.rows[0];
      await this.insertAudit(
        client,
        actor,
        status === 'approved' ? 'ACCESS_REQUEST_APPROVED' : 'ACCESS_REQUEST_DECLINED',
        'AUTH',
        `${status === 'approved' ? 'Approved' : 'Declined'} staff access request for ${r.full_name} (${r.email}).`,
        r.id
      );
      await client.query('COMMIT');
      return {
        id: r.id,
        fullName: r.full_name,
        email: r.email,
        phone: r.phone || '',
        department: r.department || 'Operations',
        requestedRole: r.requested_role || 'staff',
        notes: r.notes || '',
        status: r.status,
        reviewedByName: r.reviewed_by_name || undefined,
        reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined,
        reviewNote: r.review_note || '',
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async getRoles() {
    const { rows } = await this.pool.query(
      `SELECT r.id AS role_uuid, r.slug, r.name, r.description, r.category, r.is_system,
              r.active, r.color_badge, r.created_at, r.updated_at,
              COALESCE(
                ARRAY_AGG(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL),
                '{}'::text[]
              ) AS permissions,
              COUNT(DISTINCT s.id) FILTER (WHERE s.active = TRUE) AS assigned_count
       FROM public.roles r
       LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
       LEFT JOIN public.permissions p ON p.id = rp.permission_id
       LEFT JOIN public.staff s ON s.role_id = r.id
       GROUP BY r.id
       ORDER BY r.is_system DESC, r.created_at ASC`
    );

    const mappedRoles = rows.map((r) => {
      const fallback = DEFAULT_SYSTEM_ROLES.find((d) => d.id === r.slug);
      const perms = r.permissions && r.permissions.length > 0 ? r.permissions : fallback?.permissions || [];
      return {
        id: r.slug,
        name: r.name,
        description: r.description,
        category: r.category,
        isSystem: Boolean(r.is_system),
        active: Boolean(r.active),
        permissions: perms,
        colorBadge: r.color_badge,
        assignedCount: Number(r.assigned_count || 0),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    });

    return { roles: mappedRoles, permissions: PERMISSION_DEFINITIONS };
  }

  async createRole(actor: RepositoryUser, payload: any) {
    const { name, description, category, permissions, colorBadge } = payload;
    if (!name || !name.trim()) throw new AppError('Role name is required.', 400);
    const trimmedName = name.trim();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const dup = await client.query(`SELECT id FROM public.roles WHERE LOWER(name) = LOWER($1)`, [trimmedName]);
      if (dup.rowCount && dup.rowCount > 0) throw new AppError(`A role named "${trimmedName}" already exists.`, 400);
      const slug = `role_${Date.now()}`;
      const ins = await client.query(
        `INSERT INTO public.roles (slug, name, description, category, is_system, active, color_badge)
         VALUES ($1, $2, $3, $4, FALSE, TRUE, $5)
         RETURNING id, created_at, updated_at`,
        [slug, trimmedName, description?.trim() || 'Custom organizational role.', category?.trim() || 'Custom', colorBadge || 'bg-slate-800 text-slate-300 border-slate-700']
      );
      const roleUuid = ins.rows[0].id;
      const permCodes: string[] = Array.isArray(permissions) ? permissions : [];
      if (permCodes.length > 0) {
        await client.query(
          `INSERT INTO public.role_permissions (role_id, permission_id)
           SELECT $1, id FROM public.permissions WHERE code = ANY($2::text[])
           ON CONFLICT DO NOTHING`,
          [roleUuid, permCodes]
        );
      }
      await this.insertAudit(client, actor, 'ROLE_CREATED', 'AUTH', `Created custom role "${trimmedName}" with ${permCodes.length} permissions.`, slug);
      await client.query('COMMIT');
      return {
        id: slug,
        name: trimmedName,
        description: description?.trim() || 'Custom organizational role.',
        category: category?.trim() || 'Custom',
        isSystem: false,
        active: true,
        permissions: permCodes,
        colorBadge: colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
        assignedCount: 0,
        createdAt: new Date(ins.rows[0].created_at).toISOString(),
        updatedAt: new Date(ins.rows[0].updated_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateRole(actor: RepositoryUser, id: string, payload: any) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.roles WHERE slug = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Role not found.', 404);
      const target = found.rows[0];
      const nextName = target.slug === 'admin' ? target.name : (payload.name?.trim() || target.name);
      const nextDesc = payload.description !== undefined ? payload.description.trim() : target.description;
      const nextCat = payload.category !== undefined ? payload.category.trim() : target.category;
      const nextBadge = payload.colorBadge || target.color_badge;
      const nextActive = target.slug === 'admin' ? true : (payload.active !== undefined ? Boolean(payload.active) : target.active);

      await client.query(
        `UPDATE public.roles SET name = $1, description = $2, category = $3, color_badge = $4, active = $5 WHERE id = $6`,
        [nextName, nextDesc, nextCat, nextBadge, nextActive, target.id]
      );

      if (Array.isArray(payload.permissions)) {
        const permCodes = target.slug === 'admin' ? DEFAULT_SYSTEM_ROLES[0].permissions : payload.permissions;
        await client.query(`DELETE FROM public.role_permissions WHERE role_id = $1`, [target.id]);
        if (permCodes.length > 0) {
          await client.query(
            `INSERT INTO public.role_permissions (role_id, permission_id)
             SELECT $1, id FROM public.permissions WHERE code = ANY($2::text[])
             ON CONFLICT DO NOTHING`,
            [target.id, permCodes]
          );
        }
      }

      await this.insertAudit(client, actor, 'ROLE_UPDATED', 'AUTH', `Updated permissions & details for role "${nextName}".`, target.slug);
      await client.query('COMMIT');
      const { roles } = await this.getRoles();
      return roles.find((r) => r.id === target.slug);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteRole(actor: RepositoryUser, id: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.roles WHERE slug = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Role not found.', 404);
      const target = found.rows[0];
      if (target.is_system) {
        throw new AppError('System default roles cannot be deleted. You may deactivate custom roles instead.', 400);
      }
      const assignedRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM public.staff WHERE role_id = $1 AND active = TRUE`,
        [target.id]
      );
      const cnt = assignedRes.rows[0]?.cnt || 0;
      if (cnt > 0) {
        throw new AppError(
          `Cannot delete role "${target.name}" because it is currently assigned to ${cnt} active staff member(s). Please reassign staff first.`,
          400
        );
      }
      await client.query(`DELETE FROM public.roles WHERE id = $1`, [target.id]);
      await this.insertAudit(client, actor, 'ROLE_DELETED', 'AUTH', `Permanently deleted custom role "${target.name}".`, target.slug);
      await client.query('COMMIT');
      return { message: `Custom role "${target.name}" has been permanently removed.` };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async toggleRole(actor: RepositoryUser, id: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.roles WHERE slug = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Role not found.', 404);
      const target = found.rows[0];
      if (target.slug === 'admin') throw new AppError('The Administrator role cannot be deactivated.', 400);
      const nextActive = !target.active;
      await client.query(`UPDATE public.roles SET active = $1 WHERE id = $2`, [nextActive, target.id]);
      await this.insertAudit(
        client,
        actor,
        'ROLE_STATUS_TOGGLED',
        'AUTH',
        `${nextActive ? 'Activated' : 'Deactivated'} role "${target.name}".`,
        target.slug
      );
      await client.query('COMMIT');
      const { roles } = await this.getRoles();
      return roles.find((r) => r.id === target.slug);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async duplicateRole(actor: RepositoryUser, id: string, customName?: string) {
    const { roles } = await this.getRoles();
    const source = roles.find((r) => r.id === id);
    if (!source) throw new AppError('Source role not found.', 404);
    const name = customName?.trim() || `${source.name} (Copy)`;
    return this.createRole(actor, {
      name,
      description: `Template based on ${source.name}. ${source.description}`,
      category: source.category || 'Custom',
      permissions: source.permissions || [],
      colorBadge: source.colorBadge,
    });
  }

  async checkPermission(user: RepositoryUser | null, permissionId: string): Promise<boolean> {
    if (!user) return false;
    const { roles } = await this.getRoles();
    return userHasPermission(user, permissionId, roles);
  }

  async getSettings() {
    const { rows } = await this.pool.query(`SELECT * FROM public.company_settings WHERE id = 1 LIMIT 1`);
    if (!rows[0]) return { ...INITIAL_COMPANY_SETTINGS };
    const r = rows[0];
    return {
      companyName: r.company_name,
      tagline: r.tagline,
      motto: r.motto,
      corporateStatement: r.corporate_statement,
      brandStatement: r.brand_statement,
      location: r.location,
      address: r.address,
      website:
        r.website && String(r.website).includes('daroyalenterprise.com')
          ? INITIAL_COMPANY_SETTINGS.website
          : r.website,
      email: r.email,
      phoneNumbers: Array.isArray(r.phone_numbers) ? r.phone_numbers : INITIAL_COMPANY_SETTINGS.phoneNumbers,
      founder: r.founder,
      founderTitle: r.founder_title,
      logoUrl: r.logo_url || '',
      logoIsCustom: Boolean(r.logo_is_custom),
      supportedCurrencies: Array.isArray(r.supported_currencies)
        ? r.supported_currencies
        : INITIAL_COMPANY_SETTINGS.supportedCurrencies,
      exchangeRates: r.exchange_rates || INITIAL_COMPANY_SETTINGS.exchangeRates,
      receiptPrefix: r.receipt_prefix,
      receiptNumberSequence: Number(r.receipt_number_sequence || 1001),
      receiptTerms: r.receipt_terms,
      defaultCurrency: r.default_currency,
      taxRatePercent: Number(r.tax_rate_percent || 0),
      signatureTitle: r.signature_title,
      signatureImage: r.signature_image || '',
    };
  }

  async updateSettings(actor: RepositoryUser, incoming: any) {
    const current = await this.getSettings();
    const sanitized = { ...incoming };
    if (sanitized.website && String(sanitized.website).includes('daroyalenterprise.com')) {
      sanitized.website = INITIAL_COMPANY_SETTINGS.website;
    }
    const merged = {
      ...current,
      ...sanitized,
      companyName: sanitized.companyName || 'D.A ROYAL XPRESS',
      website: sanitized.website || INITIAL_COMPANY_SETTINGS.website,
    };

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE public.company_settings SET
          company_name = $1, tagline = $2, motto = $3, corporate_statement = $4,
          brand_statement = $5, location = $6, address = $7, website = $8, email = $9,
          phone_numbers = $10::jsonb, founder = $11, founder_title = $12,
          supported_currencies = $13::jsonb, exchange_rates = $14::jsonb,
          receipt_prefix = $15, receipt_number_sequence = $16, receipt_terms = $17,
          default_currency = $18, tax_rate_percent = $19, signature_title = $20,
          signature_image = $21, updated_by = $22
         WHERE id = 1`,
        [
          merged.companyName,
          merged.tagline,
          merged.motto,
          merged.corporateStatement,
          merged.brandStatement,
          merged.location,
          merged.address,
          merged.website,
          merged.email,
          JSON.stringify(merged.phoneNumbers),
          merged.founder,
          merged.founderTitle || 'Founder & Lead AI Trainer',
          JSON.stringify(merged.supportedCurrencies),
          JSON.stringify(merged.exchangeRates),
          merged.receiptPrefix,
          Number(merged.receiptNumberSequence || 1001),
          merged.receiptTerms,
          merged.defaultCurrency,
          Number(merged.taxRatePercent || 0),
          merged.signatureTitle,
          merged.signatureImage || '',
          actor.profileUuid || null,
        ]
      );

      if (incoming.exchangeRates && typeof incoming.exchangeRates === 'object') {
        for (const [code, rate] of Object.entries(incoming.exchangeRates)) {
          const numRate = Number(rate);
          if (numRate > 0) {
            await client.query(`UPDATE public.exchange_rates SET is_current = FALSE WHERE target_currency = $1 AND is_current = TRUE`, [code]);
            await client.query(
              `INSERT INTO public.exchange_rates (base_currency, target_currency, rate_to_base, is_current, recorded_by)
               VALUES ('GHS', $1, $2, TRUE, $3)`,
              [code, numRate, actor.profileUuid || null]
            );
          }
        }
      }

      await this.insertAudit(client, actor, 'SETTINGS_UPDATED', 'SETTINGS', 'Updated company profile and financial parameters.');
      await client.query('COMMIT');
      return this.getSettings();
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async saveLogo(actor: RepositoryUser, logoUrl: string, storagePath = '') {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE public.company_settings SET logo_url = $1, logo_storage_path = $2, logo_is_custom = $3, updated_by = $4 WHERE id = 1`,
        [logoUrl, storagePath, Boolean(logoUrl), actor.profileUuid || null]
      );
      await this.insertAudit(client, actor, 'LOGO_UPLOADED', 'SETTINGS', 'Uploaded new official D.A ROYAL XPRESS brand logo.');
      await client.query('COMMIT');
      return { logoUrl };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getCustomers(includeArchived = false) {
    const { rows } = await this.pool.query(
      `SELECT c.*,
              COALESCE((SELECT SUM(t.grand_total) FROM public.transactions t WHERE t.customer_id = c.id AND t.is_cleared = FALSE), 0) AS total_purchases,
              COALESCE((SELECT SUM(p.amount) FROM public.payments p WHERE p.customer_id = c.id), 0) AS total_paid,
              COALESCE((SELECT SUM(t.outstanding_balance) FROM public.transactions t WHERE t.customer_id = c.id AND t.is_cleared = FALSE), 0) AS outstanding_balance,
              COALESCE((SELECT COUNT(*) FROM public.transactions t WHERE t.customer_id = c.id AND t.is_cleared = FALSE), 0)::int AS transactions_count,
              COALESCE((SELECT COUNT(*) FROM public.payments p WHERE p.customer_id = c.id), 0)::int AS receipts_count
       FROM public.customers c
       WHERE ($1 = TRUE OR c.is_archived = FALSE)
       ORDER BY c.created_at DESC`,
      [includeArchived]
    );
    return rows.map((r) => ({
      id: r.legacy_id || r.id,
      name: r.name,
      phone: r.phone,
      email: r.email || '',
      address: r.address || '',
      category: r.category,
      notes: r.notes || '',
      isArchived: Boolean(r.is_archived),
      archivedAt: r.archived_at ? new Date(r.archived_at).toISOString() : undefined,
      archivedBy: r.archived_by || undefined,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
      totalPurchases: Number(r.total_purchases || 0),
      totalPaid: Number(r.total_paid || 0),
      outstandingBalance: Number(r.outstanding_balance || 0),
      transactionsCount: Number(r.transactions_count || 0),
      receiptsCount: Number(r.receipts_count || 0),
    }));
  }

  async createCustomer(actor: RepositoryUser, payload: any) {
    const { name, phone, email, address, category, notes } = payload;
    if (!name || !phone) throw new AppError('Customer name and phone number are required.', 400);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const dupRes = await client.query(
        `SELECT name FROM public.customers
         WHERE REPLACE(REPLACE(phone, ' ', ''), '-', '') = $1
            OR ($2 <> '' AND LOWER(email) = LOWER($2))
            OR LOWER(TRIM(name)) = LOWER($3)
         LIMIT 1`,
        [phone.replace(/[\s-]/g, ''), (email || '').trim(), name.trim()]
      );
      const legacyId = `cust_${Date.now()}`;
      const ins = await client.query(
        `INSERT INTO public.customers (legacy_id, name, phone, email, address, category, notes, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
         RETURNING *`,
        [legacyId, name.trim(), phone.trim(), (email || '').trim(), (address || 'Accra, Ghana').trim(), category || 'Corporate', notes || '', actor.profileUuid || null]
      );
      await this.insertAudit(client, actor, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${name.trim()}`, legacyId);
      await client.query('COMMIT');
      const r = ins.rows[0];
      return {
        customer: {
          id: r.legacy_id || r.id,
          name: r.name,
          phone: r.phone,
          email: r.email,
          address: r.address,
          category: r.category,
          notes: r.notes,
          createdAt: new Date(r.created_at).toISOString(),
          updatedAt: new Date(r.updated_at).toISOString(),
        },
        duplicateWarning: dupRes.rows[0] ? `Note: A customer with similar details already exists (${dupRes.rows[0].name}).` : null,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateCustomer(actor: RepositoryUser, id: string, payload: any) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.customers WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Customer not found.', 404);
      const curr = found.rows[0];
      const upd = await client.query(
        `UPDATE public.customers SET
          name = $1, phone = $2, email = $3, address = $4, category = $5, notes = $6, updated_by = $7
         WHERE id = $8 RETURNING *`,
        [
          payload.name ?? curr.name,
          payload.phone ?? curr.phone,
          payload.email ?? curr.email,
          payload.address ?? curr.address,
          payload.category ?? curr.category,
          payload.notes ?? curr.notes,
          actor.profileUuid || null,
          curr.id,
        ]
      );
      await this.insertAudit(client, actor, 'CUSTOMER_UPDATED', 'CUSTOMER', `Updated customer: ${upd.rows[0].name}`, id);
      await client.query('COMMIT');
      const r = upd.rows[0];
      return {
        id: r.legacy_id || r.id,
        name: r.name,
        phone: r.phone,
        email: r.email,
        address: r.address,
        category: r.category,
        notes: r.notes,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteCustomer(actor: RepositoryUser, id: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.customers WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Customer record not found.', 404);
      const target = found.rows[0];
      const publicId = target.legacy_id || target.id;

      const txnCntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.transactions WHERE customer_id = $1`, [target.id]);
      const payCntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.payments WHERE customer_id = $1`, [target.id]);
      const recCntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.receipts WHERE customer_id = $1`, [target.id]);

      const txnCnt = txnCntRes.rows[0].cnt;
      const payCnt = payCntRes.rows[0].cnt;
      const recCnt = recCntRes.rows[0].cnt;

      if (txnCnt > 0 || payCnt > 0 || recCnt > 0) {
        await client.query(
          `UPDATE public.customers SET is_archived = TRUE, archived_at = NOW(), archived_by = $1 WHERE id = $2`,
          [`${actor.name} (${actor.role})`, target.id]
        );
        await this.insertAudit(
          client,
          actor,
          'CUSTOMER_ARCHIVED',
          'CUSTOMER',
          `Customer "${target.name}" archived from active management. Preserved ${txnCnt} orders, ${payCnt} payments, and ${recCnt} statutory receipts intact.`,
          publicId
        );
        await client.query('COMMIT');
        return {
          isArchived: true,
          message: `Customer "${target.name}" safely removed from active directory. Financial records (${txnCnt} orders, ${recCnt} receipts) remain fully preserved.`,
        };
      }

      await client.query(`DELETE FROM public.customers WHERE id = $1`, [target.id]);
      await this.insertAudit(
        client,
        actor,
        'CUSTOMER_DELETED',
        'CUSTOMER',
        `Deleted customer "${target.name}" (No associated financial records).`,
        publicId
      );
      await client.query('COMMIT');
      return { isArchived: false, message: `Customer "${target.name}" deleted successfully.` };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getProducts() {
    const { rows } = await this.pool.query(`SELECT * FROM public.products_services ORDER BY created_at ASC`);
    return rows.map((r) => ({
      id: r.legacy_id || r.id,
      name: r.name,
      description: r.description || '',
      category: r.category,
      unitPrice: Number(r.unit_price),
      currency: r.currency,
      unit: r.unit,
      costPrice: r.cost_price !== null && r.cost_price !== undefined ? Number(r.cost_price) : undefined,
      active: Boolean(r.active),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async createProduct(actor: RepositoryUser, payload: any) {
    const { name, description, category, unitPrice, currency, unit, costPrice } = payload;
    if (!name || unitPrice === undefined) throw new AppError('Service name and price are required.', 400);
    const settings = await this.getSettings();
    const legacyId = `prd_${Date.now()}`;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const ins = await client.query(
        `INSERT INTO public.products_services (
          legacy_id, name, description, category, unit_price, currency, unit, cost_price, active, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)
         RETURNING *`,
        [
          legacyId,
          name.trim(),
          (description || '').trim(),
          category || 'Custom Services',
          Number(unitPrice),
          currency || settings.defaultCurrency || 'GHS',
          unit || 'Unit',
          costPrice !== undefined ? Number(costPrice) : null,
          actor.profileUuid || null,
        ]
      );
      await this.insertAudit(client, actor, 'PRODUCT_CREATED', 'PRODUCT', `Added service: ${name.trim()}`, legacyId);
      await client.query('COMMIT');
      const r = ins.rows[0];
      return {
        id: r.legacy_id || r.id,
        name: r.name,
        description: r.description,
        category: r.category,
        unitPrice: Number(r.unit_price),
        currency: r.currency,
        unit: r.unit,
        costPrice: r.cost_price !== null ? Number(r.cost_price) : undefined,
        active: Boolean(r.active),
        createdAt: new Date(r.created_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateProduct(actor: RepositoryUser, id: string, payload: any) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.products_services WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Product not found.', 404);
      const curr = found.rows[0];
      const upd = await client.query(
        `UPDATE public.products_services SET
          name = $1, description = $2, category = $3, unit_price = $4,
          currency = $5, unit = $6, cost_price = $7, active = $8, updated_by = $9
         WHERE id = $10 RETURNING *`,
        [
          payload.name ?? curr.name,
          payload.description ?? curr.description,
          payload.category ?? curr.category,
          payload.unitPrice !== undefined ? Number(payload.unitPrice) : Number(curr.unit_price),
          payload.currency ?? curr.currency,
          payload.unit ?? curr.unit,
          payload.costPrice !== undefined ? Number(payload.costPrice) : curr.cost_price,
          payload.active !== undefined ? Boolean(payload.active) : curr.active,
          actor.profileUuid || null,
          curr.id,
        ]
      );
      await this.insertAudit(client, actor, 'PRODUCT_UPDATED', 'PRODUCT', `Updated service item: ${upd.rows[0].name}`, id);
      await client.query('COMMIT');
      const r = upd.rows[0];
      return {
        id: r.legacy_id || r.id,
        name: r.name,
        description: r.description,
        category: r.category,
        unitPrice: Number(r.unit_price),
        currency: r.currency,
        unit: r.unit,
        costPrice: r.cost_price !== null ? Number(r.cost_price) : undefined,
        active: Boolean(r.active),
        createdAt: new Date(r.created_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  private async mapTransactions(rows: any[]) {
    if (rows.length === 0) return [];
    const txnUuids = rows.map((r) => r.id);
    const itemsRes = await this.pool.query(
      `SELECT oi.*, p.legacy_id AS prod_legacy_id
       FROM public.order_items oi
       LEFT JOIN public.products_services p ON p.id = oi.product_id
       WHERE oi.transaction_id = ANY($1::uuid[])
       ORDER BY oi.created_at ASC`,
      [txnUuids]
    );
    const itemsByTxn = new Map<string, any[]>();
    for (const item of itemsRes.rows) {
      const list = itemsByTxn.get(item.transaction_id) || [];
      list.push({
        id: item.legacy_id || item.id,
        productId: item.product_legacy_id || item.prod_legacy_id || item.product_id || '',
        name: item.name,
        description: item.description || '',
        category: item.category,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.line_total),
      });
      itemsByTxn.set(item.transaction_id, list);
    }

    return rows.map((t) => {
      const createdAtIso = safeIsoTimestamp(t.created_at);
      return {
        id: t.legacy_id || t.id,
        reference: t.reference,
        customerId: t.customer_legacy_id || t.customer_id || '',
        customerName: t.customer_name,
        customerPhone: t.customer_phone || '',
        customerEmail: t.customer_email || '',
        customerAddress: t.customer_address || '',
        transactionDate: normalizeDateOnly(t.transaction_date, createdAtIso.slice(0, 10)),
        currency: t.currency,
        items: itemsByTxn.get(t.id) || [],
        subtotal: Number(t.subtotal),
        discountAmount: Number(t.discount_amount),
        taxAmount: Number(t.tax_amount),
        grandTotal: Number(t.grand_total),
        amountPaid: Number(t.amount_paid),
        outstandingBalance: Number(t.outstanding_balance),
        paymentStatus: t.payment_status,
        orderStatus: t.order_status,
        notes: t.notes || '',
        staffId: t.staff_legacy_id || t.staff_id || '',
        staffName: t.staff_name || '',
        createdAt: createdAtIso,
        updatedAt: safeIsoTimestamp(t.updated_at, createdAtIso),
      };
    });
  }

  async getTransactions() {
    const { rows } = await this.pool.query(
      `SELECT * FROM public.transactions WHERE is_cleared = FALSE ORDER BY created_at DESC`
    );
    return this.mapTransactions(rows);
  }

  async createTransaction(actor: RepositoryUser, payload: any) {
    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      saveAsCustomer,
      transactionDate,
      currency,
      items,
      discountAmount,
      taxAmount,
      notes,
      orderStatus,
      idempotencyKey,
    } = payload;

    const itemsFingerprint = (items || [])
      .map((i: any) => `${i.name || ''}_${i.quantity || 1}_${i.unitPrice || 0}`)
      .join('|');
    const submissionKey = idempotencyKey || `${actor.id}_${(customerName || customerId || '').trim()}_${itemsFingerprint}`;
    const existingSubmission = recentSubmissions.get(submissionKey);
    if (existingSubmission && Date.now() - existingSubmission.timestamp < 3000) {
      return { transaction: existingSubmission.transaction, cachedDuplicate: true };
    }

    if (!items || !items.length) {
      throw new AppError('At least one service/product line item is required.', 400);
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      if (idempotencyKey) {
        const dupTxn = await client.query(`SELECT * FROM public.transactions WHERE idempotency_key = $1 LIMIT 1`, [idempotencyKey]);
        if (dupTxn.rows[0]) {
          await client.query('COMMIT');
          const mapped = (await this.mapTransactions([dupTxn.rows[0]]))[0];
          return { transaction: mapped, cachedDuplicate: true };
        }
      }

      let customerRow: any = null;
      if (customerId) {
        const cRes = await client.query(`SELECT * FROM public.customers WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [customerId]);
        customerRow = cRes.rows[0] || null;
      }

      let resolvedName = (customerName || customerRow?.name || '').trim();
      let resolvedPhone = (customerPhone || customerRow?.phone || '').trim();
      let resolvedEmail = (customerEmail || customerRow?.email || '').trim();
      let resolvedAddress = (customerAddress || customerRow?.address || 'Accra, Ghana').trim();
      let resolvedCustomerUuid: string | null = customerRow?.id || null;
      let resolvedCustomerLegacyId: string = customerRow?.legacy_id || customerId || '';

      if (!resolvedName) throw new AppError('Customer name is required.', 400);

      if (!customerRow) {
        const matchRes = await client.query(
          `SELECT * FROM public.customers
           WHERE LOWER(name) = LOWER($1)
              OR ($2 <> '' AND REPLACE(REPLACE(phone, ' ', ''), '-', '') = $2)
           LIMIT 1`,
          [resolvedName, resolvedPhone.replace(/[\s-]/g, '')]
        );
        if (matchRes.rows[0]) {
          customerRow = matchRes.rows[0];
          resolvedCustomerUuid = customerRow.id;
          resolvedCustomerLegacyId = customerRow.legacy_id || customerRow.id;
          if (!resolvedPhone) resolvedPhone = customerRow.phone;
          if (!resolvedEmail) resolvedEmail = customerRow.email;
          if (!resolvedAddress) resolvedAddress = customerRow.address;
        } else if (saveAsCustomer) {
          resolvedCustomerLegacyId = `cust_${Date.now()}`;
          const insCust = await client.query(
            `INSERT INTO public.customers (legacy_id, name, phone, email, address, category, notes, created_by)
             VALUES ($1, $2, $3, $4, $5, 'Individual', 'Auto-registered during transaction creation', $6)
             RETURNING id`,
            [resolvedCustomerLegacyId, resolvedName, resolvedPhone || '+233 24 000 0000', resolvedEmail, resolvedAddress, actor.profileUuid || null]
          );
          resolvedCustomerUuid = insCust.rows[0].id;
          await this.insertAudit(client, actor, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${resolvedName}`, resolvedCustomerLegacyId);
        } else if (!resolvedCustomerLegacyId) {
          resolvedCustomerLegacyId = `cust_guest_${Date.now()}`;
        }
      }

      const settingsRow = (await client.query(`SELECT default_currency, exchange_rates FROM public.company_settings WHERE id = 1`)).rows[0];
      const txnCurrency = currency || settingsRow?.default_currency || 'GHS';
      const exRates = settingsRow?.exchange_rates || { GHS: 1 };
      const rateSnap = Number(exRates[txnCurrency] || 1);
      const resolvedTxnDate = normalizeDateOnly(transactionDate) || new Date().toISOString().slice(0, 10);

      const formattedItems: any[] = [];
      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        const qty = Math.max(1, Number(item.quantity) || 1);
        const price = Number(item.unitPrice) || 0;
        let resolvedProductLegacyId = item.productId || '';
        let resolvedProductUuid: string | null = null;

        if (resolvedProductLegacyId) {
          const pRes = await client.query(`SELECT id FROM public.products_services WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [resolvedProductLegacyId]);
          resolvedProductUuid = pRes.rows[0]?.id || null;
        }

        if (item.saveToCatalogue && !resolvedProductLegacyId && (actor.role === 'admin' || actor.role === 'manager')) {
          const existingPrd = await client.query(
            `SELECT id, legacy_id FROM public.products_services WHERE LOWER(name) = LOWER($1) LIMIT 1`,
            [(item.name || '').trim()]
          );
          if (!existingPrd.rows[0]) {
            resolvedProductLegacyId = `prd_${Date.now()}_${idx}`;
            const insPrd = await client.query(
              `INSERT INTO public.products_services (
                legacy_id, name, description, category, unit_price, currency, unit, active, created_by
               ) VALUES ($1, $2, $3, $4, $5, $6, 'Unit', TRUE, $7) RETURNING id`,
              [
                resolvedProductLegacyId,
                (item.name || 'Custom Service').trim(),
                (item.description || '').trim(),
                item.category || 'Custom Services',
                price,
                txnCurrency,
                actor.profileUuid || null,
              ]
            );
            resolvedProductUuid = insPrd.rows[0].id;
            await this.insertAudit(
              client,
              actor,
              'PRODUCT_CREATED',
              'PRODUCT',
              `Saved custom item to catalogue from transaction: ${(item.name || 'Custom Service').trim()}`,
              resolvedProductLegacyId
            );
          } else {
            resolvedProductUuid = existingPrd.rows[0].id;
            resolvedProductLegacyId = existingPrd.rows[0].legacy_id || existingPrd.rows[0].id;
          }
        }

        formattedItems.push({
          id: `item_${Date.now()}_${idx}`,
          productUuid: resolvedProductUuid,
          productId: resolvedProductLegacyId,
          name: (item.name || 'Custom Service').trim(),
          description: (item.description || '').trim(),
          category: item.category || 'Custom Services',
          quantity: qty,
          unitPrice: price,
          lineTotal: qty * price,
        });
      }

      const subtotal = formattedItems.reduce((acc, item) => acc + item.lineTotal, 0);
      const discount = Math.max(0, Number(discountAmount) || 0);
      const tax = Math.max(0, Number(taxAmount) || 0);
      const grandTotal = Math.max(0, subtotal - discount + tax);

      const cntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.transactions`);
      const nextNum = Number(cntRes.rows[0].cnt || 0) + 1;
      const year = new Date().getFullYear();
      let reference = `DARX-TXN-${year}-${String(nextNum).padStart(4, '0')}`;
      const refDup = await client.query(`SELECT 1 FROM public.transactions WHERE reference = $1`, [reference]);
      if (refDup.rowCount && refDup.rowCount > 0) {
        reference = `DARX-TXN-${year}-${String(nextNum).padStart(4, '0')}-${Date.now().toString().slice(-4)}`;
      }

      const txnLegacyId = `txn_${Date.now()}`;
      const insTxn = await client.query(
        `INSERT INTO public.transactions (
          legacy_id, reference, idempotency_key, customer_id, customer_legacy_id, customer_name,
          customer_phone, customer_email, customer_address, transaction_date, currency, exchange_rate_snapshot,
          subtotal, discount_amount, tax_amount, grand_total, amount_paid, outstanding_balance,
          payment_status, order_status, notes, staff_id, staff_legacy_id, staff_name
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10::date, $11, $12,
          $13, $14, $15, $16, 0, $16,
          'Unpaid', $17, $18, $19, $20, $21
        ) RETURNING *`,
        [
          txnLegacyId,
          reference,
          idempotencyKey || null,
          resolvedCustomerUuid,
          resolvedCustomerLegacyId,
          resolvedName,
          resolvedPhone,
          resolvedEmail,
          resolvedAddress,
          resolvedTxnDate,
          txnCurrency,
          rateSnap,
          subtotal,
          discount,
          tax,
          grandTotal,
          orderStatus || 'New',
          notes || '',
          actor.profileUuid || null,
          actor.id,
          actor.name,
        ]
      );
      const createdTxnRow = insTxn.rows[0];

      const soRes = await client.query(
        `INSERT INTO public.service_orders (transaction_id, order_reference, customer_id, order_status, assigned_staff_id, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [createdTxnRow.id, reference, resolvedCustomerUuid, orderStatus || 'New', actor.profileUuid || null, notes || '']
      );
      const serviceOrderId = soRes.rows[0].id;

      for (const item of formattedItems) {
        await client.query(
          `INSERT INTO public.order_items (
            legacy_id, transaction_id, service_order_id, product_id, product_legacy_id,
            name, description, category, quantity, unit_price, line_total, currency
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            item.id,
            createdTxnRow.id,
            serviceOrderId,
            item.productUuid,
            item.productId,
            item.name,
            item.description,
            item.category,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
            txnCurrency,
          ]
        );
      }

      await this.insertAudit(
        client,
        actor,
        'TRANSACTION_CREATED',
        'TRANSACTION',
        `Created transaction ${reference} for ${resolvedName} (Total: ${txnCurrency} ${grandTotal.toFixed(2)}, Date: ${resolvedTxnDate})`,
        txnLegacyId
      );
      await client.query('COMMIT');

      const resultTxn = {
        id: txnLegacyId,
        reference,
        customerId: resolvedCustomerLegacyId,
        customerName: resolvedName,
        customerPhone: resolvedPhone,
        customerEmail: resolvedEmail,
        customerAddress: resolvedAddress,
        transactionDate: resolvedTxnDate,
        currency: txnCurrency,
        items: formattedItems.map(({ productUuid: _pu, ...rest }) => rest),
        subtotal,
        discountAmount: discount,
        taxAmount: tax,
        grandTotal,
        amountPaid: 0,
        outstandingBalance: grandTotal,
        paymentStatus: 'Unpaid',
        orderStatus: orderStatus || 'New',
        notes: notes || '',
        staffId: actor.id,
        staffName: actor.name,
        createdAt: new Date(createdTxnRow.created_at).toISOString(),
        updatedAt: new Date(createdTxnRow.updated_at).toISOString(),
      };
      recentSubmissions.set(submissionKey, { timestamp: Date.now(), transaction: resultTxn });
      return { transaction: resultTxn };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateTransaction(actor: RepositoryUser, id: string, payload: any) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.transactions WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Transaction not found.', 404);
      const curr = found.rows[0];
      const nextStatus = payload.orderStatus || curr.order_status;
      const nextNotes = payload.notes !== undefined ? payload.notes : curr.notes;
      const upd = await client.query(
        `UPDATE public.transactions SET order_status = $1, notes = $2 WHERE id = $3 RETURNING *`,
        [nextStatus, nextNotes, curr.id]
      );
      await client.query(
        `UPDATE public.service_orders SET order_status = $1, notes = $2 WHERE transaction_id = $3`,
        [nextStatus, nextNotes, curr.id]
      );
      await this.insertAudit(
        client,
        actor,
        'TRANSACTION_UPDATED',
        'TRANSACTION',
        `Updated transaction ${curr.reference} order status to ${nextStatus}`,
        curr.legacy_id || curr.id
      );
      await client.query('COMMIT');
      return (await this.mapTransactions([upd.rows[0]]))[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteTransaction(actor: RepositoryUser, id: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT * FROM public.transactions WHERE (legacy_id = $1 OR id::text = $1) AND is_cleared = FALSE LIMIT 1`,
        [id]
      );
      if (!found.rows[0]) throw new AppError('Transaction not found.', 404);
      const target = found.rows[0];
      const publicId = target.legacy_id || target.id;
      await client.query(`DELETE FROM public.transactions WHERE id = $1`, [target.id]);
      await this.insertAudit(
        client,
        actor,
        'ORDER_DELETED',
        'TRANSACTION',
        `Deleted service order ${target.reference} for customer ${target.customer_name} (Total: ${target.currency} ${Number(target.grand_total || 0).toFixed(2)}). Customer records, payments, and generated receipts remain intact.`,
        publicId
      );
      await client.query('COMMIT');
      return {
        message: `Service order ${target.reference} deleted successfully. Customer accounts and financial receipts remain preserved.`,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async clearAllTransactions(actor: RepositoryUser) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const cntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.transactions WHERE is_cleared = FALSE`);
      const count = cntRes.rows[0]?.cnt || 0;
      await client.query(`UPDATE public.transactions SET is_cleared = TRUE WHERE is_cleared = FALSE`);
      await this.insertAudit(
        client,
        actor,
        'ALL_ORDERS_CLEARED',
        'TRANSACTION',
        `Cleared ${count} active service orders. Customer ledgers, receipts, and payment records remain preserved.`
      );
      await client.query('COMMIT');
      return {
        count,
        message: `Cleared ${count} service order(s) successfully. Receipts and customer records are safely preserved.`,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getPayments() {
    const { rows } = await this.pool.query(
      `SELECT p.*, r.legacy_id AS rec_legacy_id
       FROM public.payments p
       LEFT JOIN public.receipts r ON r.id = p.receipt_id
       ORDER BY p.created_at DESC`
    );
    return rows.map((p) => ({
      id: p.legacy_id || p.id,
      transactionId: p.transaction_legacy_id || p.transaction_id || '',
      transactionReference: p.transaction_reference || '',
      customerId: p.customer_legacy_id || p.customer_id || '',
      customerName: p.customer_name || '',
      receiptId: p.rec_legacy_id || p.receipt_id || '',
      receiptNumber: p.receipt_number || '',
      amount: Number(p.amount),
      currency: p.currency,
      paymentMethod: p.payment_method,
      paymentType: p.payment_type,
      referenceNote: p.reference_note || '',
      staffId: p.staff_legacy_id || p.staff_id || '',
      staffName: p.staff_name || '',
      createdAt: safeIsoTimestamp(p.created_at),
    }));
  }

  private mapPaymentRow(p: any, receiptLegacyId = '') {
    return {
      id: p.legacy_id || p.id,
      transactionId: p.transaction_legacy_id || p.transaction_id || '',
      transactionReference: p.transaction_reference || '',
      customerId: p.customer_legacy_id || p.customer_id || '',
      customerName: p.customer_name || '',
      receiptId: receiptLegacyId || p.receipt_id || '',
      receiptNumber: p.receipt_number || '',
      amount: Number(p.amount),
      currency: p.currency,
      paymentMethod: p.payment_method,
      paymentType: p.payment_type,
      referenceNote: p.reference_note || '',
      staffId: p.staff_legacy_id || p.staff_id || '',
      staffName: p.staff_name || '',
      createdAt: safeIsoTimestamp(p.created_at),
    };
  }

  async recordPayment(actor: RepositoryUser, payload: any) {
    const {
      transactionId,
      amount,
      paymentMethod,
      paymentType,
      referenceNote,
      paymentDate,
      idempotencyKey,
      allowDuplicate,
    } = payload || {};
    const payAmount = Number(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400);
    }
    if (!transactionId) {
      throw new AppError('Transaction ID is required to record a payment.', 400);
    }

    const paymentCreatedIso = parseOptionalPaymentTimestamp(paymentDate);
    const method = paymentMethod || 'Cash';

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      if (idempotencyKey) {
        const dupByKey = await client.query(
          `SELECT p.*, r.legacy_id AS rec_legacy_id
           FROM public.payments p
           LEFT JOIN public.receipts r ON r.id = p.receipt_id
           WHERE p.idempotency_key = $1 LIMIT 1`,
          [String(idempotencyKey)]
        );
        if (dupByKey.rows[0]) {
          const existingPay = dupByKey.rows[0];
          const txnResExisting = await client.query(
            `SELECT * FROM public.transactions WHERE id = $1 LIMIT 1`,
            [existingPay.transaction_id]
          );
          await client.query('COMMIT');
          const mappedTxn = txnResExisting.rows[0]
            ? (await this.mapTransactions([txnResExisting.rows[0]]))[0]
            : null;
          return {
            payment: this.mapPaymentRow(existingPay, existingPay.rec_legacy_id || ''),
            receipt: null,
            transaction: mappedTxn,
            cachedDuplicate: true,
          };
        }
      }

      const txnRes = await client.query(
        `SELECT * FROM public.transactions WHERE (legacy_id = $1 OR id::text = $1) AND is_cleared = FALSE FOR UPDATE`,
        [transactionId]
      );
      if (!txnRes.rows[0]) throw new AppError('Transaction not found.', 404);
      const txnRow = txnRes.rows[0];
      const outstanding = Number(txnRow.outstanding_balance || 0);
      if (payAmount > outstanding + 0.001) {
        throw new AppError(
          `Payment amount (${txnRow.currency} ${payAmount.toFixed(2)}) exceeds remaining balance (${txnRow.currency} ${outstanding.toFixed(2)}).`,
          400
        );
      }

      if (!allowDuplicate) {
        const recentDupRes = await client.query(
          `SELECT id FROM public.payments
           WHERE transaction_id = $1
             AND ABS(amount - $2) < 0.005
             AND payment_method = $3
             AND created_at >= NOW() - INTERVAL '15 seconds'
           LIMIT 1`,
          [txnRow.id, payAmount, method]
        );
        if (recentDupRes.rowCount && recentDupRes.rowCount > 0) {
          throw new AppError(
            'A matching payment for this transaction was just recorded. Please check the payment ledger before submitting again.',
            409
          );
        }
      }

      const paymentLegacyId = `pay_${Date.now()}`;
      const previousPaid = Number(txnRow.amount_paid || 0);
      const newCumulativePaid = previousPaid + payAmount;
      const newRemainingBalance = Math.max(0, Number(txnRow.grand_total) - newCumulativePaid);
      let paymentStatus = 'Partially Paid';
      if (newRemainingBalance <= 0.001) paymentStatus = 'Paid';
      else if (newCumulativePaid <= 0) paymentStatus = 'Unpaid';

      const type =
        paymentType ||
        (newRemainingBalance <= 0.001 ? 'Full Payment' : previousPaid === 0 ? 'Deposit' : 'Instalment');

      const payIns = await client.query(
        `INSERT INTO public.payments (
          legacy_id, idempotency_key, transaction_id, transaction_legacy_id, transaction_reference,
          customer_id, customer_legacy_id, customer_name, receipt_id, receipt_number,
          amount, currency, exchange_rate_snapshot, payment_method, payment_type,
          reference_note, staff_id, staff_legacy_id, staff_name, created_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, NULL, '',
          $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18::timestamptz
        ) RETURNING *`,
        [
          paymentLegacyId,
          idempotencyKey ? String(idempotencyKey) : null,
          txnRow.id,
          txnRow.legacy_id || txnRow.id,
          txnRow.reference,
          txnRow.customer_id,
          txnRow.customer_legacy_id || '',
          txnRow.customer_name,
          payAmount,
          txnRow.currency,
          Number(txnRow.exchange_rate_snapshot || 1),
          method,
          type,
          referenceNote || '',
          actor.profileUuid || null,
          actor.id,
          actor.name,
          paymentCreatedIso,
        ]
      );

      const updTxnRes = await client.query(
        `UPDATE public.transactions SET amount_paid = $1, outstanding_balance = $2, payment_status = $3 WHERE id = $4 RETURNING *`,
        [newCumulativePaid, newRemainingBalance, paymentStatus, txnRow.id]
      );

      await this.insertAudit(
        client,
        actor,
        'PAYMENT_RECORDED',
        'PAYMENT',
        `Recorded ${type} of ${txnRow.currency} ${payAmount.toFixed(2)} on ${txnRow.reference}. Receipt awaiting explicit issuance. Outstanding: ${txnRow.currency} ${newRemainingBalance.toFixed(2)}`,
        paymentLegacyId
      );
      await client.query('COMMIT');

      const mappedTxn = (await this.mapTransactions([updTxnRes.rows[0]]))[0];
      return {
        payment: this.mapPaymentRow(payIns.rows[0]),
        receipt: null,
        transaction: mappedTxn,
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async generateReceiptForPayment(actor: RepositoryUser, payload: { paymentId: string; notes?: string }) {
    const { paymentId, notes } = payload || {};
    if (!paymentId) {
      throw new AppError('Payment ID is required to generate a receipt.', 400);
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const payRes = await client.query(
        `SELECT * FROM public.payments WHERE legacy_id = $1 OR id::text = $1 LIMIT 1 FOR UPDATE`,
        [paymentId]
      );
      if (!payRes.rows[0]) throw new AppError('Payment record not found.', 404);
      const payRow = payRes.rows[0];

      if (payRow.receipt_id) {
        throw new AppError('An official receipt has already been generated for this payment.', 409);
      }

      const existingRec = await client.query(
        `SELECT id, receipt_number FROM public.receipts
         WHERE payment_id = $1 OR ($2 <> '' AND payment_legacy_id = $2)
         LIMIT 1`,
        [payRow.id, payRow.legacy_id || '']
      );
      if (existingRec.rows[0]) {
        throw new AppError(
          `Official receipt ${existingRec.rows[0].receipt_number} is already issued for this payment.`,
          409
        );
      }

      let txnRow: any = null;
      if (payRow.transaction_id) {
        const txnRes = await client.query(`SELECT * FROM public.transactions WHERE id = $1 LIMIT 1 FOR UPDATE`, [
          payRow.transaction_id,
        ]);
        txnRow = txnRes.rows[0] || null;
      } else if (payRow.transaction_legacy_id) {
        const txnRes = await client.query(
          `SELECT * FROM public.transactions WHERE legacy_id = $1 LIMIT 1 FOR UPDATE`,
          [payRow.transaction_legacy_id]
        );
        txnRow = txnRes.rows[0] || null;
      }
      if (!txnRow) {
        throw new AppError('Linked service transaction not found for this payment.', 404);
      }

      const itemsRes = await client.query(
        `SELECT oi.*, p.legacy_id AS prod_legacy_id FROM public.order_items oi
         LEFT JOIN public.products_services p ON p.id = oi.product_id
         WHERE oi.transaction_id = $1 ORDER BY oi.created_at ASC`,
        [txnRow.id]
      );
      const txnItems = itemsRes.rows.map((item) => ({
        id: item.legacy_id || item.id,
        productId: item.product_legacy_id || item.prod_legacy_id || item.product_id || '',
        name: item.name,
        description: item.description || '',
        category: item.category,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.line_total),
      }));

      // Lock singleton settings row for collision-free sequential receipt numbering
      const settingsRes = await client.query(`SELECT * FROM public.company_settings WHERE id = 1 FOR UPDATE`);
      const settingsRow = settingsRes.rows[0];
      const currentSeq = Number(settingsRow?.receipt_number_sequence || 1001);
      const receiptPrefix = settingsRow?.receipt_prefix || 'DARX-REC';
      const year = new Date().getFullYear();
      const receiptNumber = `${receiptPrefix}-${year}-${String(currentSeq).padStart(6, '0')}`;
      await client.query(`UPDATE public.company_settings SET receipt_number_sequence = $1 WHERE id = 1`, [
        currentSeq + 1,
      ]);

      let customerAddress = txnRow.customer_address || 'Accra, Ghana';
      if (txnRow.customer_id) {
        const custRes = await client.query(`SELECT address FROM public.customers WHERE id = $1`, [txnRow.customer_id]);
        if (custRes.rows[0]?.address) customerAddress = customerAddress || custRes.rows[0].address;
      }

      const payAmount = Number(payRow.amount || 0);
      const allTxnPaysRes = await client.query(
        `SELECT id, amount, payment_type, created_at FROM public.payments
         WHERE transaction_id = $1 AND payment_type <> 'Refund'
         ORDER BY created_at ASC`,
        [txnRow.id]
      );
      let cumulativeAtPayment = 0;
      let foundInList = false;
      for (const p of allTxnPaysRes.rows) {
        cumulativeAtPayment += Number(p.amount || 0);
        if (p.id === payRow.id) {
          foundInList = true;
          break;
        }
      }
      if (!foundInList) {
        cumulativeAtPayment = Number(txnRow.amount_paid || payAmount);
      }
      const previousPaid = Math.max(0, cumulativeAtPayment - payAmount);
      const remainingBalance = Math.max(0, Number(txnRow.grand_total || 0) - cumulativeAtPayment);
      let receiptStatus = 'Partially Paid';
      if (remainingBalance <= 0.001) receiptStatus = 'Paid';
      else if (cumulativeAtPayment <= 0) receiptStatus = 'Unpaid';

      const safeTxnDateStr = normalizeDateOnly(
        txnRow.transaction_date,
        safeIsoTimestamp(txnRow.created_at).slice(0, 10)
      );
      const receiptIssueDate = safeIsoTimestamp(payRow.created_at);
      const paymentPublicId = payRow.legacy_id || payRow.id;
      const receiptLegacyId = `rec_${Date.now()}`;

      const receiptSnapshot = {
        company: {
          companyName: settingsRow.company_name,
          tagline: settingsRow.tagline,
          motto: settingsRow.motto,
          corporateStatement: settingsRow.corporate_statement,
          brandStatement: settingsRow.brand_statement,
          location: settingsRow.location,
          address: settingsRow.address,
          website: settingsRow.website,
          email: settingsRow.email,
          phoneNumbers: settingsRow.phone_numbers || [],
          founder: settingsRow.founder,
          logoUrl: settingsRow.logo_url || '',
          signatureTitle: settingsRow.signature_title,
          signatureImage: settingsRow.signature_image || '',
        },
        customer: {
          id: txnRow.customer_legacy_id || txnRow.customer_id || '',
          name: txnRow.customer_name,
          phone: txnRow.customer_phone || '',
          email: txnRow.customer_email || '',
          address: customerAddress,
        },
        transaction: {
          reference: txnRow.reference,
          transactionDate: safeTxnDateStr,
          items: txnItems,
          subtotal: Number(txnRow.subtotal),
          discountAmount: Number(txnRow.discount_amount),
          taxAmount: Number(txnRow.tax_amount),
          grandTotal: Number(txnRow.grand_total),
          currency: txnRow.currency,
          orderStatus: txnRow.order_status,
        },
        payment: {
          paymentId: paymentPublicId,
          amountPaidThisReceipt: payAmount,
          cumulativePaid: cumulativeAtPayment,
          previousPaid,
          remainingBalance,
          paymentMethod: payRow.payment_method,
          paymentType: payRow.payment_type,
          paymentStatus: receiptStatus,
        },
      };

      const receiptNotes =
        (notes && notes.trim()) ||
        payRow.reference_note ||
        (remainingBalance <= 0.001
          ? 'Full payment completed.'
          : `Balance of ${txnRow.currency} ${remainingBalance.toFixed(2)} remaining.`);

      const recIns = await client.query(
        `INSERT INTO public.receipts (
          legacy_id, receipt_number, transaction_id, transaction_legacy_id, payment_id, payment_legacy_id,
          customer_id, customer_legacy_id, amount, currency, payment_method, payment_type,
          balance_remaining, issue_date, staff_id, staff_legacy_id, staff_name, snapshot, notes, status
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14::timestamptz, $15, $16, $17, $18::jsonb, $19, $20
        ) RETURNING *`,
        [
          receiptLegacyId,
          receiptNumber,
          txnRow.id,
          txnRow.legacy_id || txnRow.id,
          payRow.id,
          paymentPublicId,
          txnRow.customer_id,
          txnRow.customer_legacy_id || '',
          payAmount,
          payRow.currency || txnRow.currency,
          payRow.payment_method,
          payRow.payment_type,
          remainingBalance,
          receiptIssueDate,
          actor.profileUuid || null,
          actor.id,
          actor.name,
          JSON.stringify(receiptSnapshot),
          receiptNotes,
          receiptStatus,
        ]
      );
      const receiptUuid = recIns.rows[0].id;

      for (const item of txnItems) {
        const prodUuid = item.productId
          ? (
              await client.query(
                `SELECT id FROM public.products_services WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`,
                [item.productId]
              )
            ).rows[0]?.id || null
          : null;
        await client.query(
          `INSERT INTO public.receipt_items (receipt_id, product_id, name, description, category, quantity, unit_price, line_total)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [receiptUuid, prodUuid, item.name, item.description, item.category, item.quantity, item.unitPrice, item.lineTotal]
        );
      }

      const payUpd = await client.query(
        `UPDATE public.payments SET receipt_id = $1, receipt_number = $2 WHERE id = $3 RETURNING *`,
        [receiptUuid, receiptNumber, payRow.id]
      );

      await this.insertAudit(
        client,
        actor,
        'RECEIPT_ISSUED',
        'RECEIPT',
        `Issued official receipt ${receiptNumber} for payment ${paymentPublicId} (${txnRow.customer_name})`,
        receiptLegacyId
      );
      await client.query('COMMIT');

      return {
        receipt: this.mapReceiptRow(recIns.rows[0]),
        payment: this.mapPaymentRow(payUpd.rows[0], receiptLegacyId),
      };
    } catch (err: any) {
      await client.query('ROLLBACK').catch(() => {});
      if (err?.code === '23505') {
        throw new AppError('An official receipt has already been generated for this payment.', 409);
      }
      throw err;
    } finally {
      client.release();
    }
  }

  private mapReceiptRow(r: any) {
    const createdIso = safeIsoTimestamp(r.created_at);
    const snapshot = r.snapshot && typeof r.snapshot === 'object' ? { ...r.snapshot } : r.snapshot;
    if (snapshot?.transaction) {
      snapshot.transaction = {
        ...snapshot.transaction,
        transactionDate: normalizeDateOnly(snapshot.transaction.transactionDate, createdIso.slice(0, 10)),
      };
    }
    return {
      id: r.legacy_id || r.id,
      receiptNumber: r.receipt_number,
      transactionId: r.transaction_legacy_id || r.transaction_id || '',
      paymentId: r.payment_legacy_id || r.payment_id || '',
      amount: Number(r.amount),
      currency: r.currency,
      balanceRemaining: Number(r.balance_remaining),
      issueDate: safeIsoTimestamp(r.issue_date, createdIso),
      staffId: r.staff_legacy_id || r.staff_id || '',
      staffName: r.staff_name || '',
      snapshot,
      notes: r.notes || '',
      status: r.status,
      voidReason: r.void_reason || undefined,
      voidedAt: r.voided_at ? safeIsoTimestamp(r.voided_at) : undefined,
      voidedBy: r.voided_by || undefined,
      clearedFromView: Boolean(r.cleared_from_view),
      isArchived: Boolean(r.is_archived),
      archivedAt: r.archived_at ? safeIsoTimestamp(r.archived_at) : undefined,
      archivedBy: r.archived_by || undefined,
      createdAt: createdIso,
    };
  }

  async getReceipts(includeArchived = false) {
    const { rows } = await this.pool.query(
      `SELECT * FROM public.receipts
       WHERE ($1 = TRUE OR cleared_from_view = FALSE)
       ORDER BY created_at DESC`,
      [includeArchived]
    );
    return rows.map((r) => this.mapReceiptRow(r));
  }

  async getReceipt(idOrNumber: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM public.receipts WHERE legacy_id = $1 OR receipt_number = $1 OR id::text = $1 LIMIT 1`,
      [idOrNumber]
    );
    return rows[0] ? this.mapReceiptRow(rows[0]) : null;
  }

  async deleteReceipt(actor: RepositoryUser, idOrNumber: string) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT * FROM public.receipts WHERE legacy_id = $1 OR receipt_number = $1 OR id::text = $1 LIMIT 1`,
        [idOrNumber]
      );
      if (!found.rows[0]) throw new AppError('Receipt record not found.', 404);
      const r = found.rows[0];
      await client.query(
        `UPDATE public.receipts SET cleared_from_view = TRUE, is_archived = TRUE, archived_at = NOW(), archived_by = $1 WHERE id = $2`,
        [`${actor.name} (${actor.role})`, r.id]
      );
      await this.insertAudit(
        client,
        actor,
        'RECEIPT_REMOVED_ARCHIVED',
        'RECEIPT',
        `Administrator removed receipt #${r.receipt_number} from active view (archived for statutory compliance). Customer: ${r.snapshot?.customer?.name || 'Customer'}. Original payment evidence preserved.`,
        r.legacy_id || r.id
      );
      await client.query('COMMIT');
      return { message: `Receipt #${r.receipt_number} safely cleared from active history and archived.` };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async clearAllReceipts(actor: RepositoryUser) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const cntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.receipts WHERE cleared_from_view = FALSE`);
      const clearedCount = cntRes.rows[0]?.cnt || 0;
      await client.query(
        `UPDATE public.receipts SET cleared_from_view = TRUE, is_archived = TRUE, archived_at = NOW(), archived_by = $1 WHERE cleared_from_view = FALSE`,
        [`${actor.name} (${actor.role})`]
      );
      await this.insertAudit(
        client,
        actor,
        'RECEIPT_HISTORY_BULK_CLEARED',
        'RECEIPT',
        `Administrator cleared ${clearedCount} active receipt(s) from history view. All underlying payments, transaction references, and audit records remain preserved.`
      );
      await client.query('COMMIT');
      return {
        clearedCount,
        message: `Successfully cleared and archived ${clearedCount} receipt records from active view. Financial audit trails and payments remain preserved.`,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async voidReceipt(actor: RepositoryUser, idOrNumber: string, voidReason: string) {
    if (!voidReason || !voidReason.trim()) {
      throw new AppError('A traceable reason for voiding this receipt is required.', 400);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT * FROM public.receipts WHERE legacy_id = $1 OR receipt_number = $1 OR id::text = $1 FOR UPDATE`,
        [idOrNumber]
      );
      if (!found.rows[0]) throw new AppError('Receipt not found.', 404);
      const r = found.rows[0];
      if (r.status === 'Voided') throw new AppError('Receipt is already voided.', 400);

      const updRec = await client.query(
        `UPDATE public.receipts SET status = 'Voided', void_reason = $1, voided_at = NOW(), voided_by = $2 WHERE id = $3 RETURNING *`,
        [voidReason, `${actor.name} (${actor.role})`, r.id]
      );

      const payRes = await client.query(`SELECT * FROM public.payments WHERE receipt_id = $1 OR legacy_id = $2 LIMIT 1`, [r.id, r.payment_legacy_id]);
      if (payRes.rows[0]) {
        const pay = payRes.rows[0];
        await client.query(`UPDATE public.payments SET payment_type = 'Refund' WHERE id = $1`, [pay.id]);
        await client.query(
          `INSERT INTO public.refunds (payment_id, receipt_id, transaction_id, amount, currency, reason, approved_by, approved_by_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [pay.id, r.id, pay.transaction_id, Number(pay.amount), pay.currency, voidReason, actor.profileUuid || null, actor.name]
        );
        if (pay.transaction_id) {
          const txnRes = await client.query(`SELECT * FROM public.transactions WHERE id = $1 FOR UPDATE`, [pay.transaction_id]);
          if (txnRes.rows[0]) {
            const txn = txnRes.rows[0];
            const nextPaid = Math.max(0, Number(txn.amount_paid) - Number(pay.amount));
            const nextOutstanding = Math.min(Number(txn.grand_total), Number(txn.outstanding_balance) + Number(pay.amount));
            const nextStatus = nextPaid === 0 ? 'Unpaid' : 'Partially Paid';
            await client.query(
              `UPDATE public.transactions SET amount_paid = $1, outstanding_balance = $2, payment_status = $3 WHERE id = $4`,
              [nextPaid, nextOutstanding, nextStatus, txn.id]
            );
          }
        }
      }

      await this.insertAudit(
        client,
        actor,
        'RECEIPT_VOIDED',
        'RECEIPT',
        `Voided receipt ${r.receipt_number}. Reason: "${voidReason}". Linked payment reversed in balances.`,
        r.legacy_id || r.id
      );
      await client.query('COMMIT');
      return this.mapReceiptRow(updRec.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getDeliveryLogs() {
    const { rows } = await this.pool.query(
      `SELECT n.*, r.legacy_id AS rec_legacy_id FROM public.notification_logs n
       LEFT JOIN public.receipts r ON r.id = n.receipt_id
       ORDER BY n.created_at DESC`
    );
    return rows.map((d) => ({
      id: d.legacy_id || d.id,
      receiptNumber: d.receipt_number,
      receiptId: d.rec_legacy_id || d.receipt_id || '',
      customerId: d.customer_legacy_id || d.customer_id || '',
      customerName: d.customer_name,
      recipientContact: d.recipient_contact,
      channel: d.channel,
      exportFormat: d.export_format,
      status: d.status,
      messageText: d.message_text || '',
      providerDetails: d.provider_details || '',
      staffId: d.staff_legacy_id || d.staff_id || '',
      staffName: d.staff_name || '',
      createdAt: new Date(d.created_at).toISOString(),
    }));
  }

  async sendDelivery(actor: RepositoryUser, payload: any) {
    const { receiptNumber, customerId, recipientContact, channel, exportFormat, messageText } = payload;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const recRes = await client.query(
        `SELECT * FROM public.receipts WHERE receipt_number = $1 OR legacy_id = $1 OR id::text = $1 LIMIT 1`,
        [receiptNumber]
      );
      if (!recRes.rows[0]) throw new AppError('Receipt not found.', 404);
      const receipt = recRes.rows[0];

      const dupRes = await client.query(
        `SELECT created_at FROM public.notification_logs
         WHERE receipt_number = $1 AND channel = $2 AND status IN ('Delivered', 'Sent')
         ORDER BY created_at DESC LIMIT 1`,
        [receipt.receipt_number, channel]
      );

      let deliveryStatus = 'Prepared';
      let providerDetails = '';
      if (channel === 'Email') {
        deliveryStatus = 'Sent';
        providerDetails = `Dispatched via D.A ROYAL XPRESS Mail Gateway to ${recipientContact} (Provider Message-ID: <${Date.now()}@daroyalxpress.com>)`;
      } else if (channel === 'WhatsApp') {
        deliveryStatus = 'Prepared';
        providerDetails = `WhatsApp Web / Native intent prepared for ${recipientContact}. Attachment requires user native dispatch confirmation.`;
      } else {
        deliveryStatus = 'Delivered';
        providerDetails = `Exported as ${exportFormat || 'PDF'} for direct client physical handover.`;
      }

      const custUuid = await this.resolveCustomerUuid(client, customerId || receipt.customer_legacy_id);
      const custName = receipt.snapshot?.customer?.name || 'Valued Customer';
      const legacyId = `del_${Date.now()}`;
      const ins = await client.query(
        `INSERT INTO public.notification_logs (
          legacy_id, receipt_id, receipt_number, customer_id, customer_legacy_id,
          customer_name, recipient_contact, channel, export_format, status,
          message_text, provider_details, staff_id, staff_legacy_id, staff_name
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
        [
          legacyId,
          receipt.id,
          receipt.receipt_number,
          custUuid,
          receipt.snapshot?.customer?.id || customerId || '',
          custName,
          recipientContact || receipt.snapshot?.customer?.phone || receipt.snapshot?.customer?.email || '',
          channel || 'Email',
          exportFormat || 'PDF',
          deliveryStatus,
          messageText || '',
          providerDetails,
          actor.profileUuid || null,
          actor.id,
          actor.name,
        ]
      );

      await this.insertAudit(
        client,
        actor,
        'RECEIPT_DELIVERED',
        'DELIVERY',
        `Receipt ${receipt.receipt_number} dispatched via ${channel} to ${ins.rows[0].recipient_contact} (Status: ${deliveryStatus})`,
        legacyId
      );
      await client.query('COMMIT');
      const d = ins.rows[0];
      return {
        log: {
          id: legacyId,
          receiptNumber: d.receipt_number,
          receiptId: receipt.legacy_id || receipt.id,
          customerId: d.customer_legacy_id,
          customerName: d.customer_name,
          recipientContact: d.recipient_contact,
          channel: d.channel,
          exportFormat: d.export_format,
          status: d.status,
          messageText: d.message_text,
          providerDetails: d.provider_details,
          staffId: actor.id,
          staffName: actor.name,
          createdAt: new Date(d.created_at).toISOString(),
        },
        duplicateWarning: dupRes.rows[0]
          ? `Warning: Receipt ${receipt.receipt_number} was previously sent via ${channel} on ${new Date(dupRes.rows[0].created_at).toLocaleDateString()}.`
          : null,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getReports(filters: {
    startDate?: string;
    endDate?: string;
    currency?: string;
    staffId?: string;
    category?: string;
  }) {
    const [settings, transactions, payments, recCntRes, custCntRes] = await Promise.all([
      this.getSettings(),
      this.getTransactions(),
      this.getPayments(),
      this.pool.query(`SELECT COUNT(*)::int AS cnt FROM public.receipts`),
      this.pool.query(`SELECT COUNT(*)::int AS cnt FROM public.customers WHERE is_archived = FALSE`),
    ]);
    return computeReportsPayload(
      settings,
      transactions,
      payments,
      recCntRes.rows[0]?.cnt || 0,
      custCntRes.rows[0]?.cnt || 0,
      filters
    );
  }

  async getAuditLogs() {
    const { rows } = await this.pool.query(`SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 500`);
    return rows.map((a) => ({
      id: a.legacy_id || a.id,
      userId: a.user_legacy_id || a.user_id || 'usr_sys',
      userName: a.user_name,
      userRole: a.user_role,
      action: a.action,
      category: a.category,
      details: a.details,
      recordId: a.record_id || undefined,
      annotation: a.annotation || undefined,
      retentionTag: a.retention_tag || undefined,
      annotatedBy: a.annotated_by || undefined,
      annotatedAt: a.annotated_at ? new Date(a.annotated_at).toISOString() : undefined,
      createdAt: new Date(a.created_at).toISOString(),
    }));
  }

  async annotateAuditLog(actor: RepositoryUser, id: string, payload: { note?: string; retentionTag?: string }) {
    const { note, retentionTag } = payload;
    if (!note && !retentionTag) throw new AppError('Annotation note or retention tag is required.', 400);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(`SELECT * FROM public.audit_logs WHERE legacy_id = $1 OR id::text = $1 LIMIT 1`, [id]);
      if (!found.rows[0]) throw new AppError('Audit log entry not found.', 404);
      const curr = found.rows[0];
      const upd = await client.query(
        `UPDATE public.audit_logs SET
          annotation = COALESCE($1, annotation),
          retention_tag = COALESCE($2, retention_tag),
          annotated_by = $3,
          annotated_at = NOW()
         WHERE id = $4 RETURNING *`,
        [note || null, retentionTag || null, actor.name, curr.id]
      );
      const publicId = curr.legacy_id || curr.id;
      await this.insertAudit(
        client,
        actor,
        'AUDIT_LOG_ANNOTATED',
        'AUDIT',
        `Administrator annotated audit record ${publicId} (${curr.action}): ${note || retentionTag}`,
        publicId
      );
      await client.query('COMMIT');
      const a = upd.rows[0];
      return {
        id: a.legacy_id || a.id,
        userId: a.user_legacy_id || a.user_id || 'usr_sys',
        userName: a.user_name,
        userRole: a.user_role,
        action: a.action,
        category: a.category,
        details: a.details,
        recordId: a.record_id || undefined,
        annotation: a.annotation || undefined,
        retentionTag: a.retention_tag || undefined,
        annotatedBy: a.annotated_by || undefined,
        annotatedAt: a.annotated_at ? new Date(a.annotated_at).toISOString() : undefined,
        createdAt: new Date(a.created_at).toISOString(),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async applyAuditRetention(actor: RepositoryUser, payload: { policyName?: string; description?: string }) {
    await this.insertAudit(
      this.pool,
      actor,
      'AUDIT_RETENTION_APPLIED',
      'AUDIT',
      `Retention policy enforced: ${payload.policyName || 'Standard 7-Year Enterprise Compliance'}. ${payload.description || 'Historical integrity validated and archived for compliance.'}`
    );
  }

  async recordAttachment(actor: RepositoryUser, meta: any) {
    const ins = await this.pool.query(
      `INSERT INTO public.attachments (
        bucket_id, storage_path, file_name, mime_type, size_bytes, entity_type, entity_id, is_public, uploaded_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (bucket_id, storage_path) DO UPDATE SET size_bytes = EXCLUDED.size_bytes
       RETURNING *`,
      [
        meta.bucketId,
        meta.storagePath,
        meta.fileName,
        meta.mimeType,
        meta.sizeBytes,
        meta.entityType,
        meta.entityId,
        Boolean(meta.isPublic),
        actor.profileUuid || null,
      ]
    );
    const r = ins.rows[0];
    return {
      id: r.id,
      bucketId: r.bucket_id,
      storagePath: r.storage_path,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      entityType: r.entity_type,
      entityId: r.entity_id,
      isPublic: Boolean(r.is_public),
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getAttachments(entityType?: string, entityId?: string) {
    const { rows } = await this.pool.query(
      `SELECT * FROM public.attachments
       WHERE ($1::text IS NULL OR entity_type = $1)
         AND ($2::text IS NULL OR entity_id = $2)
       ORDER BY created_at DESC`,
      [entityType || null, entityId || null]
    );
    return rows.map((r) => ({
      id: r.id,
      bucketId: r.bucket_id,
      storagePath: r.storage_path,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      entityType: r.entity_type,
      entityId: r.entity_id,
      isPublic: Boolean(r.is_public),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async getAttachmentById(id: string) {
    const { rows } = await this.pool.query(`SELECT * FROM public.attachments WHERE id::text = $1 LIMIT 1`, [id]);
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      bucketId: r.bucket_id,
      storagePath: r.storage_path,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      entityType: r.entity_type,
      entityId: r.entity_id,
      isPublic: Boolean(r.is_public),
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getAiGroundingData() {
    const [settings, transactions, customers, products, receipts] = await Promise.all([
      this.getSettings(),
      this.getTransactions(),
      this.getCustomers(false),
      this.getProducts(),
      this.getReceipts(false),
    ]);
    return { settings, transactions, customers, products, receipts };
  }

  async resetDemoData(_actor: RepositoryUser): Promise<string> {
    throw new AppError(
      'Demo reset is disabled when connected to production PostgreSQL so live financial data cannot be overwritten.',
      403
    );
  }
}

function computeReportsPayload(
  settings: typeof INITIAL_COMPANY_SETTINGS,
  transactions: any[],
  payments: any[],
  receiptsCount: number,
  customersCount: number,
  filters: {
    startDate?: string;
    endDate?: string;
    currency?: string;
    staffId?: string;
    category?: string;
  }
) {
  const { startDate, endDate, currency, staffId, category } = filters;
  let filteredTransactions = transactions;
  let filteredPayments = payments;

  if (startDate) {
    const start = new Date(startDate).getTime();
    filteredTransactions = filteredTransactions.filter((t) => new Date(t.createdAt).getTime() >= start);
    filteredPayments = filteredPayments.filter((p) => new Date(p.createdAt).getTime() >= start);
  }
  if (endDate) {
    const end = new Date(endDate).getTime() + 86400000;
    filteredTransactions = filteredTransactions.filter((t) => new Date(t.createdAt).getTime() <= end);
    filteredPayments = filteredPayments.filter((p) => new Date(p.createdAt).getTime() <= end);
  }
  if (currency) {
    filteredTransactions = filteredTransactions.filter((t) => t.currency === currency);
    filteredPayments = filteredPayments.filter((p) => p.currency === currency);
  }
  if (staffId) {
    filteredTransactions = filteredTransactions.filter((t) => t.staffId === staffId);
    filteredPayments = filteredPayments.filter((p) => p.staffId === staffId);
  }
  if (category) {
    filteredTransactions = filteredTransactions.filter((t) =>
      t.items?.some((i: any) => i.category === category)
    );
  }

  const currencyTotals: Record<string, any> = {};
  const allCurrencies = Array.from(
    new Set([
      ...(settings.supportedCurrencies || ['GHS', 'USD', 'GBP', 'EUR', 'NGN']),
      ...filteredTransactions.map((t) => t.currency),
      ...filteredPayments.map((p) => p.currency),
    ])
  );

  for (const cur of allCurrencies) {
    const txnsForCur = filteredTransactions.filter((t) => t.currency === cur);
    const paymentsForCur = filteredPayments.filter((p) => p.currency === cur);
    const totalSalesValue = txnsForCur.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0);
    const normalPayments = paymentsForCur.filter((p) => p.paymentType !== 'Refund');
    const refundPayments = paymentsForCur.filter((p) => p.paymentType === 'Refund');
    const actualCashReceived = normalPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const refunds = refundPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const netCashReceived = actualCashReceived - refunds;
    const outstandingReceivables = txnsForCur.reduce((sum, t) => sum + Number(t.outstandingBalance || 0), 0);

    currencyTotals[cur] = {
      currency: cur,
      totalSalesValue,
      actualCashReceived,
      outstandingReceivables,
      refunds,
      netCashReceived,
      transactionsCount: txnsForCur.length,
      receiptsCount: paymentsForCur.filter((p) => Boolean(p.receiptId)).length,
    };
  }

  const categoryBreakdown: Record<string, number> = {};
  for (const t of filteredTransactions) {
    for (const item of t.items || []) {
      const cat = item.category || 'Other';
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + Number(item.lineTotal || 0);
    }
  }

  const paymentMethodBreakdown: Record<string, number> = {};
  for (const p of filteredPayments) {
    const method = p.paymentMethod || 'Cash';
    paymentMethodBreakdown[method] = (paymentMethodBreakdown[method] || 0) + Number(p.amount || 0);
  }

  return {
    currencyTotals,
    categoryBreakdown,
    paymentMethodBreakdown,
    transactionsCount: filteredTransactions.length,
    paymentsCount: filteredPayments.length,
    receiptsCount,
    customersCount,
  };
}

let cachedRepo: DatabaseRepository | null = null;
let lastPgCheck = 0;
let lastLoggedPgError: string | null = null;
let bootstrapPromise: Promise<boolean> | null = null;
let migrationsSyncedOnBoot = false;

export async function getRepository(): Promise<DatabaseRepository> {
  if (isPostgresConfigured()) {
    const now = Date.now();
    if (cachedRepo?.getMode() === 'postgres') return cachedRepo;
    if (now - lastPgCheck > 5000 || !cachedRepo) {
      lastPgCheck = now;
      const schemaStatus = await verifyPostgresSchema();
      const pool = getPgPool();

      if (schemaStatus.connected && pool) {
        if (!schemaStatus.existingTables.includes('company_settings')) {
          if (!bootstrapPromise) {
            bootstrapPromise = runFullSupabaseBootstrap(pool)
              .then(() => true)
              .catch((err: any) => {
                const errMsg = err?.message || 'Bootstrap migration failed.';
                if (lastLoggedPgError !== errMsg) {
                  lastLoggedPgError = errMsg;
                  console.error('[DB] Automatic Supabase schema bootstrap failed:', errMsg);
                }
                return false;
              })
              .finally(() => {
                bootstrapPromise = null;
              });
          }
          await bootstrapPromise;
          const postStatus = await verifyPostgresSchema();
          if (postStatus.connected && postStatus.existingTables.includes('company_settings')) {
            migrationsSyncedOnBoot = true;
            await linkPrimaryAdminAccount(getPgPool() || pool).catch((err: any) => {
              console.warn('[Auth Sync] Primary admin link warning:', err?.message || err);
            });
            const pgRepo = new PostgresRepository(getPgPool() || pool);
            cachedRepo = pgRepo;
            lastLoggedPgError = null;
            console.log('[DB] Connected to Supabase PostgreSQL production database.');
            return pgRepo;
          }
        } else {
          if (!migrationsSyncedOnBoot || !schemaStatus.existingTables.includes('staff_access_requests')) {
            await runSqlMigrations(pool)
              .then(() => {
                migrationsSyncedOnBoot = true;
              })
              .catch((err: any) => {
                console.warn('[Migrations] Incremental SQL migration warning:', err?.message || err);
              });
          }
          await linkPrimaryAdminAccount(pool).catch((err: any) => {
            console.warn('[Auth Sync] Primary admin link warning:', err?.message || err);
          });
          const pgRepo = new PostgresRepository(pool);
          cachedRepo = pgRepo;
          lastLoggedPgError = null;
          console.log('[DB] Connected to Supabase PostgreSQL production database.');
          return pgRepo;
        }
      }

      cachedRepo = null;
      const reason = schemaStatus.error || 'PostgreSQL schema unavailable.';
      if (lastLoggedPgError !== reason) {
        lastLoggedPgError = reason;
        console.error('[DB] PostgreSQL connection failed (strict mode — no JSON fallback):', reason);
      }
      throw new AppError(
        'PostgreSQL database connection unavailable. Operational actions cannot fall back to local JSON storage.',
        503
      );
    }

    throw new AppError(
      'PostgreSQL database connection unavailable. Operational actions cannot fall back to local JSON storage.',
      503
    );
  }
  if (!cachedRepo) {
    cachedRepo = new JsonFileRepository();
  }
  return cachedRepo;
}
