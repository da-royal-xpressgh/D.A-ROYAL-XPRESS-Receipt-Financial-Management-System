import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  User,
  CompanySettings,
  Customer,
  ProductItem,
  Transaction,
  Payment,
  Receipt,
  AuditLog,
  SystemRole,
} from './types';
import { api, setActiveUserSession, getActiveUserSession, clearUserSession } from './services/api';
import {
  initSupabaseClient,
  parseAuthUrlState,
  signOutSupabase,
} from './lib/supabase';
import { AuthPortal, type AuthRouteMode } from './components/AuthPortal';
import { AuthModal } from './components/AuthModal';
import { OFFICIAL_COMPANY_INFO } from './constants/company';
import { DEFAULT_SYSTEM_ROLES, userHasPermission } from './constants/rolesAndPermissions';
import { BrandLogo } from './components/BrandLogo';
import { Dashboard } from './components/Dashboard';
import { CustomersView } from './components/CustomersView';
import { ProductsView } from './components/ProductsView';
import { TransactionsView } from './components/TransactionsView';
import { ReceiptsView } from './components/ReceiptsView';
import { ReportsView } from './components/ReportsView';
import { StaffAndAuditView } from './components/StaffAndAuditView';
import { SettingsView } from './components/SettingsView';
import { ReceiptExportModal } from './components/ReceiptExportModal';
import { ClientDeliveryModal } from './components/ClientDeliveryModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { AIAssistantView } from './components/AIAssistantView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppInstallHubModal } from './components/AppInstallHubModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  LayoutDashboard,
  Receipt as ReceiptIcon,
  CreditCard,
  Users,
  Briefcase,
  BarChart3,
  ShieldCheck,
  Settings,
  Plus,
  Globe,
  Menu,
  X,
  ExternalLink,
  Loader2,
  RefreshCw,
  CheckCircle2,
  LogOut,
  Bot,
  Download,
  Sparkles,
  Lock,
  ArrowLeft,
} from 'lucide-react';

export type AppTabId =
  | 'dashboard'
  | 'receipts'
  | 'transactions'
  | 'customers'
  | 'products'
  | 'reports'
  | 'staff'
  | 'settings'
  | 'ai-assistant';

const AUTH_PATHS: Record<AuthRouteMode, string> = {
  login: '/login',
  'forgot-password': '/forgot-password',
  'reset-password': '/reset-password',
  'create-account': '/create-account',
};

const TAB_PATHS: Record<AppTabId, string> = {
  dashboard: '/dashboard',
  receipts: '/receipts',
  transactions: '/transactions',
  customers: '/customers',
  products: '/products',
  reports: '/reports',
  staff: '/staff',
  settings: '/settings',
  'ai-assistant': '/ai-assistant',
};

function parseRouteFromLocation(): {
  authMode: AuthRouteMode | null;
  tab: AppTabId | null;
} {
  if (typeof window === 'undefined') {
    return { authMode: 'login', tab: null };
  }
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  for (const [mode, routePath] of Object.entries(AUTH_PATHS)) {
    if (path === routePath) {
      return { authMode: mode as AuthRouteMode, tab: null };
    }
  }
  for (const [tabId, routePath] of Object.entries(TAB_PATHS)) {
    if (path === routePath) {
      return { authMode: null, tab: tabId as AppTabId };
    }
  }
  return { authMode: null, tab: null };
}

export function formatUserRole(role?: string): string {
  if (!role) return 'Staff';
  switch (role.toLowerCase()) {
    case 'admin':
      return 'Administrator';
    case 'manager':
      return 'Manager';
    case 'staff':
      return 'Staff';
    default:
      return role
        .split('_')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
  }
}

export function canUserAccessTab(
  tab: AppTabId,
  user: User | null,
  roles: SystemRole[]
): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'admin') return true;

  switch (tab) {
    case 'dashboard':
    case 'ai-assistant':
      return userHasPermission(user, 'dashboard:view', roles);
    case 'receipts':
      return userHasPermission(user, 'receipts:view', roles);
    case 'transactions':
      return userHasPermission(user, 'transactions:view', roles);
    case 'customers':
      return userHasPermission(user, 'customers:view', roles);
    case 'products':
      return (
        userHasPermission(user, 'transactions:view', roles) ||
        userHasPermission(user, 'transactions:create', roles) ||
        userHasPermission(user, 'orders:manage', roles) ||
        userHasPermission(user, 'settings:view', roles)
      );
    case 'reports':
      return (
        userHasPermission(user, 'reports:view', roles) ||
        userHasPermission(user, 'finance:view_reports', roles)
      );
    case 'staff':
      return (
        userHasPermission(user, 'staff:view', roles) ||
        userHasPermission(user, 'staff:create', roles) ||
        userHasPermission(user, 'audit:view_logs', roles) ||
        userHasPermission(user, 'roles:manage_permissions', roles)
      );
    case 'settings':
      return (
        userHasPermission(user, 'settings:view', roles) ||
        userHasPermission(user, 'settings:edit_company', roles) ||
        userHasPermission(user, 'settings:manage_currency', roles) ||
        userHasPermission(user, 'settings:receipt_config', roles) ||
        userHasPermission(user, 'settings:manage_integrations', roles) ||
        userHasPermission(user, 'settings:manage_roles', roles)
      );
    default:
      return false;
  }
}

export default function App() {
  const initialParsedRoute = parseRouteFromLocation();
  const initialAuthUrl = parseAuthUrlState();

  // Global State
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return getActiveUserSession();
  });
  const [isOperatorModalOpen, setIsOperatorModalOpen] = useState(false);

  // Auth portal route & password recovery state
  const [authRouteMode, setAuthRouteMode] = useState<AuthRouteMode>(() => {
    if (initialAuthUrl.isRecoveryFlow) return 'reset-password';
    return initialParsedRoute.authMode || 'login';
  });
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(
    () => initialAuthUrl.isRecoveryFlow
  );
  const [recoveryUrlError, setRecoveryUrlError] = useState<string | null>(() => {
    if (initialAuthUrl.error || initialAuthUrl.errorDescription) {
      return (
        initialAuthUrl.errorDescription ||
        'Your password reset link is invalid or has expired. Please request a new link.'
      );
    }
    return null;
  });
  const [authInitialEmail, setAuthInitialEmail] = useState('');
  const [authExternalError, setAuthExternalError] = useState<string | null>(null);
  const [authExternalSuccess, setAuthExternalSuccess] = useState<string | null>(null);

  const intendedTabRef = useRef<AppTabId | null>(initialParsedRoute.tab);

  const [settings, setSettings] = useState<CompanySettings>({
    companyName: OFFICIAL_COMPANY_INFO.companyName,
    tagline: OFFICIAL_COMPANY_INFO.tagline,
    motto: OFFICIAL_COMPANY_INFO.motto,
    corporateStatement: OFFICIAL_COMPANY_INFO.corporateStatement,
    brandStatement: OFFICIAL_COMPANY_INFO.brandStatement,
    location: OFFICIAL_COMPANY_INFO.location,
    address: OFFICIAL_COMPANY_INFO.address,
    website: OFFICIAL_COMPANY_INFO.website,
    email: OFFICIAL_COMPANY_INFO.email,
    phoneNumbers: OFFICIAL_COMPANY_INFO.phoneNumbers,
    founder: OFFICIAL_COMPANY_INFO.founder,
    logoUrl: '',
    logoIsCustom: false,
    supportedCurrencies: OFFICIAL_COMPANY_INFO.supportedCurrencies,
    exchangeRates: { GHS: 1, USD: 15.5, GBP: 19.8, EUR: 16.7, NGN: 0.01 },
    receiptPrefix: 'DARX-REC',
    receiptNumberSequence: 1004,
    receiptTerms: '',
    defaultCurrency: 'GHS',
    taxRatePercent: 0,
    signatureTitle: 'Founder & Lead AI Trainer',
  });

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<SystemRole[]>(DEFAULT_SYSTEM_ROLES);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Navigation state
  const [activeTab, setActiveTab] = useState<AppTabId>(
    () => initialParsedRoute.tab || 'dashboard'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals state
  const [exportModalReceipt, setExportModalReceipt] = useState<Receipt | null>(null);
  const [deliveryModalReceipt, setDeliveryModalReceipt] = useState<Receipt | null>(null);
  const [recordPaymentTxn, setRecordPaymentTxn] = useState<Transaction | null>(null);
  const [triggerCreateTxn, setTriggerCreateTxn] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshToast, setRefreshToast] = useState<string | null>(null);
  const [isPWAInstallOpen, setIsPWAInstallOpen] = useState(false);
  const [isAIAssistantFloatingOpen, setIsAIAssistantFloatingOpen] = useState(false);
  const [isAIAssistantExpanded, setIsAIAssistantExpanded] = useState(false);
  const [supabaseAuthEnabled, setSupabaseAuthEnabled] = useState(true);

  const { isInstallable, isStandalone, install } = usePWAInstall();

  const updateBrowserPath = useCallback((nextPath: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (currentPath === nextPath) return;
    try {
      if (replace) {
        window.history.replaceState(null, '', nextPath);
      } else {
        window.history.pushState(null, '', nextPath);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, []);

  const navigateToTab = useCallback(
    (tab: AppTabId, replace = false) => {
      setActiveTab(tab);
      updateBrowserPath(TAB_PATHS[tab], replace);
    },
    [updateBrowserPath]
  );

  const navigateToAuthMode = useCallback(
    (mode: AuthRouteMode, replace = false) => {
      setAuthRouteMode(mode);
      if (mode !== 'reset-password') {
        setIsRecoveryMode(false);
        setRecoveryUrlError(null);
      }
      updateBrowserPath(AUTH_PATHS[mode], replace);
    },
    [updateBrowserPath]
  );

  // Handle PWA manifest shortcuts (?shortcut=create-receipt|customers|reports) & browser back/forward navigation
  useEffect(() => {
    const syncFromBrowserLocation = () => {
      if (typeof window === 'undefined') return;
      const authUrl = parseAuthUrlState();
      if (authUrl.isRecoveryFlow) {
        setIsRecoveryMode(true);
        setAuthRouteMode('reset-password');
        if (authUrl.error || authUrl.errorDescription) {
          setRecoveryUrlError(
            authUrl.errorDescription ||
              'Your password reset link is invalid or has expired.'
          );
        }
        return;
      }

      const parsed = parseRouteFromLocation();
      if (parsed.authMode) {
        setAuthRouteMode(parsed.authMode);
      }
      if (parsed.tab) {
        intendedTabRef.current = parsed.tab;
        setActiveTab(parsed.tab);
      }

      const params = new URLSearchParams(window.location.search);
      const shortcut = (params.get('shortcut') || params.get('tab') || '').toLowerCase();
      if (!shortcut) return;

      let shortcutTab: AppTabId | null = null;
      if (shortcut === 'create-receipt' || shortcut === 'new-receipt') {
        shortcutTab = 'transactions';
        setTriggerCreateTxn(true);
      } else if (shortcut === 'customers') {
        shortcutTab = 'customers';
      } else if (shortcut === 'reports') {
        shortcutTab = 'reports';
      } else if (shortcut === 'receipts') {
        shortcutTab = 'receipts';
      } else if (shortcut === 'transactions') {
        shortcutTab = 'transactions';
      } else if (shortcut === 'dashboard') {
        shortcutTab = 'dashboard';
      }
      if (shortcutTab) {
        intendedTabRef.current = shortcutTab;
        setActiveTab(shortcutTab);
      }
    };

    syncFromBrowserLocation();
    window.addEventListener('popstate', syncFromBrowserLocation);
    return () => window.removeEventListener('popstate', syncFromBrowserLocation);
  }, []);

  // Fetch system state (strictly separating public auth vs authenticated data)
  const loadSystemData = useCallback(async () => {
    try {
      const pubCfg = await api.getPublicConfig().catch(() => null);
      const authEnabled = pubCfg ? Boolean(pubCfg.authEnabled) : true;
      if (pubCfg) {
        setSupabaseAuthEnabled(authEnabled);
      }

      // Fetch brand settings publicly so Login Portal shows custom logo & brand metadata
      const publicSettingsPromise = api.getSettings().catch(() => null);

      const urlAuth = parseAuthUrlState();
      if (urlAuth.isRecoveryFlow) {
        const settingsRes = await publicSettingsPromise;
        if (settingsRes?.settings) setSettings(settingsRes.settings);
        setIsRecoveryMode(true);
        setAuthRouteMode('reset-password');
        return;
      }

      const meRes = await api.getMe().catch(async (err: any) => {
        if (authEnabled) {
          clearUserSession();
          setCurrentUser(null);
          if (
            err?.status === 403 ||
            err?.code === 'PROFILE_NOT_FOUND' ||
            err?.code === 'ACCOUNT_INACTIVE'
          ) {
            setAuthExternalError(err.message);
            await signOutSupabase();
          } else {
            setAuthExternalError(null);
          }
        }
        return { user: authEnabled ? null : getActiveUserSession() };
      });

      if (!meRes.user) {
        const settingsRes = await publicSettingsPromise;
        if (settingsRes?.settings) setSettings(settingsRes.settings);
        setCurrentUser(null);
        // Ensure URL lands directly on /login unless already on another auth page
        const parsed = parseRouteFromLocation();
        if (!parsed.authMode) {
          updateBrowserPath('/login', true);
          setAuthRouteMode('login');
        }
        return;
      }

      setAuthExternalError(null);
      setAuthExternalSuccess(null);
      setCurrentUser(meRes.user);
      setActiveUserSession(meRes.user);

      // Move away from /login or / onto protected workspace route
      const parsed = parseRouteFromLocation();
      if (parsed.authMode || !parsed.tab) {
        const destination = intendedTabRef.current || 'dashboard';
        intendedTabRef.current = null;
        setActiveTab(destination);
        updateBrowserPath(TAB_PATHS[destination], true);
      }

      const handleForbidden = <T,>(fallback: T) => (err: any): T => {
        if (err?.status === 403) return fallback;
        throw err;
      };

      const [
        settingsRes,
        rolesRes,
        usersRes,
        customersRes,
        productsRes,
        txnsRes,
        paysRes,
        receiptsRes,
        auditRes,
      ] = await Promise.all([
        publicSettingsPromise.then((res) => res || api.getSettings()),
        api.getRoles().catch(handleForbidden({ roles: DEFAULT_SYSTEM_ROLES, permissions: [] })),
        api.getUsers().catch(handleForbidden({ users: [] })),
        api.getCustomers().catch(handleForbidden({ customers: [] })),
        api.getProducts().catch(handleForbidden({ products: [] })),
        api.getTransactions().catch(handleForbidden({ transactions: [] })),
        api.getPayments().catch(handleForbidden({ payments: [] })),
        api.getReceipts().catch(handleForbidden({ receipts: [] })),
        api.getAuditLogs().catch(handleForbidden({ auditLogs: [] })),
      ]);

      setSettings(settingsRes.settings);
      if (Array.isArray(rolesRes.roles) && rolesRes.roles.length > 0) {
        setRoles(rolesRes.roles);
      }
      setUsers(usersRes.users);
      setCustomers(customersRes.customers);
      setProducts(productsRes.products);
      setTransactions(txnsRes.transactions);
      setPayments(paysRes.payments);
      setReceipts(receiptsRes.receipts);
      setAuditLogs(auditRes.auditLogs);

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(
            'darx_readonly_snapshot',
            JSON.stringify({
              settings: settingsRes.settings,
              users: usersRes.users,
              customers: customersRes.customers,
              products: productsRes.products,
              transactions: txnsRes.transactions,
              payments: paysRes.payments,
              receipts: receiptsRes.receipts,
              syncedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore storage quota issues
        }
      }
    } catch (err: any) {
      console.error('Error loading enterprise state:', err);
      const isBrowserOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      if (isBrowserOffline && typeof window !== 'undefined' && getActiveUserSession()) {
        try {
          const cachedRaw = localStorage.getItem('darx_readonly_snapshot');
          if (cachedRaw) {
            const snap = JSON.parse(cachedRaw);
            if (snap.settings) setSettings(snap.settings);
            if (Array.isArray(snap.users)) setUsers(snap.users);
            if (Array.isArray(snap.customers)) setCustomers(snap.customers);
            if (Array.isArray(snap.products)) setProducts(snap.products);
            if (Array.isArray(snap.transactions)) setTransactions(snap.transactions);
            if (Array.isArray(snap.payments)) setPayments(snap.payments);
            if (Array.isArray(snap.receipts)) setReceipts(snap.receipts);
          }
        } catch {
          // Ignore malformed snapshot
        }
      } else {
        setRefreshToast(
          err?.message || 'Unable to synchronize with database server. Please verify connectivity.'
        );
        setTimeout(() => setRefreshToast(null), 5000);
      }
    } finally {
      setLoading(false);
    }
  }, [updateBrowserPath]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    try {
      setIsRefreshing(true);
      await loadSystemData();
      setRefreshToast('System database synchronized successfully.');
      setTimeout(() => setRefreshToast(null), 3000);
    } catch {
      setRefreshToast('Failed to refresh system database.');
      setTimeout(() => setRefreshToast(null), 3000);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    initSupabaseClient().then((client) => {
      if (client) {
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            setIsRecoveryMode(true);
            setRecoveryUrlError(null);
            setAuthRouteMode('reset-password');
            updateBrowserPath('/reset-password', true);
            return;
          }
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') {
            loadSystemData();
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();
      }
    });
    loadSystemData();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [loadSystemData, updateBrowserPath]);

  const handleSwitchUser = async (user: User, rememberMe = true) => {
    if (supabaseAuthEnabled) {
      await signOutSupabase();
      clearUserSession();
      setCurrentUser(null);
      setAuthInitialEmail(user.email);
      setAuthExternalSuccess(`Enter password to sign in as ${user.name}.`);
      navigateToAuthMode('login');
      return;
    }
    try {
      const res = await api.login({ userId: user.id });
      if (res.user) {
        setCurrentUser(res.user);
        setActiveUserSession(res.user, rememberMe);
        setIsOperatorModalOpen(false);
        await loadSystemData();
      }
    } catch (err: any) {
      console.error('Failed to log in as user:', err);
      setRefreshToast(err?.message || 'Active server connection required to switch operator.');
      setTimeout(() => setRefreshToast(null), 4000);
    }
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    setExportModalReceipt(null);
    setDeliveryModalReceipt(null);
    setRecordPaymentTxn(null);
    setIsAIAssistantFloatingOpen(false);
    setIsOperatorModalOpen(false);
    await signOutSupabase();
    clearUserSession();
    setCurrentUser(null);
    setUsers([]);
    setCustomers([]);
    setProducts([]);
    setTransactions([]);
    setPayments([]);
    setReceipts([]);
    setAuditLogs([]);
    setAuthInitialEmail('');
    setAuthExternalError(null);
    setAuthExternalSuccess('You have signed out securely.');
    intendedTabRef.current = null;
    navigateToAuthMode('login', true);
  };

  const allNavItems: Array<{
    id: AppTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'receipts', label: 'Receipts History', icon: ReceiptIcon, count: receipts.length },
    {
      id: 'transactions',
      label: 'Transactions & Orders',
      icon: CreditCard,
      count: transactions.length,
    },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'products', label: 'Services Catalogue', icon: Briefcase, count: products.length },
    { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
    { id: 'ai-assistant', label: 'AI Business Assistant', icon: Bot },
    { id: 'staff', label: 'Staff & Audit', icon: ShieldCheck },
    { id: 'settings', label: 'Company Settings', icon: Settings },
  ];

  const visibleNavItems = allNavItems.filter((item) =>
    canUserAccessTab(item.id, currentUser, roles)
  );

  const canCreateTransactions =
    currentUser?.role === 'admin' ||
    userHasPermission(currentUser, 'transactions:create', roles);

  const canCreateReceipts =
    currentUser?.role === 'admin' ||
    userHasPermission(currentUser, 'receipts:create', roles);

  const isCurrentTabAuthorized = canUserAccessTab(activeTab, currentUser, roles);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0c0f17] flex flex-col items-center justify-center text-slate-100 p-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#1c222d] to-[#0c0f17] border border-[#d4af37]/60 flex items-center justify-center shadow-2xl mb-4">
          <span className="font-brand font-black text-lg text-[#f5cf58]">D·A</span>
        </div>
        <h1 className="font-brand font-bold text-lg text-slate-200 tracking-wider">
          D.A ROYAL XPRESS
        </h1>
        <p className="text-xs text-slate-400 font-medium tracking-wide mt-1">
          Verifying workspace session...
        </p>
        <Loader2 className="w-5 h-5 text-[#d4af37] animate-spin mt-4" />
      </div>
    );
  }

  // Strict Authentication Gate: Unauthenticated users or recovery sessions land directly in AuthPortal
  if (!currentUser || !currentUser.active || isRecoveryMode) {
    return (
      <>
        <OfflineIndicator />
        <AuthPortal
          mode={isRecoveryMode ? 'reset-password' : authRouteMode}
          onNavigateMode={(nextMode) => navigateToAuthMode(nextMode)}
          settings={settings}
          users={users}
          supabaseAuthEnabled={supabaseAuthEnabled}
          initialEmail={authInitialEmail}
          externalError={authExternalError}
          externalSuccess={authExternalSuccess}
          recoveryUrlError={recoveryUrlError}
          onClearExternalMessages={() => {
            setAuthExternalError(null);
            setAuthExternalSuccess(null);
          }}
          formatUserRole={formatUserRole}
          onAuthSuccess={async (user, rememberMe) => {
            setIsRecoveryMode(false);
            setRecoveryUrlError(null);
            setAuthExternalError(null);
            setAuthExternalSuccess(null);
            setActiveUserSession(user, rememberMe);
            setCurrentUser(user);
            const targetTab = intendedTabRef.current || 'dashboard';
            intendedTabRef.current = null;
            navigateToTab(targetTab, true);
            await loadSystemData();
          }}
          onSwitchUserLocal={async (user, rememberMe) => {
            await handleSwitchUser(user, rememberMe);
            const targetTab = intendedTabRef.current || 'dashboard';
            intendedTabRef.current = null;
            navigateToTab(targetTab, true);
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0c0f17] text-slate-100 flex flex-col antialiased selection:bg-[#d4af37]/30 selection:text-amber-200">
      <OfflineIndicator />
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        {/* Sidebar Navigation (Desktop) */}
        <aside className="hidden lg:flex lg:flex-col w-72 bg-[#10141e] border-r border-[#1e2638] shrink-0 min-h-screen">
          {/* Brand Header */}
          <div className="p-5 border-b border-[#1c2436]">
            <BrandLogo logoUrl={settings.logoUrl} variant="sidebar" />
          </div>

          {/* Role-Filtered Navigation Items */}
          <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
            {visibleNavItems.map(({ id, label, icon: Icon, count }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => navigateToTab(id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#d4af37]/20 to-transparent border border-[#d4af37]/40 text-[#f5cf58] shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#161c28]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#f5cf58]' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{label}</span>
                  </div>
                  {count !== undefined && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-amber-200' : 'text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Install Application Hub Button */}
          <div className="px-3 py-2 border-t border-[#1c2436]/60">
            <button
              onClick={() => setIsPWAInstallOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                <span>Install Application</span>
              </div>
              <span className="text-[10px] text-amber-200/80 font-mono">Multi-OS</span>
            </button>
          </div>

          {/* Authenticated Operator Profile */}
          <div className="p-4 border-t border-[#1c2436] bg-[#0d1017]">
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Active Operator
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#f5cf58] truncate">
                {formatUserRole(currentUser.role)}
              </span>
            </div>

            <div className="font-semibold text-xs text-slate-100 truncate" title={currentUser.name}>
              {currentUser.name}
            </div>
            <div className="text-[11px] text-slate-400 font-mono truncate" title={currentUser.email}>
              {currentUser.email}
            </div>
            {currentUser.department && (
              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                {currentUser.department}
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
              {!supabaseAuthEnabled && (
                <button
                  onClick={() => setIsOperatorModalOpen(true)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161c28] hover:bg-[#202738] text-slate-300 hover:text-white text-[11px] font-medium border border-slate-700 transition cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3 text-[#d4af37]" />
                  <span>Switch</span>
                </button>
              )}
              <button
                onClick={handleLogout}
                className="flex-1 px-3 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 text-[11px] font-medium border border-red-800/50 transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Sign out of your session"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar */}
          <header className="h-16 bg-[#10141e]/90 backdrop-blur-md border-b border-[#1e2638] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <div className="lg:hidden">
                <BrandLogo logoUrl={settings.logoUrl} variant="compact" />
              </div>

              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-200 uppercase tracking-wide">
                  {allNavItems.find((n) => n.id === activeTab)?.label || 'Workspace'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <a
                href={settings.website || OFFICIAL_COMPANY_INFO.website}
                target="_blank"
                rel="noreferrer"
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161c28] hover:bg-[#1f2738] border border-slate-700 text-slate-300 hover:text-amber-300 text-xs transition whitespace-nowrap"
                title="Official Website"
              >
                <Globe className="w-3.5 h-3.5 text-[#d4af37]" />
                <span className="max-w-[180px] truncate">Official Website</span>
                <ExternalLink className="w-3 h-3 ml-0.5 text-slate-400" />
              </a>

              {/* Operator Identity Summary */}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141824] border border-slate-800 text-left">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#d4af37] to-[#8c701f] text-slate-900 font-black text-[10px] flex items-center justify-center shrink-0">
                  {currentUser.name.charAt(0)}
                </div>
                <div className="hidden sm:block min-w-0">
                  <div className="text-xs font-bold text-slate-200 leading-tight truncate max-w-[140px]">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-amber-300/80 leading-tight truncate max-w-[140px]">
                    {formatUserRole(currentUser.role)}
                  </div>
                </div>
              </div>

              {!isStandalone && isInstallable && (
                <button
                  onClick={install}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-bold shadow transition cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install Now</span>
                </button>
              )}

              <button
                onClick={() => navigateToTab('ai-assistant')}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border cursor-pointer whitespace-nowrap ${
                  activeTab === 'ai-assistant'
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Open D.A ROYAL XPRESS AI Business Assistant"
              >
                <Bot className="w-3.5 h-3.5 text-amber-400" />
                <span>AI Assistant</span>
              </button>

              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer ${
                  isRefreshing ? 'opacity-60 cursor-not-allowed' : ''
                }`}
                title="Sync & refresh system data"
                aria-label="Sync and refresh system data"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#d4af37]' : ''}`} />
              </button>

              {canCreateTransactions && (
                <button
                  onClick={() => {
                    navigateToTab('transactions');
                    setTriggerCreateTxn(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow-md transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title="Create New Transaction & Service Order"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">New Transaction</span>
                </button>
              )}

              <button
                onClick={handleLogout}
                className="lg:hidden p-2 text-red-300 hover:text-red-200 rounded-lg hover:bg-red-950/40 transition cursor-pointer"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Global Toast Notification */}
          {refreshToast && (
            <div className="fixed top-20 right-6 z-50 p-3 bg-[#121622] border border-[#d4af37] text-slate-100 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs">
              <CheckCircle2 className="w-4 h-4 text-[#d4af37] shrink-0" />
              <span className="font-medium">{refreshToast}</span>
            </div>
          )}

          {/* Mobile Slide-out Menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden bg-[#10141e] border-b border-[#1e2638] p-4 space-y-3 z-40">
              <div className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-800">
                {canCreateTransactions && (
                  <button
                    onClick={() => {
                      navigateToTab('transactions');
                      setTriggerCreateTxn(true);
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] text-[#12151b] font-bold text-xs rounded-lg shadow"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Transaction</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    handleRefresh();
                    setMobileMenuOpen(false);
                  }}
                  disabled={isRefreshing}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 text-slate-200 hover:text-white text-xs font-semibold rounded-lg border border-slate-700"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#d4af37]' : ''}`} />
                  <span>Refresh Data</span>
                </button>
                <button
                  onClick={() => {
                    setIsPWAInstallOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500/10 text-amber-300 hover:text-amber-200 text-xs font-semibold rounded-lg border border-amber-500/30"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Install App</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-red-950/40 text-red-300 text-xs font-semibold rounded-lg border border-red-800/50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <div className="space-y-1">
                {visibleNavItems.map(({ id, label, icon: Icon, count }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        navigateToTab(id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                        isActive
                          ? 'bg-[#d4af37] text-slate-900'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{label}</span>
                      </div>
                      {count !== undefined && (
                        <span className="text-[10px] font-mono tabular-nums">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Routed View with Explicit RBAC Guard */}
          <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-7xl mx-auto w-full">
            {!isCurrentTabAuthorized ? (
              <div className="max-w-lg mx-auto my-12 bg-[#141824] border border-red-500/40 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
                <div className="w-12 h-12 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="font-heading text-xl font-bold text-white">
                    Unauthorized Access
                  </h1>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Your assigned role (<strong className="text-[#f5cf58]">{formatUserRole(currentUser.role)}</strong>) does not include permission to view this section. Contact an Administrator if you require elevated access.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigateToTab('dashboard')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs shadow transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Return to Dashboard</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <Dashboard
                    transactions={transactions}
                    payments={payments}
                    receipts={receipts}
                    customers={customers}
                    products={products}
                    settings={settings}
                    currentUser={currentUser}
                    canCreateTransaction={canCreateTransactions}
                    onNewTransaction={() => {
                      navigateToTab('transactions');
                      setTriggerCreateTxn(true);
                    }}
                    onViewReceipt={(r) => setExportModalReceipt(r)}
                    onViewTransaction={() => navigateToTab('transactions')}
                    onViewCustomer={() => navigateToTab('customers')}
                    onOpenStaffManagement={
                      canUserAccessTab('staff', currentUser, roles)
                        ? () => navigateToTab('staff')
                        : undefined
                    }
                  />
                )}

                {activeTab === 'receipts' && (
                  <ReceiptsView
                    receipts={receipts}
                    payments={payments}
                    settings={settings}
                    onRefresh={loadSystemData}
                    onViewReceipt={(r) => setExportModalReceipt(r)}
                    onDeliverReceipt={(r) => setDeliveryModalReceipt(r)}
                    userRole={currentUser.role}
                    canCreateReceipt={canCreateReceipts}
                  />
                )}

                {activeTab === 'transactions' && (
                  <TransactionsView
                    transactions={transactions}
                    customers={customers}
                    products={products}
                    payments={payments}
                    receipts={receipts}
                    settings={settings}
                    onRefresh={loadSystemData}
                    onRecordPayment={(txn) => setRecordPaymentTxn(txn)}
                    onViewReceipt={(r) => setExportModalReceipt(r)}
                    initialOpenCreate={triggerCreateTxn}
                    onResetInitialCreate={() => setTriggerCreateTxn(false)}
                    currentUser={currentUser}
                    userRole={currentUser.role}
                    canIssueReceipt={canCreateReceipts}
                  />
                )}

                {activeTab === 'customers' && (
                  <CustomersView
                    customers={customers}
                    transactions={transactions}
                    receipts={receipts}
                    onRefresh={loadSystemData}
                    onViewReceipt={(r) => setExportModalReceipt(r)}
                    onViewTransaction={() => navigateToTab('transactions')}
                    userRole={currentUser.role}
                  />
                )}

                {activeTab === 'products' && (
                  <ProductsView
                    products={products}
                    settings={settings}
                    onRefresh={loadSystemData}
                    userRole={currentUser.role}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsView
                    transactions={transactions}
                    payments={payments}
                    receipts={receipts}
                    customers={customers}
                    products={products}
                    settings={settings}
                  />
                )}

                {activeTab === 'staff' && (
                  <StaffAndAuditView
                    users={users}
                    auditLogs={auditLogs}
                    currentUser={currentUser}
                    onRefresh={loadSystemData}
                    onSwitchUser={handleSwitchUser}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    settings={settings}
                    onRefresh={loadSystemData}
                    userRole={currentUser.role}
                  />
                )}

                {activeTab === 'ai-assistant' && (
                  <div className="max-w-5xl mx-auto w-full">
                    <AIAssistantView onBackToDashboard={() => navigateToTab('dashboard')} />
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* MODAL 1: Export Receipt Modal (PDF, JPEG, PNG, Print) */}
      {exportModalReceipt && (
        <ReceiptExportModal
          receipt={exportModalReceipt}
          onClose={() => setExportModalReceipt(null)}
          onDeliverToClient={(r) => {
            setExportModalReceipt(null);
            setDeliveryModalReceipt(r);
          }}
        />
      )}

      {/* MODAL 2: Client Delivery Modal (Email, WhatsApp, Manual Share) */}
      {deliveryModalReceipt && (
        <ClientDeliveryModal
          receipt={deliveryModalReceipt}
          customers={customers}
          onClose={() => setDeliveryModalReceipt(null)}
          onDelivered={() => {
            loadSystemData();
          }}
        />
      )}

      {/* MODAL 3: Record Payment Modal */}
      {recordPaymentTxn && (
        <RecordPaymentModal
          transaction={recordPaymentTxn}
          canIssueReceipt={canCreateReceipts}
          onClose={() => setRecordPaymentTxn(null)}
          onPaymentRecorded={() => {
            loadSystemData();
          }}
          onReceiptGenerated={(receipt) => {
            setRecordPaymentTxn(null);
            loadSystemData();
            setExportModalReceipt(receipt);
          }}
        />
      )}

      {/* MODAL 4: Local Fallback Operator Switch (Only when Supabase Auth is disabled) */}
      {!supabaseAuthEnabled && (
        <AuthModal
          isOpen={isOperatorModalOpen}
          onClose={() => setIsOperatorModalOpen(false)}
          currentUser={currentUser}
          users={users}
          formatUserRole={formatUserRole}
          onSwitchUserLocal={handleSwitchUser}
        />
      )}

      {/* Floating AI Business Assistant Launcher */}
      {activeTab !== 'ai-assistant' && isCurrentTabAuthorized && (
        <>
          {isAIAssistantFloatingOpen && (
            <div
              className={`fixed z-50 rounded-2xl shadow-2xl border border-amber-500/40 bg-slate-900 overflow-hidden transition-all duration-200 ${
                isAIAssistantExpanded
                  ? 'inset-3 sm:inset-6 max-w-none max-h-none'
                  : 'bottom-5 right-5 w-[360px] sm:w-[440px] h-[580px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-6rem)]'
              }`}
            >
              <AIAssistantView
                isModal
                isExpanded={isAIAssistantExpanded}
                onToggleExpand={() => setIsAIAssistantExpanded(!isAIAssistantExpanded)}
                onClose={() => {
                  setIsAIAssistantFloatingOpen(false);
                  setIsAIAssistantExpanded(false);
                }}
              />
            </div>
          )}

          {!isAIAssistantFloatingOpen && (
            <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 pointer-events-auto">
              <button
                onClick={() => setIsAIAssistantFloatingOpen(true)}
                className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-slate-900 border border-amber-500/50 hover:border-amber-400 text-amber-300 hover:text-amber-200 shadow-2xl shadow-amber-500/10 hover:shadow-amber-500/25 transition-all duration-200 cursor-pointer active:scale-95"
                title="D.A ROYAL XPRESS AI Business Assistant"
                aria-label="Open D.A ROYAL XPRESS AI Business Assistant"
              >
                <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold tracking-wide flex items-center gap-1 text-slate-100">
                    <span>AI ASSISTANT</span>
                    <Sparkles className="w-3 h-3 text-amber-400" />
                  </div>
                  <div className="text-[10px] text-amber-400/80 font-mono">
                    Company Knowledge & Analytics
                  </div>
                </div>
              </button>
            </div>
          )}
        </>
      )}

      {/* Multi-Platform Application Installation Hub Modal */}
      <AppInstallHubModal
        isOpen={isPWAInstallOpen}
        onClose={() => setIsPWAInstallOpen(false)}
      />
    </div>
  );
}
