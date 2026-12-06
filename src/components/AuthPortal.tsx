import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { CompanySettings, StaffAccessRequest, User } from '../types';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { PasswordInput } from './PasswordInput';
import { api, setActiveUserSession } from '../services/api';
import {
  getRememberMePreference,
  getSupabaseSession,
  sendSupabasePasswordReset,
  setRememberMePreference,
  signInWithSupabasePassword,
  signOutSupabase,
  updateSupabasePassword,
} from '../lib/supabase';

export type AuthRouteMode =
  | 'login'
  | 'forgot-password'
  | 'reset-password'
  | 'create-account';

interface AuthPortalProps {
  mode: AuthRouteMode;
  onNavigateMode: (mode: AuthRouteMode) => void;
  settings: CompanySettings;
  users: User[];
  supabaseAuthEnabled: boolean;
  initialEmail?: string;
  externalError?: string | null;
  externalSuccess?: string | null;
  recoveryUrlError?: string | null;
  onClearExternalMessages?: () => void;
  onAuthSuccess: (user: User, rememberMe: boolean) => Promise<void> | void;
  onSwitchUserLocal: (user: User, rememberMe: boolean) => Promise<void> | void;
  formatUserRole: (role?: string) => string;
}

const REQUESTABLE_ROLES = [
  { id: 'staff', label: 'Staff Operator' },
  { id: 'finance_officer', label: 'Finance Officer / Accountant' },
  { id: 'operations_manager', label: 'Operations Manager' },
  { id: 'sales_marketing_officer', label: 'Sales & Marketing Officer' },
  { id: 'customer_service_officer', label: 'Customer Service Officer' },
  { id: 'general_secretary', label: 'General Secretary' },
  { id: 'project_manager', label: 'Project Manager' },
  { id: 'records_officer', label: 'Records Officer' },
  { id: 'supervisor', label: 'Supervisor' },
  { id: 'receptionist', label: 'Receptionist / Front Desk' },
  { id: 'hr_manager', label: 'Human Resource Manager' },
  { id: 'internal_auditor', label: 'Internal Auditor' },
];

const DEPARTMENTS = [
  'Operations & Production',
  'Finance & Accounting',
  'Sales & Customer Relations',
  'Administration & Records',
  'AI & Technology Training',
  'Software & Design Studio',
  'Human Resources',
];

function formatSupabaseError(rawError?: string | null): string {
  const msg = String(rawError || '').trim();
  const lower = msg.toLowerCase();
  if (!msg) return 'Unable to complete authentication. Please try again.';
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please verify your credentials or use Forgot Password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Your email address has not been confirmed yet. Contact an Administrator for verification.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many authentication attempts. Please wait a moment before trying again.';
  }
  if (lower.includes('same password') || lower.includes('different from the old password')) {
    return 'Choose a new password that differs from your previous password.';
  }
  if (lower.includes('auth session missing') || lower.includes('session')) {
    return 'Your password reset session has expired. Please request a fresh reset link.';
  }
  return msg;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  mode,
  onNavigateMode,
  settings,
  users,
  supabaseAuthEnabled,
  initialEmail = '',
  externalError = null,
  externalSuccess = null,
  recoveryUrlError = null,
  onClearExternalMessages,
  onAuthSuccess,
  onSwitchUserLocal,
  formatUserRole,
}) => {
  // Login state
  const [loginEmail, setLoginEmail] = useState(initialEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState(initialEmail);
  const [forgotSentTo, setForgotSentTo] = useState<string | null>(null);

  // Reset password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [checkingRecoverySession, setCheckingRecoverySession] = useState(false);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  // Controlled staff access request state
  const [reqFullName, setReqFullName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqDepartment, setReqDepartment] = useState(DEPARTMENTS[0]);
  const [reqRole, setReqRole] = useState('staff');
  const [reqNotes, setReqNotes] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<StaffAccessRequest | null>(null);

  // Shared UI feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(externalError);
  const [successMsg, setSuccessMsg] = useState<string | null>(externalSuccess);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialEmail && !loginEmail) {
      setLoginEmail(initialEmail);
    }
    if (initialEmail && !forgotEmail) {
      setForgotEmail(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (externalError) setErrorMsg(externalError);
  }, [externalError]);

  useEffect(() => {
    if (externalSuccess) setSuccessMsg(externalSuccess);
  }, [externalSuccess]);

  // Verify Supabase recovery session whenever entering reset-password view
  useEffect(() => {
    if (mode !== 'reset-password') return;
    let cancelled = false;

    const verifyRecovery = async () => {
      if (recoveryUrlError) {
        setHasRecoverySession(false);
        setCheckingRecoverySession(false);
        setErrorMsg(recoveryUrlError);
        return;
      }

      setCheckingRecoverySession(true);
      // Allow Supabase JS client a short window to exchange ?code= or #access_token
      for (let attempt = 0; attempt < 4; attempt++) {
        const session = await getSupabaseSession();
        if (cancelled) return;
        if (session) {
          setHasRecoverySession(true);
          setCheckingRecoverySession(false);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }

      if (!cancelled) {
        setHasRecoverySession(false);
        setCheckingRecoverySession(false);
      }
    };

    verifyRecovery();
    return () => {
      cancelled = true;
    };
  }, [mode, recoveryUrlError]);

  const switchMode = (next: AuthRouteMode) => {
    setErrorMsg(null);
    if (next !== 'login') setSuccessMsg(null);
    setForgotSentTo(null);
    setSubmittedRequest(null);
    onClearExternalMessages?.();
    if (next === 'forgot-password' && loginEmail.trim() && !forgotEmail) {
      setForgotEmail(loginEmail.trim());
    }
    onNavigateMode(next);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    onClearExternalMessages?.();

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your staff email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!loginPassword) {
      setErrorMsg('Please enter your password.');
      return;
    }

    try {
      setIsSubmitting(true);
      setRememberMePreference(rememberMe);
      const { session, error } = await signInWithSupabasePassword(
        cleanEmail,
        loginPassword,
        rememberMe
      );

      if (error || !session) {
        setErrorMsg(formatSupabaseError(error));
        return;
      }

      const loginRes = await api.login({});
      if (loginRes.user) {
        setActiveUserSession(loginRes.user, rememberMe);
        setLoginPassword('');
        await onAuthSuccess(loginRes.user, rememberMe);
      }
    } catch (err: any) {
      if (
        err?.status === 403 ||
        err?.code === 'PROFILE_NOT_FOUND' ||
        err?.code === 'ACCOUNT_INACTIVE'
      ) {
        await signOutSupabase();
      }
      setErrorMsg(
        err?.message ||
          'Authentication succeeded, but your staff profile could not be authorized. Contact an Administrator.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter the valid staff email address registered on your account.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await sendSupabasePasswordReset(cleanEmail);
      if (!res.ok) {
        setErrorMsg(formatSupabaseError(res.error));
        return;
      }
      setForgotSentTo(cleanEmail);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setErrorMsg(
        'Password must be at least 8 characters and include both letters and numbers.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New Password and Confirm Password do not match.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await updateSupabasePassword(newPassword);
      if (!res.ok) {
        setErrorMsg(formatSupabaseError(res.error));
        return;
      }

      await signOutSupabase();
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMsg(
        'Your password has been updated. Sign in below with your new credentials.'
      );
      onNavigateMode('login');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAccessRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = reqFullName.trim();
    const cleanEmail = reqEmail.trim().toLowerCase();
    const cleanPhone = reqPhone.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Enter your full legal name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter a valid work email address.');
      return;
    }
    if (cleanPhone.length < 6) {
      setErrorMsg('Enter an active contact phone number for verification.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.submitAccessRequest({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        department: reqDepartment,
        requestedRole: reqRole,
        notes: reqNotes.trim(),
      });
      setSubmittedRequest(res.request);
      setReqFullName('');
      setReqEmail('');
      setReqPhone('');
      setReqNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not submit your staff access request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordHasMinLen = newPassword.length >= 8;
  const passwordHasLettersAndNumbers =
    /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch =
    confirmNewPassword.length > 0 && newPassword === confirmNewPassword;

  const activeLogo =
    settings.logoUrl && settings.logoUrl.trim().length > 0
      ? settings.logoUrl
      : '';

  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#0c0f17] text-slate-100 flex flex-col justify-between relative overflow-x-hidden selection:bg-[#d4af37]/30 selection:text-amber-200">
      {/* Subtle Architectural Background Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,0.08),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(30,41,59,0.45),transparent_55%)]"
      />

      {/* Top Strip */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {activeLogo ? (
            <img
              src={activeLogo}
              alt={settings.companyName || OFFICIAL_COMPANY_INFO.companyName}
              className="h-10 max-w-[140px] object-contain rounded"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#242c3d] via-[#161b26] to-[#0c0f17] border border-[#d4af37]/50 flex items-center justify-center shadow-lg shrink-0">
              <span className="font-brand font-black text-xs text-[#f5cf58] tracking-widest">
                D·A
              </span>
            </div>
          )}
          <div className="min-w-0">
            <div className="font-brand font-bold text-sm sm:text-base tracking-wider text-slate-100 truncate">
              {settings.companyName || OFFICIAL_COMPANY_INFO.companyName}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {settings.tagline || OFFICIAL_COMPANY_INFO.tagline}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 shrink-0">
          <Lock className="w-3.5 h-3.5 text-[#d4af37]" />
          <span>Authorized Staff Portal</span>
        </div>
      </header>

      {/* Main Split Portal */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Corporate Identity & Security Overview (Desktop) */}
          <section className="hidden lg:flex lg:col-span-6 flex-col space-y-6 pr-4">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f5cf58]">
                Enterprise Financial & Receipt System
              </p>
              <h1 className="font-heading text-3xl xl:text-4xl font-extrabold text-white leading-tight [text-wrap:balance]">
                Unified billing, official receipts, and audit accountability.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
                {settings.brandStatement || OFFICIAL_COMPANY_INFO.brandStatement}{' '}
                Sign in with your verified staff account to issue multi-currency receipts, track customer payments, and review reports.
              </p>
            </div>

            <div className="space-y-3.5 pt-4 border-t border-slate-800/80">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#161c28] border border-slate-800 flex items-center justify-center text-[#f5cf58] shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-slate-100">
                    Role-Based Access & Dual Enforcement
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Every operator session is verified server-side and bound to explicit department permissions.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#161c28] border border-slate-800 flex items-center justify-center text-[#f5cf58] shrink-0 mt-0.5">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-slate-100">
                    Tamper-Resistant Audit Records
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Receipts, settlements, voids, and staff actions are logged permanently under your authenticated profile.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 text-xs text-slate-500">
              <span>{settings.location || OFFICIAL_COMPANY_INFO.location}</span>
              <span className="mx-2">·</span>
              <span className="font-mono">{settings.email || OFFICIAL_COMPANY_INFO.email}</span>
            </div>
          </section>

          {/* Right Column: Active Auth Card */}
          <section className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="bg-[#121620] border border-[#1e2638] rounded-2xl shadow-2xl overflow-hidden">
              {/* Card Header */}
              <div className="px-6 py-5 border-b border-slate-800/90 bg-[#151a26]">
                {mode === 'login' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#f5cf58]">
                        Staff Sign In
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {supabaseAuthEnabled ? 'Protected Session' : 'Local Operator Mode'}
                      </span>
                    </div>
                    <h2 className="font-heading text-xl font-bold text-white mt-1">
                      Welcome to D.A ROYAL XPRESS
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Enter your authorized staff credentials to open your workspace.
                    </p>
                  </>
                )}

                {mode === 'forgot-password' && (
                  <>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#f5cf58]">
                      Account Recovery
                    </span>
                    <h2 className="font-heading text-xl font-bold text-white mt-1">
                      Reset Your Password
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      We will send a secure password recovery link to your registered staff email.
                    </p>
                  </>
                )}

                {mode === 'reset-password' && (
                  <>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#f5cf58]">
                      Credential Update
                    </span>
                    <h2 className="font-heading text-xl font-bold text-white mt-1">
                      Set a New Password
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Choose a strong password for your D.A ROYAL XPRESS account.
                    </p>
                  </>
                )}

                {mode === 'create-account' && (
                  <>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#f5cf58]">
                      Controlled Staff Onboarding
                    </span>
                    <h2 className="font-heading text-xl font-bold text-white mt-1">
                      Request Staff Account
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Submit your details for Administrator review and account provisioning.
                    </p>
                  </>
                )}
              </div>

              {/* Card Body */}
              <div className="p-6 space-y-4">
                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-950/70 border border-red-500/40 text-red-200 text-xs flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{successMsg}</span>
                  </div>
                )}

                {/* ======================================================= */}
                {/* VIEW 1: LOGIN                                           */}
                {/* ======================================================= */}
                {mode === 'login' &&
                  (supabaseAuthEnabled ? (
                    <div className="space-y-4">
                      <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                        <div>
                          <label
                            htmlFor="auth-login-email"
                            className="block text-xs font-semibold text-slate-200 mb-1.5"
                          >
                            Staff Email Address
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="auth-login-email"
                              type="email"
                              autoComplete="email"
                              required
                              disabled={isSubmitting}
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder="name@daroyalxpress.com"
                              className="w-full min-h-[44px] bg-[#181e2b] border border-slate-700 rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/40 transition-colors disabled:opacity-50"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="auth-login-password"
                              className="block text-xs font-semibold text-slate-200"
                            >
                              Password
                            </label>
                            <button
                              type="button"
                              onClick={() => switchMode('forgot-password')}
                              disabled={isSubmitting}
                              className="text-xs font-medium text-[#f5cf58] hover:text-amber-200 underline underline-offset-2 cursor-pointer disabled:opacity-50"
                            >
                              Forgot Password?
                            </button>
                          </div>
                          <PasswordInput
                            id="auth-login-password"
                            autoComplete="current-password"
                            required
                            disabled={isSubmitting}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="min-h-[44px] text-sm"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-0.5">
                          <label
                            htmlFor="auth-remember-me"
                            className="inline-flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none min-h-[36px]"
                          >
                            <input
                              id="auth-remember-me"
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => {
                                const next = e.target.checked;
                                setRememberMe(next);
                                setRememberMePreference(next);
                              }}
                              disabled={isSubmitting}
                              className="w-4 h-4 rounded border-slate-600 bg-[#181e2b] text-[#d4af37] focus:ring-[#d4af37]/40 focus:ring-offset-0 cursor-pointer"
                            />
                            <span>Remember me on this device</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] font-bold text-sm rounded-xl shadow-lg shadow-[#d4af37]/10 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Signing In...</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-4 h-4" />
                              <span>Sign In</span>
                            </>
                          )}
                        </button>
                      </form>

                      <div className="pt-4 border-t border-slate-800/90 flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400">Need staff access?</span>
                        <button
                          type="button"
                          onClick={() => switchMode('create-account')}
                          disabled={isSubmitting}
                          className="inline-flex items-center gap-1.5 font-semibold text-[#f5cf58] hover:text-amber-200 transition cursor-pointer whitespace-nowrap"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Create Account</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Local Fallback Operator Selector ONLY when Supabase Auth is not active */
                    <div className="space-y-3">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Choose an active staff profile to continue in local workspace mode.
                      </p>

                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {users
                          .filter((u) => u.active)
                          .map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => onSwitchUserLocal(u, rememberMe)}
                              className="w-full p-3 rounded-xl bg-[#161c28] hover:bg-[#1c2333] border border-slate-800 hover:border-[#d4af37]/60 text-left flex items-center justify-between gap-3 transition cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f5cf58] flex items-center justify-center font-bold text-xs shrink-0">
                                  {u.name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-slate-100 truncate">
                                    {u.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-mono truncate">
                                    {u.email}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[11px] font-semibold text-[#f5cf58] shrink-0">
                                {formatUserRole(u.role)}
                              </span>
                            </button>
                          ))}
                      </div>

                      <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-400">New staff member?</span>
                        <button
                          type="button"
                          onClick={() => switchMode('create-account')}
                          className="inline-flex items-center gap-1.5 font-semibold text-[#f5cf58] hover:text-amber-200 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Request Staff Account</span>
                        </button>
                      </div>
                    </div>
                  ))}

                {/* ======================================================= */}
                {/* VIEW 2: FORGOT PASSWORD                                 */}
                {/* ======================================================= */}
                {mode === 'forgot-password' &&
                  (forgotSentTo ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 space-y-2">
                        <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Reset Email Dispatched</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          If an account exists for{' '}
                          <span className="font-mono text-amber-200">{forgotSentTo}</span>, a password reset link has been sent. Open the link in your email to set a new password.
                        </p>
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed">
                        Did not receive the email? Check your spam folder or verify you entered your registered work email.
                      </p>

                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setForgotSentTo(null)}
                          className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#181e2b] hover:bg-[#1f2638] border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
                        >
                          Try Another Email
                        </button>
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Return to Login</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
                      <div>
                        <label
                          htmlFor="auth-forgot-email"
                          className="block text-xs font-semibold text-slate-200 mb-1.5"
                        >
                          Registered Staff Email
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-forgot-email"
                            type="email"
                            autoComplete="email"
                            required
                            disabled={isSubmitting}
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="name@daroyalxpress.com"
                            className="w-full min-h-[44px] bg-[#181e2b] border border-slate-700 rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/40 transition-colors disabled:opacity-50"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-sm rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Sending Reset Link...</span>
                          </>
                        ) : (
                          <>
                            <KeyRound className="w-4 h-4" />
                            <span>Send Password Reset Link</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        disabled={isSubmitting}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/70 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Sign In</span>
                      </button>
                    </form>
                  ))}

                {/* ======================================================= */}
                {/* VIEW 3: RESET PASSWORD (RECOVERY FLOW)                  */}
                {/* ======================================================= */}
                {mode === 'reset-password' &&
                  (checkingRecoverySession ? (
                    <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
                      <Loader2 className="w-6 h-6 text-[#d4af37] animate-spin" />
                      <p className="text-xs text-slate-300">
                        Validating your password recovery session...
                      </p>
                    </div>
                  ) : !hasRecoverySession ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 space-y-2">
                        <h3 className="text-sm font-bold text-amber-200">
                          Recovery Link Invalid or Expired
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          This password reset link is missing an active recovery token, has already been used, or has expired. Request a new password reset email to continue.
                        </p>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => switchMode('forgot-password')}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>Request New Reset Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#181e2b] hover:bg-[#1f2638] border border-slate-700 text-xs font-semibold text-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Return to Login</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleResetPasswordSubmit}
                      className="space-y-4"
                      noValidate
                    >
                      <div>
                        <label
                          htmlFor="auth-reset-password"
                          className="block text-xs font-semibold text-slate-200 mb-1.5"
                        >
                          New Password
                        </label>
                        <PasswordInput
                          id="auth-reset-password"
                          autoComplete="new-password"
                          required
                          disabled={isSubmitting}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 8 chars with letters & numbers"
                          className="min-h-[44px] text-sm"
                        />
                        {newPassword.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                            <span
                              className={
                                passwordHasMinLen ? 'text-emerald-400' : 'text-slate-400'
                              }
                            >
                              {passwordHasMinLen ? '✓' : '·'} 8+ characters
                            </span>
                            <span
                              className={
                                passwordHasLettersAndNumbers
                                  ? 'text-emerald-400'
                                  : 'text-slate-400'
                              }
                            >
                              {passwordHasLettersAndNumbers ? '✓' : '·'} Letters & numbers
                            </span>
                          </div>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="auth-reset-confirm"
                          className="block text-xs font-semibold text-slate-200 mb-1.5"
                        >
                          Confirm New Password
                        </label>
                        <PasswordInput
                          id="auth-reset-confirm"
                          autoComplete="new-password"
                          required
                          disabled={isSubmitting}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Re-enter your new password"
                          className="min-h-[44px] text-sm"
                        />
                        {confirmNewPassword.length > 0 && (
                          <p
                            className={`mt-1.5 text-xs ${
                              passwordsMatch ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {passwordsMatch
                              ? '✓ Passwords match'
                              : 'Passwords do not match yet'}
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-sm rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Updating Password...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Update Password</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await signOutSupabase();
                          switchMode('login');
                        }}
                        disabled={isSubmitting}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/70 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Cancel & Return to Login</span>
                      </button>
                    </form>
                  ))}

                {/* ======================================================= */}
                {/* VIEW 4: CONTROLLED CREATE ACCOUNT / REQUEST ACCESS      */}
                {/* ======================================================= */}
                {mode === 'create-account' &&
                  (submittedRequest ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 space-y-2.5">
                        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                          <UserCheck className="w-4 h-4 shrink-0" />
                          <span>Access Request Submitted</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          Your request has been logged for Administrator review. Once approved and provisioned, you will be able to sign in with{' '}
                          <span className="font-mono text-amber-200">{submittedRequest.email}</span>.
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#181e2b] border border-slate-800 text-xs space-y-1.5">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Reference ID:</span>
                          <span className="font-mono text-slate-200">{submittedRequest.id}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Applicant:</span>
                          <span className="font-semibold text-slate-100">
                            {submittedRequest.fullName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Requested Role:</span>
                          <span className="text-[#f5cf58] font-medium">
                            {REQUESTABLE_ROLES.find((r) => r.id === submittedRequest.requestedRole)
                              ?.label || formatUserRole(submittedRequest.requestedRole)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Approval Status:</span>
                          <span className="text-amber-300 font-semibold">Pending Admin Review</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Return to Login</span>
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleAccessRequestSubmit}
                      className="space-y-3.5"
                      noValidate
                    >
                      <div className="p-3 rounded-xl bg-[#161c28] border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5 leading-relaxed">
                        <ShieldCheck className="w-4 h-4 text-[#d4af37] shrink-0 mt-0.5" />
                        <span>
                          For financial security, new staff accounts require Administrator provisioning. Submit your work details below for approval.
                        </span>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-req-name"
                          className="block text-xs font-semibold text-slate-200 mb-1"
                        >
                          Full Name *
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-req-name"
                            type="text"
                            autoComplete="name"
                            required
                            disabled={isSubmitting}
                            value={reqFullName}
                            onChange={(e) => setReqFullName(e.target.value)}
                            placeholder="e.g. Kwabena Mensah"
                            className="w-full min-h-[42px] bg-[#181e2b] border border-slate-700 rounded-lg pl-10 pr-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] transition-colors"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="auth-req-email"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Work Email *
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="auth-req-email"
                              type="email"
                              autoComplete="email"
                              required
                              disabled={isSubmitting}
                              value={reqEmail}
                              onChange={(e) => setReqEmail(e.target.value)}
                              placeholder="staff@company.com"
                              className="w-full min-h-[42px] bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] transition-colors"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="auth-req-phone"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Phone Number *
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="auth-req-phone"
                              type="tel"
                              autoComplete="tel"
                              required
                              disabled={isSubmitting}
                              value={reqPhone}
                              onChange={(e) => setReqPhone(e.target.value)}
                              placeholder="+233 24 000 0000"
                              className="w-full min-h-[42px] bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37] transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="auth-req-department"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Department
                          </label>
                          <select
                            id="auth-req-department"
                            disabled={isSubmitting}
                            value={reqDepartment}
                            onChange={(e) => setReqDepartment(e.target.value)}
                            className="w-full min-h-[42px] bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af37]"
                          >
                            {DEPARTMENTS.map((dept) => (
                              <option key={dept} value={dept}>
                                {dept}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="auth-req-role"
                            className="block text-xs font-semibold text-slate-200 mb-1"
                          >
                            Requested Role
                          </label>
                          <select
                            id="auth-req-role"
                            disabled={isSubmitting}
                            value={reqRole}
                            onChange={(e) => setReqRole(e.target.value)}
                            className="w-full min-h-[42px] bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af37]"
                          >
                            {REQUESTABLE_ROLES.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-req-notes"
                          className="block text-xs font-semibold text-slate-200 mb-1"
                        >
                          Supervisor or Onboarding Note (Optional)
                        </label>
                        <textarea
                          id="auth-req-notes"
                          rows={2}
                          disabled={isSubmitting}
                          value={reqNotes}
                          onChange={(e) => setReqNotes(e.target.value)}
                          placeholder="Mention your team lead, branch, or reason for system access..."
                          className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-sm rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Submitting Request...</span>
                          </>
                        ) : (
                          <>
                            <span>Submit Access Request</span>
                            <ChevronRight className="w-4 h-4" />
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        disabled={isSubmitting}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/70 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Already have credentials? Sign In</span>
                      </button>
                    </form>
                  ))}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Corporate Copyright Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div>
          © {year} {settings.companyName || OFFICIAL_COMPANY_INFO.companyName}. All rights reserved.
        </div>
        <div className="flex items-center gap-3 flex-wrap justify-center">
          <span>{settings.motto || OFFICIAL_COMPANY_INFO.motto}</span>
          <span aria-hidden="true">·</span>
          <a
            href={settings.website || OFFICIAL_COMPANY_INFO.website}
            target="_blank"
            rel="noreferrer"
            className="text-slate-400 hover:text-[#f5cf58] transition-colors"
          >
            Official Website
          </a>
        </div>
      </footer>
    </div>
  );
};
