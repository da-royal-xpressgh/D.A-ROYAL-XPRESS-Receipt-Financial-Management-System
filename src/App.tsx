import React, { useState, useEffect } from 'react';
import {
  User,
  CompanySettings,
  Customer,
  ProductItem,
  Transaction,
  Payment,
  Receipt,
  AuditLog,
  DeliveryLog,
} from './types';
import { api, setActiveUserSession, getActiveUserSession, clearUserSession } from './services/api';
import {
  initSupabaseClient,
  signInWithSupabasePassword,
  sendSupabasePasswordReset,
  signOutSupabase,
} from './lib/supabase';
import { OFFICIAL_COMPANY_INFO } from './constants/company';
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
  Bell,
  CheckCircle2,
  LogOut,
  UserCheck,
  User as UserIcon,
  Bot,
  Download,
  Sparkles,
} from 'lucide-react';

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
      return role.charAt(0).toUpperCase() + role.slice(1);
  }
}

export default function App() {
  // Global State
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return getActiveUserSession();
  });
  const [isOperatorModalOpen, setIsOperatorModalOpen] = useState(false);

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
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Navigation state
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'receipts' | 'transactions' | 'customers' | 'products' | 'reports' | 'staff' | 'settings' | 'ai-assistant'
  >('dashboard');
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
  const [supabaseAuthEnabled, setSupabaseAuthEnabled] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authFormError, setAuthFormError] = useState<string | null>(null);
  const [authFormSuccess, setAuthFormSuccess] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const { isInstallable, isStandalone, install } = usePWAInstall();

  // Handle PWA manifest application shortcuts (?shortcut=create-receipt|customers|reports)
  useEffect(() => {
    const applyShortcutFromUrl = () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const shortcut = (params.get('shortcut') || params.get('tab') || '').toLowerCase();
      if (!shortcut) return;

      if (shortcut === 'create-receipt' || shortcut === 'new-receipt') {
        setActiveTab('transactions');
        setTriggerCreateTxn(true);
      } else if (shortcut === 'customers') {
        setActiveTab('customers');
      } else if (shortcut === 'reports') {
        setActiveTab('reports');
      } else if (shortcut === 'receipts') {
        setActiveTab('receipts');
      } else if (shortcut === 'transactions') {
        setActiveTab('transactions');
      } else if (shortcut === 'dashboard') {
        setActiveTab('dashboard');
      }
    };

    applyShortcutFromUrl();
    window.addEventListener('popstate', applyShortcutFromUrl);
    return () => window.removeEventListener('popstate', applyShortcutFromUrl);
  }, []);

  // Fetch all system data
  const loadSystemData = async () => {
    try {
      const pubCfg = await api.getPublicConfig().catch(() => null);
      if (pubCfg) {
        setSupabaseAuthEnabled(Boolean(pubCfg.authEnabled));
      }

      const meRes = await api.getMe().catch((err) => {
        if (pubCfg?.authEnabled) {
          clearUserSession();
          setCurrentUser(null);
          setIsOperatorModalOpen(true);
        }
        return { user: pubCfg?.authEnabled ? null : currentUser };
      });

      if (meRes.user) {
        setCurrentUser(meRes.user);
        setActiveUserSession(meRes.user);
      } else if (pubCfg?.authEnabled) {
        const settingsRes = await api.getSettings().catch(() => null);
        if (settingsRes?.settings) setSettings(settingsRes.settings);
        return;
      }

      const [
        settingsRes,
        usersRes,
        customersRes,
        productsRes,
        txnsRes,
        paysRes,
        receiptsRes,
        auditRes,
      ] = await Promise.all([
        api.getSettings(),
        api.getUsers(),
        api.getCustomers(),
        api.getProducts(),
        api.getTransactions(),
        api.getPayments(),
        api.getReceipts(),
        api.getAuditLogs(),
      ]);

      setSettings(settingsRes.settings);
      setUsers(usersRes.users);
      setCustomers(customersRes.customers);
      setProducts(productsRes.products);
      setTransactions(txnsRes.transactions);
      setPayments(paysRes.payments);
      setReceipts(receiptsRes.receipts);
      setAuditLogs(auditRes.auditLogs);

      // Persist read-only UI snapshot for offline viewing (never used for writes)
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
        } catch (_) {}
      }
    } catch (err) {
      console.error('Error loading enterprise state:', err);
      // Restore read-only snapshot if app launched offline so shell stays navigable
      if (typeof window !== 'undefined') {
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
        } catch (_) {}
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    try {
      setIsRefreshing(true);
      await loadSystemData();
      setRefreshToast('System database synchronized successfully.');
      setTimeout(() => setRefreshToast(null), 3000);
    } catch (err) {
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
  }, []);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormError(null);
    setAuthFormSuccess(null);
    if (!loginEmail.trim() || !loginPassword) {
      setAuthFormError('Email and password are required.');
      return;
    }
    try {
      setIsAuthenticating(true);
      const { session, error } = await signInWithSupabasePassword(loginEmail.trim(), loginPassword);
      if (error || !session) {
        setAuthFormError(error || 'Sign-in failed. Verify your credentials.');
        return;
      }
      const loginRes = await api.login({});
      if (loginRes.user) {
        setCurrentUser(loginRes.user);
        setActiveUserSession(loginRes.user);
      }
      setLoginPassword('');
      setIsOperatorModalOpen(false);
      await loadSystemData();
    } catch (err: any) {
      setAuthFormError(err?.message || 'Unable to verify staff account.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSupabasePasswordReset = async () => {
    setAuthFormError(null);
    setAuthFormSuccess(null);
    if (!loginEmail.trim()) {
      setAuthFormError('Enter your staff email address first to receive a password reset link.');
      return;
    }
    try {
      setIsAuthenticating(true);
      const res = await sendSupabasePasswordReset(loginEmail.trim());
      if (!res.ok) {
        setAuthFormError(res.error || 'Could not send reset email.');
        return;
      }
      setAuthFormSuccess(`Password reset email sent to ${loginEmail.trim()}.`);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSwitchUser = async (user: User) => {
    if (supabaseAuthEnabled) {
      setLoginEmail(user.email);
      setIsOperatorModalOpen(true);
      setAuthFormError(null);
      setAuthFormSuccess(null);
      return;
    }
    try {
      const res = await api.login({ userId: user.id });
      if (res.user) {
        setCurrentUser(res.user);
        setActiveUserSession(res.user);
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
    await signOutSupabase();
    clearUserSession();
    setCurrentUser(null);
    setAuthFormError(null);
    setAuthFormSuccess(null);
    setIsOperatorModalOpen(true);
  };

  const handlePaymentSuccess = (receipt: Receipt, updatedTxn: Transaction) => {
    setRecordPaymentTxn(null);
    loadSystemData();
    // Open receipt modal immediately so user can preview/export/deliver!
    setExportModalReceipt(receipt);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'receipts', label: 'Receipts History', icon: ReceiptIcon, count: receipts.length },
    { id: 'transactions', label: 'Transactions & Orders', icon: CreditCard, count: transactions.length },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'products', label: 'Services Catalogue', icon: Briefcase, count: products.length },
    { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
    { id: 'ai-assistant', label: 'AI Business Assistant', icon: Bot },
    { id: 'staff', label: 'Staff & Audit', icon: ShieldCheck },
    { id: 'settings', label: 'Company Settings', icon: Settings },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0c10] flex flex-col items-center justify-center text-slate-100 p-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1c222d] to-[#0c0f17] border border-[#d4af37]/60 flex items-center justify-center shadow-2xl mb-4 animate-pulse">
          <span className="font-brand font-black text-xl text-[#f5cf58]">D·A</span>
        </div>
        <h1 className="font-brand font-bold text-lg text-slate-200 tracking-wider">
          D.A ROYAL XPRESS
        </h1>
        <p className="text-xs text-amber-300/80 font-medium tracking-widest uppercase mt-1">
          Initializing Enterprise Financial Engine...
        </p>
        <Loader2 className="w-5 h-5 text-[#d4af37] animate-spin mt-4" />
      </div>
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

        {/* Navigation Items */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map(({ id, label, icon: Icon, count }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id as any)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-gradient-to-r from-[#d4af37]/20 to-transparent border border-[#d4af37]/40 text-[#f5cf58] shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#161c28]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${isActive ? 'text-[#f5cf58]' : 'text-slate-400'}`}
                  />
                  <span>{label}</span>
                </div>
                {count !== undefined && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-[#d4af37]/30 text-amber-200' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Install Application Hub Button in Sidebar */}
        <div className="px-3 py-2 border-t border-[#1c2436]/60">
          <button
            onClick={() => setIsPWAInstallOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-2.5">
              <Download className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
              <span>Install Application</span>
            </div>
            <span className="text-[9px] bg-amber-500/30 text-amber-200 px-1.5 py-0.5 rounded font-mono font-bold">
              Multi-OS
            </span>
          </button>
        </div>

        {/* User Card & Active Role */}
        <div className="p-4 border-t border-[#1c2436] bg-[#0d1017]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Signed In Operator
            </span>
            {currentUser && (
              <span
                className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border tracking-wide ${
                  currentUser.role === 'admin'
                    ? 'bg-[#d4af37]/20 text-[#f5cf58] border-[#d4af37]/40'
                    : currentUser.role === 'manager'
                    ? 'bg-blue-950 text-blue-300 border-blue-800'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {formatUserRole(currentUser.role)}
              </span>
            )}
          </div>

          {currentUser ? (
            <>
              <div className="font-semibold text-xs text-slate-100 truncate" title={currentUser.name}>
                {currentUser.name}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate" title={currentUser.email}>
                {currentUser.email}
              </div>
            </>
          ) : (
            <div className="text-xs text-amber-400 font-medium italic">
              Session ended. Please sign in as an operator.
            </div>
          )}

          <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
            <button
              onClick={() => setIsOperatorModalOpen(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161c28] hover:bg-[#202738] text-slate-300 hover:text-white text-[11px] font-medium border border-slate-700 transition"
              title="Switch to another registered operator"
            >
              <RefreshCw className="w-3 h-3 text-[#d4af37]" />
              <span>Switch Operator</span>
            </button>
            {currentUser && (
              <button
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 text-[11px] font-medium border border-red-800/50 transition flex items-center gap-1"
                title="Log Out of this session"
              >
                <LogOut className="w-3 h-3" />
                <span>Log Out</span>
              </button>
            )}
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
              className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="lg:hidden">
              <BrandLogo logoUrl={settings.logoUrl} variant="compact" />
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200 uppercase tracking-wide">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Clickable Official Website Link (Section 1) */}
            <a
              href={settings.website || OFFICIAL_COMPANY_INFO.website}
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161c28] hover:bg-[#1f2738] border border-slate-700 text-slate-300 hover:text-amber-300 text-xs transition"
              title="Official Website"
            >
              <Globe className="w-3.5 h-3.5 text-[#d4af37]" />
              <span className="max-w-[210px] truncate">d-a-royal-xpress-technology...run.app</span>
              <ExternalLink className="w-3 h-3 ml-0.5 text-slate-400" />
            </a>

            {/* Signed In Operator Pill / Quick Switch */}
            <button
              onClick={() => setIsOperatorModalOpen(true)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141824] hover:bg-[#1c2233] border border-slate-700/80 text-left transition"
              title="Click to switch operator account"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#d4af37] to-[#8c701f] text-slate-900 font-black text-[10px] flex items-center justify-center shrink-0">
                {currentUser ? currentUser.name.charAt(0) : '?'}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-bold text-slate-200 leading-tight">
                  {currentUser ? currentUser.name : 'Sign In Required'}
                </div>
                <div className="text-[10px] text-amber-300/80 leading-tight">
                  {currentUser ? formatUserRole(currentUser.role) : 'Offline'}
                </div>
              </div>
            </button>

            {/* Install PWA / App Hub Button */}
            {!isStandalone && isInstallable && (
              <button
                onClick={install}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-bold shadow transition cursor-pointer"
                title="Install D.A ROYAL XPRESS directly as a standalone app"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install Now</span>
              </button>
            )}
            <button
              onClick={() => setIsPWAInstallOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-xs font-semibold transition cursor-pointer"
              title={isStandalone ? 'Desktop & Mobile Installer Downloads' : 'Install D.A ROYAL XPRESS App (PC & Mobile)'}
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>{isStandalone ? 'Installers' : 'Install App'}</span>
            </button>

            {/* AI Assistant Quick Nav Button */}
            <button
              onClick={() => setActiveTab('ai-assistant')}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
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
              className={`p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ${
                isRefreshing ? 'opacity-60 cursor-not-allowed' : ''
              }`}
              title="Sync & refresh system data"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#d4af37]' : ''}`} />
            </button>

            <button
              onClick={() => {
                setActiveTab('transactions');
                setTriggerCreateTxn(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow-md transition active:scale-95"
              title="Open Receipt Creation Workflow"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Issue Receipt</span>
            </button>
          </div>
        </header>

        {/* Global Toast Notification */}
        {refreshToast && (
          <div className="fixed top-20 right-6 z-50 p-3 bg-[#121622] border border-[#d4af37] text-slate-100 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 className="w-4 h-4 text-[#d4af37] shrink-0" />
            <span className="font-medium">{refreshToast}</span>
          </div>
        )}

        {/* Mobile Slide-out Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#10141e] border-b border-[#1e2638] p-4 space-y-3 z-40">
            {/* Quick Actions in Mobile Drawer */}
            <div className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-800">
              <button
                onClick={() => {
                  setActiveTab('transactions');
                  setTriggerCreateTxn(true);
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] text-[#12151b] font-bold text-xs rounded-lg shadow"
              >
                <Plus className="w-4 h-4" />
                <span>Issue Receipt</span>
              </button>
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
                <span>Install PWA</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('ai-assistant');
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700"
              >
                <Bot className="w-3.5 h-3.5 text-amber-400" />
                <span>AI Assistant</span>
              </button>
            </div>

            <div className="space-y-1">
            {navItems.map(({ id, label, icon: Icon, count }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    setActiveTab(id as any);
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
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900/40">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
            </div>
          </div>
        )}

        {/* Main Routed View */}
        <main className="p-4 sm:p-6 lg:p-8 flex-1 max-w-7xl mx-auto w-full">
          {activeTab === 'dashboard' && (
            <Dashboard
              transactions={transactions}
              payments={payments}
              receipts={receipts}
              customers={customers}
              products={products}
              settings={settings}
              onNewTransaction={() => {
                setActiveTab('transactions');
                setTriggerCreateTxn(true);
              }}
              onViewReceipt={(r) => setExportModalReceipt(r)}
              onViewTransaction={(t) => {
                setActiveTab('transactions');
              }}
              onViewCustomer={(c) => {
                setActiveTab('customers');
              }}
            />
          )}

          {activeTab === 'receipts' && (
            <ReceiptsView
              receipts={receipts}
              settings={settings}
              onRefresh={loadSystemData}
              onViewReceipt={(r) => setExportModalReceipt(r)}
              onDeliverReceipt={(r) => setDeliveryModalReceipt(r)}
              userRole={currentUser?.role || 'staff'}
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
              currentUser={currentUser || undefined}
              userRole={currentUser?.role || 'staff'}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              customers={customers}
              transactions={transactions}
              receipts={receipts}
              onRefresh={loadSystemData}
              onViewReceipt={(r) => setExportModalReceipt(r)}
              onViewTransaction={(t) => setActiveTab('transactions')}
              userRole={currentUser?.role || 'staff'}
            />
          )}

          {activeTab === 'products' && (
            <ProductsView
              products={products}
              settings={settings}
              onRefresh={loadSystemData}
              userRole={currentUser?.role || 'staff'}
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
              currentUser={currentUser || {
                id: '',
                name: 'Guest / Signed Out',
                email: '',
                role: 'staff',
                active: false,
                createdAt: '',
              }}
              onRefresh={loadSystemData}
              onSwitchUser={handleSwitchUser}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onRefresh={loadSystemData}
              userRole={currentUser?.role || 'staff'}
            />
          )}

          {activeTab === 'ai-assistant' && (
            <div className="max-w-5xl mx-auto w-full">
              <AIAssistantView onBackToDashboard={() => setActiveTab('dashboard')} />
            </div>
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
          onDelivered={(log) => {
            loadSystemData();
          }}
        />
      )}

      {/* MODAL 3: Record Payment Modal (Deposits, Instalments, Balances) */}
      {recordPaymentTxn && (
        <RecordPaymentModal
          transaction={recordPaymentTxn}
          onClose={() => setRecordPaymentTxn(null)}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* MODAL 4: Operator Account Sign In & Switch Modal */}
      {isOperatorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-[#d4af37]/40 rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-[#161c28]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#d4af37]" />
                <div>
                  <h3 className="font-brand font-bold text-sm text-slate-100">
                    Signed In Operator Account
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Select registered staff operator for receipts & financial records
                  </p>
                </div>
              </div>
              {currentUser && (
                <button
                  onClick={() => setIsOperatorModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="p-4 space-y-3 max-h-[75vh] overflow-y-auto">
              {supabaseAuthEnabled ? (
                <form onSubmit={handleSupabaseLogin} className="space-y-3">
                  <div className="text-xs text-slate-300">
                    Sign in with your verified D.A ROYAL XPRESS staff credentials:
                  </div>

                  {authFormError && (
                    <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/50 text-red-200 text-xs">
                      {authFormError}
                    </div>
                  )}
                  {authFormSuccess && (
                    <div className="p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs">
                      {authFormSuccess}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Staff Email</label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="admin@daroyalxpress.com"
                      className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={handleSupabasePasswordReset}
                      disabled={isAuthenticating}
                      className="text-[11px] text-amber-300 hover:text-amber-200 underline"
                    >
                      Forgot password?
                    </button>
                    <button
                      type="submit"
                      disabled={isAuthenticating}
                      className="px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition disabled:opacity-50"
                    >
                      {isAuthenticating ? 'Signing in...' : 'Sign In'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="text-xs text-slate-300">
                    Choose a registered operator to authenticate. All generated receipts, orders, recorded payments, and audit entries will be recorded under this name:
                  </div>

                  <div className="space-y-2">
                    {users
                      .filter((u) => u.active)
                      .map((u) => {
                        const isCurrent = currentUser?.id === u.id;
                        return (
                          <button
                            key={u.id}
                            onClick={() => handleSwitchUser(u)}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition ${
                              isCurrent
                                ? 'bg-[#1c2436] border-[#d4af37] shadow-md ring-1 ring-[#d4af37]/40'
                                : 'bg-[#151a26] border-slate-800 hover:bg-[#1b2130] hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                  u.role === 'admin'
                                    ? 'bg-gradient-to-br from-[#d4af37] to-[#b38f24] text-slate-900'
                                    : u.role === 'manager'
                                    ? 'bg-gradient-to-br from-blue-600 to-blue-800 text-white'
                                    : 'bg-slate-700 text-slate-200'
                                }`}
                              >
                                {u.name.charAt(0)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-xs text-slate-100 truncate">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono truncate">
                                  {u.email}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
                                  u.role === 'admin'
                                    ? 'bg-[#d4af37]/20 text-[#f5cf58] border-[#d4af37]/40'
                                    : u.role === 'manager'
                                    ? 'bg-blue-950 text-blue-300 border-blue-800'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                {formatUserRole(u.role)}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Active Now
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </>
              )}

              <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-800/80">
                Staff operator identity is permanently recorded in receipt audit metadata.
              </div>
            </div>

            {currentUser && (
              <div className="p-3 border-t border-slate-800 bg-[#141824] flex justify-end">
                <button
                  onClick={() => setIsOperatorModalOpen(false)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating AI Business Assistant Launcher (Bottom-Right) */}
      {activeTab !== 'ai-assistant' && (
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
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                    <Bot className="w-4 h-4" />
                  </div>
                  <span className="w-2.5 h-2.5 bg-emerald-400 border-2 border-slate-900 rounded-full animate-pulse absolute -top-0.5 -right-0.5"></span>
                </div>
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold tracking-wide flex items-center gap-1 text-slate-100">
                    <span>AI ASSISTANT</span>
                    <Sparkles className="w-3 h-3 text-amber-400" />
                  </div>
                  <div className="text-[10px] text-amber-400/80 font-mono">Company Knowledge & Analytics</div>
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
