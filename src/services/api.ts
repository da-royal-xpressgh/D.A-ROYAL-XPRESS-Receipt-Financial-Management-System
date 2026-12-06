import {
  User,
  StaffAccessRequest,
  CompanySettings,
  Customer,
  ProductItem,
  Transaction,
  Payment,
  Receipt,
  DeliveryLog,
  AuditLog,
} from '../types';
import { getSupabaseAccessToken, getRememberMePreference, setRememberMePreference } from '../lib/supabase';

let activeUser: User | null = null;

export const setActiveUserSession = (user: User | null, rememberMe?: boolean) => {
  activeUser = user;
  if (typeof window !== 'undefined') {
    const shouldRemember =
      typeof rememberMe === 'boolean' ? rememberMe : getRememberMePreference();
    if (typeof rememberMe === 'boolean') {
      setRememberMePreference(rememberMe);
    }
    if (user) {
      const serialized = JSON.stringify(user);
      if (shouldRemember) {
        localStorage.setItem('darx_active_user', serialized);
        sessionStorage.removeItem('darx_active_user');
      } else {
        sessionStorage.setItem('darx_active_user', serialized);
        localStorage.removeItem('darx_active_user');
      }
    } else {
      localStorage.removeItem('darx_active_user');
      sessionStorage.removeItem('darx_active_user');
    }
  }
};

export const clearUserSession = () => {
  activeUser = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('darx_active_user');
    sessionStorage.removeItem('darx_active_user');
    localStorage.removeItem('darx_readonly_snapshot');
  }
};

export const getActiveUserSession = (): User | null => {
  if (activeUser) return activeUser;
  if (typeof window !== 'undefined') {
    const saved =
      sessionStorage.getItem('darx_active_user') ||
      localStorage.getItem('darx_active_user');
    if (saved) {
      try {
        activeUser = JSON.parse(saved);
        return activeUser;
      } catch (e) {
        // ignore
      }
    }
  }
  return null;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (method !== 'GET') {
      throw new Error(
        'Network offline. Financial transactions, receipt generation, and server updates require an active server connection.'
      );
    }
    throw new Error('Network offline. Live server synchronization unavailable.');
  }

  const user = getActiveUserSession();
  const accessToken = await getSupabaseAccessToken().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  } else if (user?.id) {
    headers['x-user-id'] = user.id;
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (networkErr: any) {
    throw new Error(
      'Network connection unavailable. Financial transactions, receipt issuance, and database actions require an active server connection.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.code
    );
  }
  return data;
}

export const api = {
  // Public Config & Live DB Health
  getPublicConfig: async (): Promise<{
    supabaseUrl: string;
    supabaseAnonKey: string;
    authEnabled: boolean;
    dbMode: 'postgres' | 'json_fallback';
  }> => apiRequest('/api/config/public'),
  getDbStatus: async (): Promise<{
    dbMode: 'postgres' | 'json_fallback';
    supabaseConfigured: boolean;
    authEnforced: boolean;
    postgresConnected: boolean;
    tableCount: number;
    appliedMigrations: string[];
    storageConfigured: boolean;
    missingEnvVars: string[];
    error: string | null;
  }> => apiRequest('/api/system/db-status'),

  // Auth, Staff Onboarding & Users
  getMe: async (): Promise<{ user: User }> => apiRequest('/api/auth/me'),
  login: async (payload: { userId?: string; email?: string }): Promise<{ user: User }> =>
    apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: async (payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ success: boolean; user: User; message: string }> =>
    apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  submitAccessRequest: async (payload: {
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    requestedRole?: string;
    notes?: string;
  }): Promise<{ success: boolean; request: StaffAccessRequest; message: string }> =>
    apiRequest('/api/auth/access-request', { method: 'POST', body: JSON.stringify(payload) }),
  getAccessRequests: async (): Promise<{ requests: StaffAccessRequest[] }> =>
    apiRequest('/api/auth/access-requests'),
  resolveAccessRequest: async (
    id: string,
    action: 'approve' | 'decline',
    note?: string
  ): Promise<{ success: boolean; request: StaffAccessRequest; message: string }> =>
    apiRequest(`/api/auth/access-requests/${id}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  getUsers: async (): Promise<{ users: User[] }> => apiRequest('/api/users'),
  createUser: async (
    payload: Partial<User> & {
      password?: string;
      sendInvite?: boolean;
      inviteRedirectTo?: string;
      accessRequestId?: string;
    }
  ): Promise<{ user: User; message?: string }> =>
    apiRequest('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: async (id: string, payload: Partial<User>): Promise<{ user: User }> =>
    apiRequest(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  provisionStaffAuth: async (
    id: string,
    payload: { password?: string; sendInvite?: boolean; inviteRedirectTo?: string }
  ): Promise<{ success: boolean; user: User; message: string }> =>
    apiRequest(`/api/users/${id}/provision-auth`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteUser: async (id: string): Promise<{ success: boolean; message: string }> =>
    apiRequest(`/api/users/${id}`, { method: 'DELETE' }),

  // System Roles & Permissions
  getRoles: async (): Promise<{ roles: any[]; permissions: any[] }> => apiRequest('/api/roles'),
  createRole: async (payload: any): Promise<{ role: any; message: string }> =>
    apiRequest('/api/roles', { method: 'POST', body: JSON.stringify(payload) }),
  updateRole: async (id: string, payload: any): Promise<{ role: any; message: string }> =>
    apiRequest(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRole: async (id: string): Promise<{ success: boolean; message: string }> =>
    apiRequest(`/api/roles/${id}`, { method: 'DELETE' }),
  toggleRoleActive: async (id: string): Promise<{ success: boolean; role: any; message: string }> =>
    apiRequest(`/api/roles/${id}/toggle`, { method: 'POST' }),
  duplicateRole: async (id: string, newName?: string): Promise<{ role: any; message: string }> =>
    apiRequest(`/api/roles/${id}/duplicate`, { method: 'POST', body: JSON.stringify({ name: newName }) }),

  // Settings & Attachments
  getSettings: async (): Promise<{ settings: CompanySettings }> => apiRequest('/api/settings'),
  updateSettings: async (settings: Partial<CompanySettings>): Promise<{ settings: CompanySettings }> =>
    apiRequest('/api/settings', { method: 'PUT', body: JSON.stringify(settings) }),
  uploadLogo: async (logoDataUrl: string): Promise<{ logoUrl: string; message: string }> =>
    apiRequest('/api/settings/logo', { method: 'POST', body: JSON.stringify({ logoDataUrl }) }),
  getAttachments: async (entityType?: string, entityId?: string): Promise<{ attachments: any[] }> => {
    const params = new URLSearchParams();
    if (entityType) params.set('entityType', entityType);
    if (entityId) params.set('entityId', entityId);
    const qs = params.toString();
    return apiRequest(`/api/attachments${qs ? `?${qs}` : ''}`);
  },
  uploadAttachment: async (payload: {
    bucket: 'company-assets' | 'staff-avatars' | 'receipt-attachments' | 'financial-documents';
    fileName: string;
    contentType: string;
    base64Data: string;
    entityType: 'company_logo' | 'staff_avatar' | 'receipt' | 'transaction' | 'financial_document';
    entityId: string;
  }): Promise<{ attachment: any; url: string | null }> =>
    apiRequest('/api/attachments', { method: 'POST', body: JSON.stringify(payload) }),
  getAttachmentUrl: async (id: string): Promise<{ url: string }> =>
    apiRequest(`/api/attachments/${id}/url`),

  // Customers
  getCustomers: async (): Promise<{ customers: Customer[] }> => apiRequest('/api/customers'),
  createCustomer: async (payload: Partial<Customer>): Promise<{ customer: Customer; duplicateWarning?: string }> =>
    apiRequest('/api/customers', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: async (id: string, payload: Partial<Customer>): Promise<{ customer: Customer }> =>
    apiRequest(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCustomer: async (id: string): Promise<{ success: boolean; isArchived?: boolean; message: string }> =>
    apiRequest(`/api/customers/${id}`, { method: 'DELETE' }),

  // Products
  getProducts: async (): Promise<{ products: ProductItem[] }> => apiRequest('/api/products'),
  createProduct: async (payload: Partial<ProductItem>): Promise<{ product: ProductItem }> =>
    apiRequest('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: async (id: string, payload: Partial<ProductItem>): Promise<{ product: ProductItem }> =>
    apiRequest(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Transactions
  getTransactions: async (): Promise<{ transactions: Transaction[] }> => apiRequest('/api/transactions'),
  createTransaction: async (payload: any): Promise<{ transaction: Transaction }> =>
    apiRequest('/api/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaction: async (id: string, payload: any): Promise<{ transaction: Transaction }> =>
    apiRequest(`/api/transactions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTransaction: async (id: string): Promise<{ success: boolean; message: string }> =>
    apiRequest(`/api/transactions/${id}`, { method: 'DELETE' }),
  clearAllTransactions: async (): Promise<{ success: boolean; count: number; message: string }> =>
    apiRequest('/api/transactions/clear-all', { method: 'POST' }),

  // Payments & Receipts
  getPayments: async (): Promise<{ payments: Payment[] }> => apiRequest('/api/payments'),
  recordPayment: async (payload: {
    transactionId: string;
    amount: number;
    paymentMethod: string;
    paymentType?: string;
    referenceNote?: string;
    paymentDate?: string;
    idempotencyKey?: string;
    allowDuplicate?: boolean;
  }): Promise<{ payment: Payment; receipt: Receipt | null; transaction: Transaction; cachedDuplicate?: boolean }> =>
    apiRequest('/api/payments', { method: 'POST', body: JSON.stringify(payload) }),
  generateReceipt: async (payload: {
    paymentId: string;
    notes?: string;
  }): Promise<{ receipt: Receipt; payment: Payment }> =>
    apiRequest('/api/receipts/generate', { method: 'POST', body: JSON.stringify(payload) }),

  getReceipts: async (includeArchived?: boolean): Promise<{ receipts: Receipt[] }> =>
    apiRequest(`/api/receipts${includeArchived ? '?includeArchived=true' : ''}`),
  getReceipt: async (id: string): Promise<{ receipt: Receipt }> => apiRequest(`/api/receipts/${id}`),
  voidReceipt: async (id: string, voidReason: string): Promise<{ receipt: Receipt; message: string }> =>
    apiRequest(`/api/receipts/${id}/void`, { method: 'POST', body: JSON.stringify({ voidReason }) }),
  deleteReceipt: async (id: string): Promise<{ success: boolean; message: string }> =>
    apiRequest(`/api/receipts/${id}`, { method: 'DELETE' }),
  clearAllReceipts: async (confirmationText: string): Promise<{ success: boolean; clearedCount: number; message: string }> =>
    apiRequest('/api/receipts/clear-all', { method: 'POST', body: JSON.stringify({ confirmationText }) }),

  // Delivery
  getDeliveryLogs: async (): Promise<{ deliveryLogs: DeliveryLog[] }> => apiRequest('/api/delivery/logs'),
  sendDelivery: async (payload: {
    receiptNumber: string;
    customerId: string;
    recipientContact: string;
    channel: string;
    exportFormat: string;
    messageText: string;
  }): Promise<{ log: DeliveryLog; duplicateWarning?: string }> =>
    apiRequest('/api/delivery/send', { method: 'POST', body: JSON.stringify(payload) }),

  // Reports
  getReports: async (filters: {
    startDate?: string;
    endDate?: string;
    currency?: string;
    staffId?: string;
    category?: string;
  }): Promise<any> => {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.currency) params.append('currency', filters.currency);
    if (filters.staffId) params.append('staffId', filters.staffId);
    if (filters.category) params.append('category', filters.category);
    return apiRequest(`/api/reports?${params.toString()}`);
  },

  // Audit Logs
  getAuditLogs: async (): Promise<{ auditLogs: AuditLog[] }> => apiRequest('/api/audit-logs'),
  annotateAuditLog: async (
    id: string,
    payload: { note?: string; retentionTag?: string }
  ): Promise<{ success: boolean; log: AuditLog; message: string }> =>
    apiRequest(`/api/audit-logs/${id}/annotate`, { method: 'POST', body: JSON.stringify(payload) }),
  applyAuditRetention: async (
    payload: { policyName?: string; description?: string }
  ): Promise<{ success: boolean; message: string }> =>
    apiRequest('/api/audit-logs/retention-policy', { method: 'POST', body: JSON.stringify(payload) }),

  // AI Assistant
  sendAIChat: async (payload: {
    message: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
  }): Promise<{ success: boolean; reply: string; model?: string; timestamp?: string }> =>
    apiRequest('/api/ai/chat', { method: 'POST', body: JSON.stringify(payload) }),

  // System
  resetDemoData: async (): Promise<{ message: string }> =>
    apiRequest('/api/system/reset-demo', { method: 'POST' }),
};
