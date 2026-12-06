import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  AuditLog,
  UserRole,
  SystemRole,
  StaffAccessRequest,
} from '../types';
import { api } from '../services/api';
import { PasswordInput } from './PasswordInput';
import { formatGhanaDate, formatGhanaDateTime } from '../utils/date';
import {
  DEFAULT_SYSTEM_ROLES,
  PERMISSION_DEFINITIONS,
  userHasPermission,
} from '../constants/rolesAndPermissions';
import {
  ShieldCheck,
  UserCheck,
  Users,
  Search,
  Plus,
  Edit2,
  Clock,
  Key,
  Shield,
  Activity,
  AlertTriangle,
  X,
  Loader2,
  CheckCircle,
  Trash2,
  Copy,
  Check,
  Sliders,
  Sparkles,
  Info,
  CheckSquare,
  Square,
  Lock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface StaffAndAuditViewProps {
  users: User[];
  auditLogs: AuditLog[];
  currentUser: User;
  onRefresh: () => void;
  onSwitchUser: (user: User) => void;
}

export const StaffAndAuditView: React.FC<StaffAndAuditViewProps> = ({
  users,
  auditLogs,
  currentUser,
  onRefresh,
  onSwitchUser,
}) => {
  const [activeTab, setActiveTab] = useState<'staff' | 'roles' | 'audit'>('staff');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState('all');

  // Staff Account Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('staff');
  const [formPhone, setFormPhone] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formAuthMode, setFormAuthMode] = useState<'password' | 'invite' | 'later'>('password');
  const [formActive, setFormActive] = useState(true);
  const [approvingRequestId, setApprovingRequestId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Pending Onboarding Requests Queue
  const [accessRequests, setAccessRequests] = useState<StaffAccessRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [resolvingRequestId, setResolvingRequestId] = useState<string | null>(null);

  // Staff Auth Provisioning Modal State
  const [userToProvision, setUserToProvision] = useState<User | null>(null);
  const [provisionPassword, setProvisionPassword] = useState('');
  const [provisionConfirmPassword, setProvisionConfirmPassword] = useState('');
  const [provisionMode, setProvisionMode] = useState<'password' | 'invite'>('password');
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState<string | null>(null);

  // Staff Delete Modal State
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Role Management State
  const [roles, setRoles] = useState<SystemRole[]>(DEFAULT_SYSTEM_ROLES);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [roleCategoryFilter, setRoleCategoryFilter] = useState('all');

  // Role Create / Edit Modal State
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SystemRole | null>(null);
  const [roleFormName, setRoleFormName] = useState('');
  const [roleFormDesc, setRoleFormDesc] = useState('');
  const [roleFormCategory, setRoleFormCategory] = useState('Operations');
  const [roleFormBadge, setRoleFormBadge] = useState('bg-slate-800 text-slate-300 border-slate-700');
  const [roleFormPermissions, setRoleFormPermissions] = useState<string[]>([]);
  const [roleFormActive, setRoleFormActive] = useState(true);
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [roleFormError, setRoleFormError] = useState<string | null>(null);

  // Role Delete Modal State
  const [roleToDelete, setRoleToDelete] = useState<SystemRole | null>(null);
  const [isDeletingRole, setIsDeletingRole] = useState(false);

  // Expandable Permission Categories in Role Modal
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    dashboard: true,
    customers: true,
    receipts: true,
    finance: true,
    transactions: true,
    staff: true,
    reports: true,
    audit: true,
    settings: true,
    installers: true,
  });

  // Audit Management States (Annotate & Retention)
  const [logToAnnotate, setLogToAnnotate] = useState<AuditLog | null>(null);
  const [annotationNote, setAnnotationNote] = useState('');
  const [annotationRetentionTag, setAnnotationRetentionTag] = useState('Standard Retention');
  const [isSavingAnnotation, setIsSavingAnnotation] = useState(false);
  const [isRetentionModalOpen, setIsRetentionModalOpen] = useState(false);
  const [retentionPolicyName, setRetentionPolicyName] = useState('Standard 7-Year Statutory Audit Retention');
  const [isApplyingRetention, setIsApplyingRetention] = useState(false);

  // Load roles from backend
  const fetchRoles = useCallback(async () => {
    try {
      setIsLoadingRoles(true);
      const res = await api.getRoles();
      if (res.roles && Array.isArray(res.roles)) {
        setRoles(res.roles);
      }
    } catch (err) {
      console.warn('Could not load roles, using fallback defaults:', err);
      setRoles(DEFAULT_SYSTEM_ROLES);
    } finally {
      setIsLoadingRoles(false);
    }
  }, []);

  const fetchAccessRequests = useCallback(async () => {
    try {
      setIsLoadingRequests(true);
      const res = await api.getAccessRequests();
      if (Array.isArray(res.requests)) {
        setAccessRequests(res.requests);
      }
    } catch {
      // Non-admin users without staff:create/staff:view permission do not see queue
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
    fetchAccessRequests();
  }, [fetchRoles, fetchAccessRequests]);

  const showSuccess = (msg: string) => {
    setNotification({ type: 'success', message: msg });
    setTimeout(() => setNotification(null), 4500);
  };

  const showError = (msg: string) => {
    setNotification({ type: 'error', message: msg });
    setTimeout(() => setNotification(null), 5000);
  };

  // Group permission definitions by category
  const permissionCategories = Array.from(
    new Set(PERMISSION_DEFINITIONS.map((p) => p.category))
  );

  const getPermissionsByCategory = (category: string) =>
    PERMISSION_DEFINITIONS.filter((p) => p.category === category);

  const getCategoryLabel = (category: string) => {
    const first = PERMISSION_DEFINITIONS.find((p) => p.category === category);
    return first?.categoryLabel || category;
  };

  // Check if current user has permission to manage roles or provision staff login auth
  const canManageRoles =
    currentUser.role === 'admin' ||
    userHasPermission(currentUser, 'roles:manage_permissions', roles);

  const canProvisionStaffAuth =
    currentUser.role === 'admin' ||
    (userHasPermission(currentUser, 'staff:create', roles) &&
      userHasPermission(currentUser, 'staff:edit', roles));

  // Role Modal Handlers
  const openCreateRole = () => {
    setEditingRole(null);
    setRoleFormName('');
    setRoleFormDesc('');
    setRoleFormCategory('Operations');
    setRoleFormBadge('bg-slate-800 text-slate-300 border-slate-700');
    setRoleFormPermissions([]);
    setRoleFormActive(true);
    setRoleFormError(null);
    setIsRoleModalOpen(true);
  };

  const openEditRole = (role: SystemRole) => {
    setEditingRole(role);
    setRoleFormName(role.name);
    setRoleFormDesc(role.description);
    setRoleFormCategory(role.category);
    setRoleFormBadge(role.colorBadge);
    setRoleFormPermissions([...role.permissions]);
    setRoleFormActive(role.active);
    setRoleFormError(null);
    setIsRoleModalOpen(true);
  };

  const handleDuplicateRole = async (role: SystemRole) => {
    try {
      setIsLoadingRoles(true);
      const res = await api.duplicateRole(role.id, `${role.name} (Copy)`);
      showSuccess(res.message || `Role "${role.name}" duplicated as template.`);
      await fetchRoles();
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to duplicate role.');
    } finally {
      setIsLoadingRoles(false);
    }
  };

  const handleToggleRoleActive = async (role: SystemRole) => {
    if (role.id === 'admin') {
      showError('The Administrator role cannot be deactivated.');
      return;
    }
    try {
      setIsLoadingRoles(true);
      const res = await api.toggleRoleActive(role.id);
      showSuccess(res.message || `Role "${role.name}" updated.`);
      await fetchRoles();
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to toggle role status.');
    } finally {
      setIsLoadingRoles(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleFormName.trim()) {
      setRoleFormError('Role name is required.');
      return;
    }

    try {
      setIsSavingRole(true);
      setRoleFormError(null);

      if (editingRole) {
        await api.updateRole(editingRole.id, {
          name: roleFormName.trim(),
          description: roleFormDesc.trim(),
          category: roleFormCategory,
          colorBadge: roleFormBadge,
          permissions: roleFormPermissions,
          active: roleFormActive,
        });
        showSuccess(`Role "${roleFormName}" updated successfully.`);
      } else {
        await api.createRole({
          name: roleFormName.trim(),
          description: roleFormDesc.trim(),
          category: roleFormCategory,
          colorBadge: roleFormBadge,
          permissions: roleFormPermissions,
        });
        showSuccess(`Role "${roleFormName}" created successfully.`);
      }

      setIsRoleModalOpen(false);
      await fetchRoles();
      onRefresh();
    } catch (err: any) {
      setRoleFormError(err.message || 'Failed to save role.');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleConfirmDeleteRole = async () => {
    if (!roleToDelete) return;
    try {
      setIsDeletingRole(true);
      const res = await api.deleteRole(roleToDelete.id);
      showSuccess(res.message || `Role "${roleToDelete.name}" deleted.`);
      setRoleToDelete(null);
      await fetchRoles();
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to delete role.');
    } finally {
      setIsDeletingRole(false);
    }
  };

  const togglePermission = (permId: string) => {
    if (editingRole?.id === 'admin') return; // Admin has permanent full permissions
    setRoleFormPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const toggleCategoryPermissions = (category: string) => {
    if (editingRole?.id === 'admin') return;
    const catPerms = getPermissionsByCategory(category).map((p) => p.id);
    const allSelected = catPerms.every((id) => roleFormPermissions.includes(id));
    if (allSelected) {
      setRoleFormPermissions((prev) => prev.filter((id) => !catPerms.includes(id)));
    } else {
      setRoleFormPermissions((prev) => Array.from(new Set([...prev, ...catPerms])));
    }
  };

  const selectAllPermissions = () => {
    if (editingRole?.id === 'admin') return;
    setRoleFormPermissions(PERMISSION_DEFINITIONS.map((p) => p.id));
  };

  const clearAllPermissions = () => {
    if (editingRole?.id === 'admin') return;
    setRoleFormPermissions([]);
  };

  // Staff Account Handlers
  const openAddUser = () => {
    setEditingUser(null);
    setApprovingRequestId(null);
    setFormName('');
    setFormEmail('');
    setFormRole('staff');
    setFormPhone('');
    setFormDepartment('');
    setFormPassword('');
    setFormAuthMode('password');
    setFormActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openProvisionFromRequest = (reqItem: StaffAccessRequest) => {
    setEditingUser(null);
    setApprovingRequestId(reqItem.id);
    setFormName(reqItem.fullName);
    setFormEmail(reqItem.email);
    setFormRole(reqItem.requestedRole || 'staff');
    setFormPhone(reqItem.phone || '');
    setFormDepartment(reqItem.department || '');
    setFormPassword('');
    setFormAuthMode('invite');
    setFormActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleDeclineRequest = async (reqItem: StaffAccessRequest) => {
    try {
      setResolvingRequestId(reqItem.id);
      await api.resolveAccessRequest(reqItem.id, 'decline', 'Declined by administrator');
      showSuccess(`Access request from ${reqItem.fullName} declined.`);
      await fetchAccessRequests();
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to decline access request.');
    } finally {
      setResolvingRequestId(null);
    }
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setApprovingRequestId(null);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormPhone(u.phone || '');
    setFormDepartment(u.department || '');
    setFormPassword('');
    setFormAuthMode('later');
    setFormActive(u.active);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = formEmail.trim().toLowerCase();
    if (!formName.trim() || !cleanedEmail) {
      setFormError('Name and email address are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setFormError('Please enter a valid staff email address.');
      return;
    }

    if (!editingUser && formAuthMode === 'password') {
      if (
        formPassword.length < 8 ||
        !/[A-Za-z]/.test(formPassword) ||
        !/\d/.test(formPassword)
      ) {
        setFormError(
          'Initial password must be at least 8 characters and include both letters and numbers.'
        );
        return;
      }
    }

    try {
      setIsSaving(true);
      setFormError(null);

      if (editingUser) {
        await api.updateUser(editingUser.id, {
          name: formName.trim(),
          email: cleanedEmail,
          role: formRole,
          phone: formPhone.trim(),
          department: formDepartment.trim() || undefined,
          active: formActive,
        });
        showSuccess(`Staff member ${formName} updated.`);
      } else {
        const inviteRedirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
        const created = await api.createUser({
          name: formName.trim(),
          email: cleanedEmail,
          role: formRole,
          phone: formPhone.trim(),
          department: formDepartment.trim() || undefined,
          ...(formAuthMode === 'password' ? { password: formPassword } : {}),
          ...(formAuthMode === 'invite' ? { sendInvite: true, inviteRedirectTo } : {}),
          ...(approvingRequestId ? { accessRequestId: approvingRequestId } : {}),
        });
        showSuccess(created.message || `Staff account created for ${formName}.`);
      }

      onRefresh();
      await Promise.all([fetchRoles(), fetchAccessRequests()]);
      setIsModalOpen(false);
      setApprovingRequestId(null);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save staff account.');
    } finally {
      setIsSaving(false);
    }
  };

  const openProvisionAuthModal = (u: User) => {
    setUserToProvision(u);
    setProvisionPassword('');
    setProvisionConfirmPassword('');
    setProvisionMode('password');
    setProvisionError(null);
  };

  const handleProvisionAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToProvision) return;
    setProvisionError(null);

    if (provisionMode === 'password') {
      if (
        provisionPassword.length < 8 ||
        !/[A-Za-z]/.test(provisionPassword) ||
        !/\d/.test(provisionPassword)
      ) {
        setProvisionError(
          'Password must be at least 8 characters and include both letters and numbers.'
        );
        return;
      }
      if (provisionPassword !== provisionConfirmPassword) {
        setProvisionError('Password and Confirm Password do not match.');
        return;
      }
    }

    try {
      setIsProvisioning(true);
      const inviteRedirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
      const res = await api.provisionStaffAuth(
        userToProvision.id,
        provisionMode === 'password'
          ? { password: provisionPassword }
          : { sendInvite: true, inviteRedirectTo }
      );
      showSuccess(res.message || `Login access provisioned for ${userToProvision.name}.`);
      setUserToProvision(null);
      setProvisionPassword('');
      setProvisionConfirmPassword('');
      onRefresh();
    } catch (err: any) {
      setProvisionError(err.message || 'Failed to provision staff authentication.');
    } finally {
      setIsProvisioning(false);
    }
  };

  const handleConfirmDeleteStaff = async () => {
    if (!userToDelete) return;
    try {
      setIsDeleting(true);
      setDeleteError(null);
      const res = await api.deleteUser(userToDelete.id);
      showSuccess(res.message || 'Staff member permanently removed.');
      setUserToDelete(null);
      onRefresh();
      await fetchRoles();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete staff member.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logToAnnotate) return;
    try {
      setIsSavingAnnotation(true);
      await api.annotateAuditLog(logToAnnotate.id, {
        note: annotationNote.trim(),
        retentionTag: annotationRetentionTag.trim(),
      });
      showSuccess('Audit log annotated and recorded in the immutable audit trail.');
      setLogToAnnotate(null);
      setAnnotationNote('');
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to annotate audit record.');
    } finally {
      setIsSavingAnnotation(false);
    }
  };

  const handleApplyRetention = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsApplyingRetention(true);
      await api.applyAuditRetention({
        policyName: retentionPolicyName,
        description: 'Verified historical integrity and statutory compliance.',
      });
      showSuccess('Retention policy successfully enforced and recorded in the audit trail.');
      setIsRetentionModalOpen(false);
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'Failed to apply retention policy.');
    } finally {
      setIsApplyingRetention(false);
    }
  };

  // Filtered Roles
  const filteredRoles = roles.filter((role) => {
    const matchesSearch =
      role.name.toLowerCase().includes(roleSearch.toLowerCase()) ||
      role.description.toLowerCase().includes(roleSearch.toLowerCase()) ||
      role.category.toLowerCase().includes(roleSearch.toLowerCase());
    const matchesCategory =
      roleCategoryFilter === 'all' ||
      role.category.toLowerCase() === roleCategoryFilter.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  // Filtered Audit Logs
  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.details.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.userName.toLowerCase().includes(auditSearch.toLowerCase()) ||
      (log.recordId && log.recordId.toLowerCase().includes(auditSearch.toLowerCase()));
    const matchesCategory = auditCategory === 'all' || log.category === auditCategory;
    return matchesSearch && matchesCategory;
  });

  const getRoleDisplayName = (roleId: string) => {
    const found = roles.find((r) => r.id === roleId);
    return found ? found.name : roleId;
  };

  const getRoleBadgeStyle = (roleId: string) => {
    const found = roles.find((r) => r.id === roleId);
    return found ? found.colorBadge : 'bg-slate-800 text-slate-300 border-slate-700';
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between shadow-lg animate-in fade-in duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              : 'bg-red-950/90 border-red-500/50 text-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span className="font-medium">{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Staff Management & Security Audit
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Granular role-based access control (RBAC), multi-role security matrices, and immutable audit logs
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Active Session Badge */}
          <div className="flex items-center gap-1.5 bg-[#141824] px-3 py-1.5 rounded-lg border border-[#d4af37]/30">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              Current Session:
            </span>
            <span className="text-xs font-bold text-[#f5cf58]">{currentUser.name}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold tracking-wider border ${getRoleBadgeStyle(currentUser.role)}`}>
              {getRoleDisplayName(currentUser.role)}
            </span>
          </div>

          {canManageRoles && (
            <>
              {activeTab === 'staff' && (
                <button
                  onClick={openAddUser}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Staff</span>
                </button>
              )}
              {activeTab === 'roles' && (
                <button
                  onClick={openCreateRole}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Role</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('staff')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'staff'
              ? 'bg-[#d4af37] text-[#12151b] shadow'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Staff Accounts ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('roles')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'roles'
              ? 'bg-[#d4af37] text-[#12151b] shadow'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>System Role & Permissions ({roles.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-[#d4af37] text-[#12151b] shadow'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Security Audit Trail ({auditLogs.length})</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* TAB 1: Staff Accounts & Onboarding Requests                  */}
      {/* ============================================================ */}
      {activeTab === 'staff' && (
        <div className="space-y-6">
          {canProvisionStaffAuth &&
            accessRequests.filter((r) => r.status === 'pending').length > 0 && (
              <div className="bg-[#141824] border border-[#d4af37]/40 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading font-bold text-sm text-[#f5cf58] flex items-center gap-2">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>
                        Pending Staff Access Requests (
                        {accessRequests.filter((r) => r.status === 'pending').length})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Review onboarding applications and provision verified credentials before granting login access.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {accessRequests
                    .filter((r) => r.status === 'pending')
                    .map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="bg-[#181e2b] border border-slate-700/80 rounded-xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-100">{reqItem.fullName}</div>
                              <div className="font-mono text-[11px] text-slate-300">
                                {reqItem.email}
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-[#f5cf58]">
                              {getRoleDisplayName(reqItem.requestedRole)}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-1 pt-1">
                            {reqItem.phone && <span>Tel: {reqItem.phone}</span>}
                            {reqItem.department && <span>Dept: {reqItem.department}</span>}
                            <span>
                              Requested {formatGhanaDate(reqItem.createdAt)}
                            </span>
                          </div>

                          {reqItem.notes && (
                            <p className="text-[11px] text-slate-300 bg-[#121620] border border-slate-800 rounded-lg p-2 mt-1.5 leading-relaxed">
                              {reqItem.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                          <button
                            type="button"
                            disabled={resolvingRequestId === reqItem.id}
                            onClick={() => handleDeclineRequest(reqItem)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-200 border border-slate-700 hover:border-red-700/50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            {resolvingRequestId === reqItem.id ? 'Declining...' : 'Decline'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openProvisionFromRequest(reqItem)}
                            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs shadow transition cursor-pointer"
                          >
                            Approve & Provision
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

          {isLoadingRequests && accessRequests.length === 0 && (
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d4af37]" />
              <span>Checking staff onboarding requests...</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {users.map((u) => {
              const isSelf = u.id === currentUser.id;
              const roleObj = roles.find((r) => r.id === u.role);
              return (
                <div
                  key={u.id}
                  className={`bg-[#141824] border rounded-xl p-5 flex flex-col justify-between transition ${
                    isSelf ? 'border-[#d4af37] shadow-lg shadow-[#d4af37]/5' : 'border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 border border-slate-700 flex items-center justify-center font-bold text-slate-100 text-sm">
                        {u.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${getRoleBadgeStyle(
                          u.role
                        )}`}
                      >
                        {getRoleDisplayName(u.role)}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                        <span>{u.name}</span>
                        {isSelf && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-[#f5cf58] border border-amber-500/40">
                            You
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">{u.email}</p>
                      {u.phone && <p className="text-[11px] text-slate-500 mt-0.5">{u.phone}</p>}
                    </div>

                    <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 space-y-1">
                      <div className="flex justify-between">
                        <span>Department:</span>
                        <span className="text-slate-300">
                          {u.department || roleObj?.category || 'Standard'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Account Status:</span>
                        <span className={u.active ? 'text-emerald-400' : 'text-red-400'}>
                          {u.active ? 'Active & Authorized' : 'Deactivated'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Supabase Login:</span>
                        <span
                          className={
                            u.hasAuthAccount
                              ? 'text-emerald-400 font-medium'
                              : 'text-amber-300 font-medium'
                          }
                        >
                          {u.hasAuthAccount ? 'Auth Linked' : 'Not Provisioned'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onSwitchUser(u)}
                      disabled={isSelf || !u.active}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded transition ${
                        isSelf
                          ? 'bg-slate-800/50 text-slate-500 cursor-default'
                          : 'bg-slate-800 hover:bg-[#d4af37] text-slate-300 hover:text-[#12151b]'
                      }`}
                    >
                      {isSelf ? 'Current Session' : 'Sign In As'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      {canProvisionStaffAuth &&
                        (u.role !== 'admin' || currentUser.role === 'admin') && (
                          <button
                            onClick={() => openProvisionAuthModal(u)}
                            className={`p-1.5 rounded transition ${
                              u.hasAuthAccount
                                ? 'text-slate-400 hover:text-emerald-300 bg-slate-800 hover:bg-slate-700'
                                : 'text-amber-300 hover:text-[#12151b] bg-amber-500/15 hover:bg-[#d4af37] border border-amber-500/30'
                            }`}
                            title={
                              u.hasAuthAccount
                                ? 'Reset / Manage Login Password'
                                : 'Provision Supabase Login Credentials'
                            }
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>
                        )}

                      {canManageRoles && (
                        <>
                          <button
                            onClick={() => openEditUser(u)}
                            className="p-1.5 text-slate-400 hover:text-[#f5cf58] bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="Edit Staff Member"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setDeleteError(null);
                              setUserToDelete(u);
                            }}
                            disabled={isSelf}
                            className={`p-1.5 rounded transition ${
                              isSelf
                                ? 'text-slate-600 bg-slate-800/40 cursor-not-allowed'
                                : 'text-slate-400 hover:text-red-400 bg-slate-800 hover:bg-red-950/40'
                            }`}
                            title={isSelf ? 'Cannot delete own active account' : 'Delete Staff Member'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: System Role & Permissions Matrix                      */}
      {/* ============================================================ */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#141824] p-3.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Roles</span>
              <span className="text-xl font-bold text-white mt-1 block font-mono">{roles.length}</span>
              <span className="text-[10px] text-slate-500 mt-0.5 block">15 Standard Templates + Custom</span>
            </div>
            <div className="bg-[#141824] p-3.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Active Staff Assigned</span>
              <span className="text-xl font-bold text-emerald-400 mt-1 block font-mono">
                {users.filter((u) => u.active).length}
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Allocated operators</span>
            </div>
            <div className="bg-[#141824] p-3.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Permission Categories</span>
              <span className="text-xl font-bold text-[#f5cf58] mt-1 block font-mono">10</span>
              <span className="text-[10px] text-slate-500 mt-0.5 block">A through J Matrix</span>
            </div>
            <div className="bg-[#141824] p-3.5 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Atomic Permissions</span>
              <span className="text-xl font-bold text-cyan-400 mt-1 block font-mono">
                {PERMISSION_DEFINITIONS.length}
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Granular access controls</span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search roles by title, category, or description..."
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={roleCategoryFilter}
                onChange={(e) => setRoleCategoryFilter(e.target.value)}
                className="bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
              >
                <option value="all">All Role Categories</option>
                <option value="Executive & Governance">Executive & Governance</option>
                <option value="Administration">Administration</option>
                <option value="Finance & Accounting">Finance & Accounting</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Operations">Operations</option>
                <option value="Sales & Customer Relations">Sales & Customer Relations</option>
                <option value="Technical & Systems">Technical & Systems</option>
                <option value="Custom">Custom Roles</option>
              </select>

              {canManageRoles && (
                <button
                  onClick={openCreateRole}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow flex items-center gap-1.5 shrink-0 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Role</span>
                </button>
              )}
            </div>
          </div>

          {/* Roles Table */}
          <div className="bg-[#141824] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#10131c] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                    <th className="py-3 px-4 font-bold">Role & Identifier</th>
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-4 font-bold">Description & Scope</th>
                    <th className="py-3 px-4 font-bold text-center">Assigned Staff</th>
                    <th className="py-3 px-4 font-bold text-center">Permissions</th>
                    <th className="py-3 px-4 font-bold text-center">Status</th>
                    {canManageRoles && <th className="py-3 px-4 font-bold text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredRoles.map((role) => {
                    const assignedUsers = users.filter((u) => u.role === role.id && u.active);
                    const permCount = role.permissions.length;
                    const totalPerms = PERMISSION_DEFINITIONS.length;
                    const isSystemRole = Boolean(role.isSystem);

                    return (
                      <tr key={role.id} className="hover:bg-slate-800/40 transition">
                        {/* Name & Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${role.colorBadge}`}>
                              {role.name}
                            </span>
                            {isSystemRole ? (
                              <span
                                title="Protected system role template"
                                className="text-[9px] bg-slate-800 text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded font-mono"
                              >
                                SYSTEM
                              </span>
                            ) : (
                              <span
                                title="Custom created role"
                                className="text-[9px] bg-purple-950/60 text-purple-300 border border-purple-800/40 px-1.5 py-0.5 rounded font-mono"
                              >
                                CUSTOM
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-1">ID: {role.id}</div>
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-300">
                          <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700/60 text-[11px]">
                            {role.category}
                          </span>
                        </td>

                        {/* Description */}
                        <td className="py-3.5 px-4 max-w-xs text-slate-300 text-[11px] leading-relaxed">
                          {role.description}
                        </td>

                        {/* Assigned Staff */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center px-2 py-1 rounded-full text-[11px] font-bold font-mono ${
                              assignedUsers.length > 0
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                                : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {assignedUsers.length} active
                          </span>
                        </td>

                        {/* Permissions Count */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="font-mono text-xs font-bold text-amber-300">
                            {permCount} / {totalPerms}
                          </div>
                          <div className="w-20 bg-slate-800 h-1.5 rounded-full mx-auto mt-1 overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-amber-500 to-[#d4af37] h-full"
                              style={{ width: `${(permCount / totalPerms) * 100}%` }}
                            />
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              role.active
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                : 'bg-slate-800 text-slate-500 border border-slate-700'
                            }`}
                          >
                            {role.active ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>

                        {/* Actions */}
                        {canManageRoles && (
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Edit */}
                              <button
                                onClick={() => openEditRole(role)}
                                className="p-1.5 text-slate-400 hover:text-[#f5cf58] bg-slate-800 rounded hover:bg-slate-700 transition"
                                title="Edit Role & Permissions Matrix"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                              </button>

                              {/* Duplicate as Template */}
                              <button
                                onClick={() => handleDuplicateRole(role)}
                                className="p-1.5 text-slate-400 hover:text-cyan-400 bg-slate-800 rounded hover:bg-slate-700 transition"
                                title="Duplicate Role as New Template"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>

                              {/* Toggle Active (Protected for Admin) */}
                              {role.id !== 'admin' && (
                                <button
                                  onClick={() => handleToggleRoleActive(role)}
                                  className={`p-1.5 rounded transition ${
                                    role.active
                                      ? 'text-slate-400 hover:text-amber-400 bg-slate-800 hover:bg-amber-950/40'
                                      : 'text-slate-500 hover:text-emerald-400 bg-slate-800 hover:bg-emerald-950/40'
                                  }`}
                                  title={role.active ? 'Deactivate Role' : 'Activate Role'}
                                >
                                  {role.active ? <Lock className="w-3.5 h-3.5" /> : <Key className="w-3.5 h-3.5" />}
                                </button>
                              )}

                              {/* Delete (Only Custom Roles with 0 staff) */}
                              {!isSystemRole && (
                                <button
                                  onClick={() => setRoleToDelete(role)}
                                  disabled={assignedUsers.length > 0}
                                  className={`p-1.5 rounded transition ${
                                    assignedUsers.length > 0
                                      ? 'text-slate-600 bg-slate-800/40 cursor-not-allowed'
                                      : 'text-slate-400 hover:text-red-400 bg-slate-800 hover:bg-red-950/40'
                                  }`}
                                  title={
                                    assignedUsers.length > 0
                                      ? 'Cannot delete role with assigned staff'
                                      : 'Delete Custom Role'
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: Immutable Security Audit Logs                         */}
      {/* ============================================================ */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search audit trail by user, action, details, or record ID..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={auditCategory}
                onChange={(e) => setAuditCategory(e.target.value)}
                className="bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
              >
                <option value="all">All Audit Categories</option>
                <option value="SETTINGS">Company Settings</option>
                <option value="RECEIPT">Receipt Operations</option>
                <option value="PAYMENT">Payments & Deposits</option>
                <option value="TRANSACTION">Transactions</option>
                <option value="CUSTOMER">Customer Records</option>
                <option value="AUTH">Authentication & Users</option>
                <option value="DELIVERY">Client Deliveries</option>
                <option value="AUDIT">Audit Compliance</option>
              </select>

              {currentUser.role === 'admin' && (
                <button
                  onClick={() => setIsRetentionModalOpen(true)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-[#f5cf58] border border-[#d4af37]/40 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                  title="Enforce administrative retention compliance"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Retention Compliance</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-[#141824] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#10131c] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                    <th className="py-3 px-4 font-bold">Timestamp</th>
                    <th className="py-3 px-4 font-bold">Operator User</th>
                    <th className="py-3 px-4 font-bold">Category & Action</th>
                    <th className="py-3 px-4 font-bold">Audit Verification Details</th>
                    {currentUser.role === 'admin' && (
                      <th className="py-3 px-4 font-bold text-center">Controls</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {formatGhanaDateTime(log.createdAt)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-200">{log.userName}</div>
                        <span className="text-[10px] uppercase font-semibold text-amber-400/90">
                          {getRoleDisplayName(log.userRole)}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          {log.action}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-0.5">{log.category}</div>
                      </td>

                      <td className="py-3 px-4 text-slate-300 max-w-md">
                        <div className="leading-relaxed">{log.details}</div>
                        {log.recordId && (
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                            Record ID: {log.recordId}
                          </div>
                        )}
                        {log.annotation && (
                          <div className="mt-1.5 p-2 bg-[#1b2233] border-l-2 border-[#d4af37] rounded text-[11px] text-amber-200">
                            <span className="font-bold text-[#f5cf58]">Admin Note:</span> {log.annotation}
                            <span className="block text-[9px] text-slate-400 mt-0.5">
                              Tag: {log.retentionTag || 'Standard Retention'} • By: {log.annotatedBy || 'Administrator'}
                              {log.annotatedAt ? ` on ${formatGhanaDateTime(log.annotatedAt)}` : ''}
                            </span>
                          </div>
                        )}
                      </td>

                      {currentUser.role === 'admin' && (
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <button
                            onClick={() => {
                              setLogToAnnotate(log);
                              setAnnotationNote(log.annotation || '');
                              setAnnotationRetentionTag(log.retentionTag || 'Standard Retention');
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#f5cf58] bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="Annotate audit log for statutory compliance"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 1: Role Creation & Granular Permission Matrix          */}
      {/* ============================================================ */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl bg-[#121620] border border-[#d4af37]/40 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#d4af37]/10 border border-[#d4af37]/40 flex items-center justify-center text-[#f5cf58]">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-slate-100">
                    {editingRole ? `Edit Role: ${editingRole.name}` : 'Create New System Role'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Configure role profile metadata and the 10-category granular permission matrix
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsRoleModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveRole} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
                {roleFormError && (
                  <div className="p-3 bg-red-950/80 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{roleFormError}</span>
                  </div>
                )}

                {/* Role Profile Metadata */}
                <div className="bg-[#161c2b] p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider text-[#d4af37]">
                    Role Profile Specifications
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-slate-300 block mb-1">Role Title *</label>
                      <input
                        type="text"
                        required
                        disabled={editingRole?.id === 'admin'}
                        placeholder="e.g. General Secretary, Deputy Accountant, Branch Manager"
                        value={roleFormName}
                        onChange={(e) => setRoleFormName(e.target.value)}
                        className="w-full bg-[#10131c] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37] disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-300 block mb-1">Corporate Department / Category</label>
                      <select
                        value={roleFormCategory}
                        onChange={(e) => setRoleFormCategory(e.target.value)}
                        className="w-full bg-[#10131c] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                      >
                        <option value="Executive & Governance">Executive & Governance</option>
                        <option value="Administration">Administration</option>
                        <option value="Finance & Accounting">Finance & Accounting</option>
                        <option value="Human Resources">Human Resources</option>
                        <option value="Operations">Operations</option>
                        <option value="Sales & Customer Relations">Sales & Customer Relations</option>
                        <option value="Technical & Systems">Technical & Systems</option>
                        <option value="Custom">Custom Department</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-300 block mb-1">Role Scope & Responsibilities</label>
                    <textarea
                      rows={2}
                      placeholder="Outline operational duties, authorization bounds, and reporting responsibilities..."
                      value={roleFormDesc}
                      onChange={(e) => setRoleFormDesc(e.target.value)}
                      className="w-full bg-[#10131c] border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>

                  {/* Badge Style Selector */}
                  <div>
                    <label className="font-semibold text-slate-300 block mb-1.5">Visual Identity Badge Style</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'Royal Gold', style: 'bg-[#d4af37]/20 text-[#f5cf58] border-[#d4af37]/40' },
                        { label: 'Blue Executive', style: 'bg-blue-950/60 text-blue-300 border-blue-800/50' },
                        { label: 'Purple Admin', style: 'bg-purple-950/60 text-purple-300 border-purple-800/50' },
                        { label: 'Emerald Finance', style: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50' },
                        { label: 'Teal HR', style: 'bg-teal-950/60 text-teal-300 border-teal-800/50' },
                        { label: 'Orange Operations', style: 'bg-orange-950/60 text-orange-300 border-orange-800/50' },
                        { label: 'Amber Sales', style: 'bg-amber-950/60 text-amber-300 border-amber-800/50' },
                        { label: 'Cyan Tech', style: 'bg-cyan-950/60 text-cyan-300 border-cyan-800/50' },
                        { label: 'Rose Audit', style: 'bg-rose-950/60 text-rose-300 border-rose-800/50' },
                        { label: 'Charcoal Staff', style: 'bg-slate-800 text-slate-300 border-slate-700' },
                      ].map((b) => (
                        <button
                          key={b.label}
                          type="button"
                          onClick={() => setRoleFormBadge(b.style)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition cursor-pointer ${b.style} ${
                            roleFormBadge === b.style ? 'ring-2 ring-white shadow-md' : 'opacity-70 hover:opacity-100'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 10-Category Permission Matrix */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div>
                      <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                        <Key className="w-4 h-4 text-[#d4af37]" />
                        <span>Permission Matrix (10 Security Categories)</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Selected: <strong className="text-amber-300 font-mono">{roleFormPermissions.length}</strong> of{' '}
                        {PERMISSION_DEFINITIONS.length} permissions active
                      </p>
                    </div>

                    {editingRole?.id !== 'admin' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={selectAllPermissions}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] font-medium"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={clearAllPermissions}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded text-[11px] font-medium"
                        >
                          Clear All
                        </button>
                      </div>
                    )}
                  </div>

                  {editingRole?.id === 'admin' && (
                    <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl text-amber-200 text-xs flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        The <strong>Administrator</strong> role possesses permanent unrestricted privileges across all 10 security categories.
                      </span>
                    </div>
                  )}

                  {/* Category Groups */}
                  <div className="space-y-3">
                    {permissionCategories.map((category) => {
                      const perms = getPermissionsByCategory(category);
                      const catPermIds = perms.map((p) => p.id);
                      const allCatSelected = catPermIds.every((id) => roleFormPermissions.includes(id));
                      const someCatSelected =
                        catPermIds.some((id) => roleFormPermissions.includes(id)) && !allCatSelected;
                      const isExpanded = expandedCategories[category] !== false;

                      return (
                        <div
                          key={category}
                          className="bg-[#141824] border border-slate-800/90 rounded-xl overflow-hidden transition"
                        >
                          {/* Category Header */}
                          <div className="p-3 bg-[#181e2b] flex items-center justify-between border-b border-slate-800/70">
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                disabled={editingRole?.id === 'admin'}
                                onClick={() => toggleCategoryPermissions(category)}
                                className="text-slate-400 hover:text-white transition disabled:opacity-40"
                              >
                                {allCatSelected ? (
                                  <CheckSquare className="w-4 h-4 text-[#d4af37]" />
                                ) : someCatSelected ? (
                                  <div className="w-4 h-4 bg-[#d4af37]/30 border border-[#d4af37] rounded flex items-center justify-center">
                                    <div className="w-2 h-0.5 bg-[#d4af37]" />
                                  </div>
                                ) : (
                                  <Square className="w-4 h-4 text-slate-600" />
                                )}
                              </button>
                              <span className="font-bold text-xs text-slate-200">{getCategoryLabel(category)}</span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                ({catPermIds.filter((id) => roleFormPermissions.includes(id)).length}/{perms.length})
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCategories((prev) => ({ ...prev, [category]: !isExpanded }))
                              }
                              className="text-slate-400 hover:text-white p-1"
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          {/* Category Permission Items */}
                          {isExpanded && (
                            <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-[#121622]">
                              {perms.map((p) => {
                                const isChecked = roleFormPermissions.includes(p.id);
                                return (
                                  <label
                                    key={p.id}
                                    className={`flex items-start gap-2.5 p-2 rounded-lg border transition cursor-pointer ${
                                      isChecked
                                        ? 'bg-[#182030] border-amber-500/30 text-slate-100'
                                        : 'bg-[#10131c] border-slate-800/80 text-slate-400 hover:text-slate-300'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={editingRole?.id === 'admin'}
                                      checked={isChecked}
                                      onChange={() => togglePermission(p.id)}
                                      className="mt-0.5 rounded border-slate-700 bg-slate-900 text-[#d4af37] focus:ring-0"
                                    />
                                    <div className="space-y-0.5 flex-1">
                                      <div className="font-semibold text-[11px] flex items-center justify-between">
                                        <span className={isChecked ? 'text-amber-300' : 'text-slate-300'}>
                                          {p.label}
                                        </span>
                                        <code className="text-[9px] text-slate-500 font-mono">{p.id}</code>
                                      </div>
                                      <p className="text-[10px] text-slate-400 leading-normal">{p.description}</p>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-800 bg-[#0e121a] flex items-center justify-between shrink-0">
                <span className="text-[11px] text-slate-500 font-mono">
                  {editingRole ? `Editing ID: ${editingRole.id}` : 'Creating new dynamic role template'}
                </span>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsRoleModalOpen(false)}
                    className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingRole}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                  >
                    {isSavingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    <span>{editingRole ? 'Save Changes' : 'Create Role'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: Add / Edit Staff Account (Dynamic Roles Selector)   */}
      {/* ============================================================ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-[#121620] border border-[#d4af37]/40 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#d4af37]" />
                <span>{editingUser ? 'Edit Staff Account' : 'Provision Staff Account'}</span>
              </span>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} autoComplete="off" className="p-5 space-y-4 text-xs overflow-y-auto">
              {formError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Staff Full Name *</label>
                <input
                  type="text"
                  name="staff_full_name"
                  autoComplete="off"
                  required
                  placeholder="Enter staff member full name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Staff Email Address *</label>
                <input
                  type="email"
                  name="staff_email_manual"
                  autoComplete="off"
                  required
                  placeholder="Enter staff member's real email address"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  {editingUser
                    ? 'Updating this email saves the staff profile and synchronizes their login email.'
                    : 'Enter the exact staff email address used for system access and onboarding.'}
                </p>
              </div>

              {/* Dynamic Role Selector Supporting All 15 Templates + Custom */}
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Assigned System Role & Permissions *
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                >
                  {roles
                    .filter((r) => (r.active || r.id === formRole) && (currentUser.role === 'admin' || r.id !== 'admin' || r.id === formRole))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.category} ({r.permissions.length} perms)
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Selected role dictates access across receipts, financial ledgers, customer operations, and reports.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+233 24 000 0000"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Department</label>
                  <input
                    type="text"
                    placeholder="e.g. Finance & Accounting"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              {!editingUser && (
                <div className="space-y-3 pt-1">
                  <label className="font-semibold text-slate-300 block">
                    Login Credential Provisioning
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'password', label: 'Set Password' },
                      { id: 'invite', label: 'Email Invite' },
                      { id: 'later', label: 'Profile Only' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormAuthMode(opt.id as 'password' | 'invite' | 'later')}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                          formAuthMode === opt.id
                            ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f5cf58]'
                            : 'bg-[#181e2b] border-slate-700 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {formAuthMode === 'password' && (
                    <div>
                      <label className="font-semibold text-slate-300 block mb-1">
                        Initial Sign-In Password *
                      </label>
                      <PasswordInput
                        required
                        minLength={8}
                        placeholder="Minimum 8 chars with letters & numbers"
                        value={formPassword}
                        onChange={(e) => setFormPassword(e.target.value)}
                      />
                    </div>
                  )}

                  {formAuthMode === 'invite' && (
                    <div className="p-3 bg-[#181e2b] border border-slate-700 rounded-lg text-slate-300 text-[11px] leading-relaxed">
                      Sends an official Supabase onboarding email to{' '}
                      <span className="font-mono text-[#f5cf58]">{formEmail || 'this staff member'}</span>{' '}
                      so they can set their own password securely.
                    </div>
                  )}

                  {formAuthMode === 'later' && (
                    <div className="p-3 bg-[#181e2b] border border-slate-700 rounded-lg text-slate-400 text-[11px] leading-relaxed">
                      Creates the staff profile now; login credentials can be provisioned later from the staff directory.
                    </div>
                  )}
                </div>
              )}

              {editingUser && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="userActive"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-[#d4af37]"
                  />
                  <label htmlFor="userActive" className="text-slate-300 font-medium">
                    Account is active and authorized
                  </label>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>{editingUser ? 'Save Changes' : 'Provision Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: Delete Role Confirmation                            */}
      {/* ============================================================ */}
      {roleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-red-500/40 rounded-xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-red-400 font-bold text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>Delete Custom Role?</span>
              </div>
              <button
                onClick={() => setRoleToDelete(null)}
                disabled={isDeletingRole}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete custom role{' '}
              <strong className="text-white">"{roleToDelete.name}"</strong>?
            </p>

            <div className="p-3 bg-[#181e2b] rounded-lg border border-slate-700/60 text-xs space-y-1">
              <div>
                <span className="text-slate-400">Department:</span>{' '}
                <span className="text-slate-200">{roleToDelete.category}</span>
              </div>
              <div>
                <span className="text-slate-400">Granted Permissions:</span>{' '}
                <span className="text-amber-300 font-mono font-bold">
                  {roleToDelete.permissions.length} active
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setRoleToDelete(null)}
                disabled={isDeletingRole}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRole}
                disabled={isDeletingRole}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg transition disabled:opacity-50"
              >
                {isDeletingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Permanently Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 4: Delete Staff Member Confirmation                    */}
      {/* ============================================================ */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-red-500/40 rounded-xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-red-400 font-bold text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>Delete Staff Member?</span>
              </div>
              <button
                onClick={() => {
                  setUserToDelete(null);
                  setDeleteError(null);
                }}
                disabled={isDeleting}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently remove this staff member's access to the application? This action will prevent the staff member from signing in.
            </p>

            <div className="p-3 bg-[#181e2b] rounded-lg border border-slate-700/60 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Staff Name:</span>
                <span className="font-bold text-slate-100">{userToDelete.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Email Address:</span>
                <span className="font-mono text-slate-200">{userToDelete.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Assigned Role:</span>
                <span className="font-semibold uppercase text-amber-300">{getRoleDisplayName(userToDelete.role)}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 italic">
              * Historical receipts, transactions, payments, and audit trail records associated with this staff member will remain completely preserved.
            </div>

            {deleteError && (
              <div className="p-2.5 bg-red-950/70 border border-red-500/40 rounded text-red-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setUserToDelete(null);
                  setDeleteError(null);
                }}
                disabled={isDeleting}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStaff}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg transition disabled:opacity-50"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Permanently Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 5: Annotate Audit Record Modal                         */}
      {/* ============================================================ */}
      {logToAnnotate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-[#121620] border border-[#d4af37]/40 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#d4af37]" />
                <span>Annotate Security Audit Record</span>
              </span>
              <button
                onClick={() => setLogToAnnotate(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAnnotation} className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="p-3 bg-[#181e2b] rounded-lg border border-slate-700/60 space-y-1 text-slate-300">
                <div>
                  <span className="text-slate-400">Action:</span>{' '}
                  <span className="font-mono text-amber-300 font-bold">{logToAnnotate.action}</span>
                </div>
                <div>
                  <span className="text-slate-400">Operator:</span>{' '}
                  <span className="text-slate-200">{logToAnnotate.userName}</span>
                </div>
                <div>
                  <span className="text-slate-400">Original Details:</span>{' '}
                  <span className="text-slate-300">{logToAnnotate.details}</span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Administrative Note / Verification Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Verified against banking statement, compliance approved by Founder Dennis Amponsah..."
                  value={annotationNote}
                  onChange={(e) => setAnnotationNote(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Retention Compliance Tag</label>
                <select
                  value={annotationRetentionTag}
                  onChange={(e) => setAnnotationRetentionTag(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                >
                  <option value="Standard Retention">Standard 7-Year Statutory Retention</option>
                  <option value="Permanent Compliance Archive">Permanent Compliance Archive</option>
                  <option value="Tax & Audit Verified">Tax & Financial Audit Verified</option>
                  <option value="Executive Review Completed">Executive Review Completed</option>
                </select>
              </div>

              <div className="p-2.5 bg-blue-950/40 border border-blue-500/30 rounded-lg text-blue-200 text-[11px] leading-relaxed">
                <strong>Immutable Audit Trail Integrity:</strong> Adding this annotation records a new permanent event in the security audit trail. Original verification hashes and timestamps are permanently preserved.
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLogToAnnotate(null)}
                  disabled={isSavingAnnotation}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAnnotation}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isSavingAnnotation ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>Save Annotation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 6: Retention Compliance Modal                          */}
      {/* ============================================================ */}
      {isRetentionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-[#d4af37]/40 rounded-xl shadow-2xl flex flex-col my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#d4af37]" />
                <span>Audit Retention Compliance</span>
              </span>
              <button
                onClick={() => setIsRetentionModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyRetention} className="p-5 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">
                Apply corporate retention compliance to validate statutory archive integrity across all {auditLogs.length} historical audit entries.
              </p>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Retention Policy Standard</label>
                <select
                  value={retentionPolicyName}
                  onChange={(e) => setRetentionPolicyName(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                >
                  <option value="Standard 7-Year Statutory Audit Retention">
                    Standard 7-Year Statutory Audit Retention
                  </option>
                  <option value="Financial & Tax Compliance Archive">
                    Financial & Tax Compliance Archive
                  </option>
                  <option value="ISO & Enterprise Governance Policy">
                    ISO & Enterprise Governance Policy
                  </option>
                </select>
              </div>

              <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-emerald-200 text-xs">
                <strong>Integrity Guarantee:</strong> Retention enforcement seals existing log entries and logs an immutable timestamped event attributed to administrator <strong className="text-white">{currentUser.name}</strong>.
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsRetentionModalOpen(false)}
                  disabled={isApplyingRetention}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isApplyingRetention}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isApplyingRetention ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>Enforce Retention Policy</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 7: Provision / Update Staff Supabase Auth Login        */}
      {/* ============================================================ */}
      {userToProvision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-[#d4af37]/40 rounded-xl shadow-2xl flex flex-col my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100 flex items-center gap-2">
                <Key className="w-4 h-4 text-[#f5cf58]" />
                <span>
                  {userToProvision.hasAuthAccount
                    ? 'Update Staff Login Credentials'
                    : 'Provision Staff Login Account'}
                </span>
              </span>
              <button
                onClick={() => setUserToProvision(null)}
                disabled={isProvisioning}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProvisionAuthSubmit} className="p-5 space-y-4 text-xs">
              {provisionError && (
                <div className="p-3 bg-red-950/75 border border-red-500/50 rounded-lg text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{provisionError}</span>
                </div>
              )}

              <div className="p-3 bg-[#181e2b] rounded-lg border border-slate-700/60 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Staff Profile:</span>
                  <span className="font-bold text-slate-100">{userToProvision.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Login Email:</span>
                  <span className="font-mono text-slate-200">{userToProvision.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Assigned Role:</span>
                  <span className="font-semibold uppercase text-amber-300">
                    {getRoleDisplayName(userToProvision.role)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setProvisionMode('password')}
                  className={`px-3 py-2 rounded-lg font-semibold border transition cursor-pointer ${
                    provisionMode === 'password'
                      ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f5cf58]'
                      : 'bg-[#181e2b] border-slate-700 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  Set Initial Password
                </button>
                <button
                  type="button"
                  onClick={() => setProvisionMode('invite')}
                  className={`px-3 py-2 rounded-lg font-semibold border transition cursor-pointer ${
                    provisionMode === 'invite'
                      ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f5cf58]'
                      : 'bg-[#181e2b] border-slate-700 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  Send Email Invite
                </button>
              </div>

              {provisionMode === 'password' ? (
                <div className="space-y-3">
                  <div>
                    <label className="font-semibold text-slate-300 block mb-1">
                      New Login Password *
                    </label>
                    <PasswordInput
                      required
                      minLength={8}
                      value={provisionPassword}
                      onChange={(e) => setProvisionPassword(e.target.value)}
                      placeholder="Minimum 8 chars with letters & numbers"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-300 block mb-1">
                      Confirm Login Password *
                    </label>
                    <PasswordInput
                      required
                      minLength={8}
                      value={provisionConfirmPassword}
                      onChange={(e) => setProvisionConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-slate-900/70 border border-slate-700 rounded-lg text-slate-300 leading-relaxed">
                  Sends a secure Supabase password setup link to{' '}
                  <strong className="font-mono text-amber-300">{userToProvision.email}</strong> and
                  links its verified Auth ID to this profile.
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setUserToProvision(null)}
                  disabled={isProvisioning}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProvisioning}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isProvisioning ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  <span>
                    {provisionMode === 'password'
                      ? 'Save & Link Login'
                      : 'Send Invite & Link'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
