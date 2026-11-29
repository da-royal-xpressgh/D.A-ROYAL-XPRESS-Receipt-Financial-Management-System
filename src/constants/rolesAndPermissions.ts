import { PermissionDefinition, SystemRole } from '../types';

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // A. Dashboard
  {
    id: 'dashboard:view',
    category: 'dashboard',
    categoryLabel: 'A. Dashboard',
    label: 'View Dashboard',
    description: 'Access the operational executive overview and KPI metrics cards.',
  },
  {
    id: 'dashboard:financial_summaries',
    category: 'dashboard',
    categoryLabel: 'A. Dashboard',
    label: 'View Financial Summaries',
    description: 'Inspect total revenue, outstanding balances, collection rates, and receivables.',
  },
  {
    id: 'dashboard:business_performance',
    category: 'dashboard',
    categoryLabel: 'A. Dashboard',
    label: 'View Business Performance',
    description: 'Review order volume trends, popular services, and sales velocity.',
  },

  // B. Customer Management
  {
    id: 'customers:view',
    category: 'customers',
    categoryLabel: 'B. Customer Management',
    label: 'View Customers',
    description: 'Browse client directory, contact records, and profiles.',
  },
  {
    id: 'customers:create',
    category: 'customers',
    categoryLabel: 'B. Customer Management',
    label: 'Add Customers',
    description: 'Register new individual, corporate, student, or institutional clients.',
  },
  {
    id: 'customers:edit',
    category: 'customers',
    categoryLabel: 'B. Customer Management',
    label: 'Edit Customers',
    description: 'Update phone numbers, addresses, category tiers, and account notes.',
  },
  {
    id: 'customers:delete_archive',
    category: 'customers',
    categoryLabel: 'B. Customer Management',
    label: 'Archive or Delete Customers',
    description: 'Permanently remove zero-history accounts or safely archive historical clients.',
  },
  {
    id: 'customers:view_history',
    category: 'customers',
    categoryLabel: 'B. Customer Management',
    label: 'View Customer History',
    description: 'Access cumulative receipts, order history, and account ledger statements.',
  },

  // C. Receipts
  {
    id: 'receipts:view',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'View Receipts',
    description: 'Access the official digital receipt archive and individual documents.',
  },
  {
    id: 'receipts:create',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'Create Receipts',
    description: 'Issue official receipts upon payment confirmation.',
  },
  {
    id: 'receipts:edit',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'Edit Authorized Records',
    description: 'Modify authorized receipt notes, delivery details, or annotations.',
  },
  {
    id: 'receipts:print',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'Print Receipts',
    description: 'Send receipt documents to thermal, POS, or A4 desktop printers.',
  },
  {
    id: 'receipts:export',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'Export Receipts',
    description: 'Generate high-resolution PDF, JPEG, and PNG receipt files.',
  },
  {
    id: 'receipts:void',
    category: 'receipts',
    categoryLabel: 'C. Receipts',
    label: 'Void Receipts',
    description: 'Revoke and void erroneous receipts with mandatory audit reason.',
  },

  // D. Payments and Finance
  {
    id: 'finance:view_payments',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'View Payments',
    description: 'Inspect transaction payment history, instalment logs, and methods.',
  },
  {
    id: 'finance:record_payments',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'Record Payments',
    description: 'Log new cash, MoMo, bank wire, or credit payments against orders.',
  },
  {
    id: 'finance:view_balances',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'View Outstanding Balances',
    description: 'Audit uncollected balances and customer credit positions.',
  },
  {
    id: 'finance:view_reports',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'View Financial Reports',
    description: 'Access multi-currency profit/loss, gross revenue, and tax ledgers.',
  },
  {
    id: 'finance:process_refunds',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'Process Refunds',
    description: 'Execute approved financial disbursements and payment cancellations.',
  },
  {
    id: 'finance:approve_adjustments',
    category: 'finance',
    categoryLabel: 'D. Payments and Finance',
    label: 'Approve Financial Adjustments',
    description: 'Approve discounts, price overrides, tax waivers, or bad debt write-offs.',
  },

  // E. Transactions and Service Orders
  {
    id: 'transactions:view',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'View Transactions',
    description: 'Browse the transaction log, service orders, and product line items.',
  },
  {
    id: 'transactions:create',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'Create Transactions',
    description: 'Initiate new customer orders for training masterclasses, design, print, or framing.',
  },
  {
    id: 'transactions:edit',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'Edit Transactions',
    description: 'Update transaction quantities, items, descriptions, and custom specifications.',
  },
  {
    id: 'orders:manage',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'Manage Service Orders',
    description: 'Assign production personnel, set delivery timelines, and oversee fulfillment.',
  },
  {
    id: 'orders:update_status',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'Update Order Status',
    description: 'Transition order status (New, Confirmed, In Progress, Ready, Delivered, Cancelled).',
  },
  {
    id: 'transactions:archive',
    category: 'transactions',
    categoryLabel: 'E. Transactions & Service Orders',
    label: 'Archive Authorized Records',
    description: 'Archive completed orders or clear active queues with administrative logging.',
  },

  // F. Staff Management
  {
    id: 'staff:view',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'View Staff',
    description: 'View active team members, contact numbers, and assigned system roles.',
  },
  {
    id: 'staff:create',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'Add Staff',
    description: 'Onboard new staff operators and create internal credentials.',
  },
  {
    id: 'staff:edit',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'Edit Staff',
    description: 'Update staff names, contact information, phone numbers, and profile details.',
  },
  {
    id: 'staff:assign_roles',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'Assign Roles',
    description: 'Promote, reassign, or alter user system roles and authority.',
  },
  {
    id: 'staff:deactivate',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'Deactivate Staff',
    description: 'Suspend staff access or delete accounts with immutable audit tracking.',
  },
  {
    id: 'roles:manage_permissions',
    category: 'staff',
    categoryLabel: 'F. Staff Management',
    label: 'Manage Permissions & Roles',
    description: 'Create custom roles, edit permission matrices, and configure security roles.',
  },

  // G. Reports
  {
    id: 'reports:view',
    category: 'reports',
    categoryLabel: 'G. Reports',
    label: 'View Reports',
    description: 'Inspect business analytics, revenue breakdowns, and performance charts.',
  },
  {
    id: 'reports:generate',
    category: 'reports',
    categoryLabel: 'G. Reports',
    label: 'Generate Reports',
    description: 'Run date-filtered queries and custom analytics aggregations.',
  },
  {
    id: 'reports:export',
    category: 'reports',
    categoryLabel: 'G. Reports',
    label: 'Export Reports',
    description: 'Export structured CSV, PDF, and spreadsheet reports.',
  },
  {
    id: 'reports:print',
    category: 'reports',
    categoryLabel: 'G. Reports',
    label: 'Print Reports',
    description: 'Send formal financial statements and summary reports to printers.',
  },

  // H. Audit
  {
    id: 'audit:view_logs',
    category: 'audit',
    categoryLabel: 'H. Audit',
    label: 'View Audit Logs',
    description: 'Inspect the chronological system event log and user activity history.',
  },
  {
    id: 'audit:search_history',
    category: 'audit',
    categoryLabel: 'H. Audit',
    label: 'Search Audit History',
    description: 'Search security records by operator, action, category, or record ID.',
  },
  {
    id: 'audit:export_reports',
    category: 'audit',
    categoryLabel: 'H. Audit',
    label: 'Export Authorized Audit Reports',
    description: 'Export verified tamper-proof audit trails for external statutory inspection.',
  },

  // I. System Settings
  {
    id: 'settings:view',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'View Settings',
    description: 'Review company identity, corporate statements, and system configuration.',
  },
  {
    id: 'settings:edit_company',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'Edit Company Profile',
    description: 'Modify company address, founder title, phone numbers, and official logo.',
  },
  {
    id: 'settings:manage_currency',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'Manage Currency Settings',
    description: 'Configure supported currencies, exchange rates, and tax parameters.',
  },
  {
    id: 'settings:receipt_config',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'Manage Receipt Configuration',
    description: 'Update receipt prefixes, starting numbers, and terms of service.',
  },
  {
    id: 'settings:manage_integrations',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'Manage Integrations',
    description: 'Configure Gemini AI keys, cloud databases, and backup sync endpoints.',
  },
  {
    id: 'settings:manage_roles',
    category: 'settings',
    categoryLabel: 'I. System Settings',
    label: 'Manage System Roles',
    description: 'Full administrative authority to configure company-wide role profiles.',
  },

  // J. Installation Management
  {
    id: 'installers:view_versions',
    category: 'installers',
    categoryLabel: 'J. Installation Management',
    label: 'View Application Versions',
    description: 'Inspect installed client versions, packaging status, and platform links.',
  },
  {
    id: 'installers:manage_packages',
    category: 'installers',
    categoryLabel: 'J. Installation Management',
    label: 'Manage Installer Packages',
    description: 'Trigger package rebuilds, verify checksums, and update distribution bundles.',
  },
  {
    id: 'installers:publish_downloads',
    category: 'installers',
    categoryLabel: 'J. Installation Management',
    label: 'Publish Approved Downloads',
    description: 'Make official setup executables and ZIP packages active for client download.',
  },
];

// All permission IDs for quick lookup
export const ALL_PERMISSION_IDS = PERMISSION_DEFINITIONS.map((p) => p.id);

// 15 Standard Role Templates
export const DEFAULT_SYSTEM_ROLES: SystemRole[] = [
  // 1. Administrator
  {
    id: 'admin',
    name: 'Administrator',
    description: 'Highest administrative authority with unrestricted access to all modules, financial ledgers, settings, and staff security controls.',
    category: 'Executive & Governance',
    isSystem: true,
    active: true,
    permissions: ALL_PERMISSION_IDS,
    colorBadge: 'bg-[#d4af37]/20 text-[#f5cf58] border-[#d4af37]/40',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 2. Manager
  {
    id: 'manager',
    name: 'Manager',
    description: 'Operational business leadership with authority over orders, staff oversight, receipts, customer relations, and business reporting.',
    category: 'Executive & Governance',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:financial_summaries',
      'dashboard:business_performance',
      'customers:view',
      'customers:create',
      'customers:edit',
      'customers:view_history',
      'receipts:view',
      'receipts:create',
      'receipts:edit',
      'receipts:print',
      'receipts:export',
      'finance:view_payments',
      'finance:record_payments',
      'finance:view_balances',
      'finance:view_reports',
      'transactions:view',
      'transactions:create',
      'transactions:edit',
      'orders:manage',
      'orders:update_status',
      'staff:view',
      'reports:view',
      'reports:generate',
      'reports:export',
      'reports:print',
      'audit:view_logs',
      'audit:search_history',
      'settings:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-blue-950/60 text-blue-300 border-blue-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 3. Staff
  {
    id: 'staff',
    name: 'Staff',
    description: 'Standard front-office operator responsible for order entry, customer intake, payment collection, and receipt printing.',
    category: 'Operations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'customers:view',
      'customers:create',
      'customers:view_history',
      'receipts:view',
      'receipts:create',
      'receipts:print',
      'receipts:export',
      'finance:view_payments',
      'finance:record_payments',
      'finance:view_balances',
      'transactions:view',
      'transactions:create',
      'orders:update_status',
      'reports:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-slate-800 text-slate-300 border-slate-700',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 4. General Secretary
  {
    id: 'general_secretary',
    name: 'General Secretary',
    description: 'Corporate administrative and executive coordination. Oversees official correspondence, schedules service orders, prepares reports, and coordinates staff activities without unrestricted financial or system security rights.',
    category: 'Administration',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:business_performance',
      'customers:view',
      'customers:create',
      'customers:edit',
      'customers:view_history',
      'receipts:view',
      'receipts:print',
      'receipts:export',
      'finance:view_payments',
      'finance:view_balances',
      'transactions:view',
      'orders:manage',
      'orders:update_status',
      'staff:view',
      'reports:view',
      'reports:generate',
      'reports:export',
      'reports:print',
      'audit:view_logs',
      'audit:search_history',
      'settings:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-purple-950/60 text-purple-300 border-purple-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 5. Finance Officer / Accountant
  {
    id: 'finance_officer',
    name: 'Finance Officer / Accountant',
    description: 'Fiscal controller managing bank deposits, instalment ledgers, multi-currency reporting, refunds, and financial adjustments.',
    category: 'Finance & Accounting',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:financial_summaries',
      'dashboard:business_performance',
      'customers:view',
      'customers:view_history',
      'receipts:view',
      'receipts:create',
      'receipts:print',
      'receipts:export',
      'receipts:void',
      'finance:view_payments',
      'finance:record_payments',
      'finance:view_balances',
      'finance:view_reports',
      'finance:process_refunds',
      'finance:approve_adjustments',
      'transactions:view',
      'reports:view',
      'reports:generate',
      'reports:export',
      'reports:print',
      'audit:view_logs',
      'audit:search_history',
      'settings:view',
      'settings:manage_currency',
      'installers:view_versions',
    ],
    colorBadge: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 6. Human Resource Manager
  {
    id: 'hr_manager',
    name: 'Human Resource Manager',
    description: 'Oversees staff personnel records, team onboarding, role allocations, and attendance compliance without direct financial access.',
    category: 'Human Resources',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'staff:view',
      'staff:create',
      'staff:edit',
      'staff:assign_roles',
      'staff:deactivate',
      'reports:view',
      'audit:view_logs',
      'audit:search_history',
      'settings:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-teal-950/60 text-teal-300 border-teal-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 7. Operations Manager
  {
    id: 'operations_manager',
    name: 'Operations Manager',
    description: 'Manages production workflows, client delivery logistics, framing/printing fulfillment, and workshop team dispatch.',
    category: 'Operations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:business_performance',
      'customers:view',
      'customers:view_history',
      'receipts:view',
      'receipts:print',
      'transactions:view',
      'transactions:create',
      'transactions:edit',
      'orders:manage',
      'orders:update_status',
      'transactions:archive',
      'staff:view',
      'reports:view',
      'reports:generate',
      'reports:export',
      'audit:view_logs',
      'installers:view_versions',
    ],
    colorBadge: 'bg-orange-950/60 text-orange-300 border-orange-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 8. Sales & Marketing Officer
  {
    id: 'sales_marketing_officer',
    name: 'Sales & Marketing Officer',
    description: 'Focuses on client prospect conversion, training student registration, creative quotes, and customer engagement.',
    category: 'Sales & Customer Relations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:business_performance',
      'customers:view',
      'customers:create',
      'customers:edit',
      'customers:view_history',
      'receipts:view',
      'receipts:create',
      'receipts:print',
      'finance:view_balances',
      'finance:record_payments',
      'transactions:view',
      'transactions:create',
      'reports:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-amber-950/60 text-amber-300 border-amber-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 9. Customer Service Officer
  {
    id: 'customer_service_officer',
    name: 'Customer Service Officer',
    description: 'Client front desk liaison, phone inquiries, order status tracking, and satisfaction follow-ups.',
    category: 'Sales & Customer Relations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'customers:view',
      'customers:create',
      'customers:edit',
      'customers:view_history',
      'receipts:view',
      'receipts:print',
      'transactions:view',
      'orders:update_status',
      'installers:view_versions',
    ],
    colorBadge: 'bg-sky-950/60 text-sky-300 border-sky-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 10. IT / System Administrator
  {
    id: 'it_system_admin',
    name: 'IT / System Administrator',
    description: 'Maintains technical server stability, desktop installer packages, network endpoints, and system security integrity.',
    category: 'Technical & Systems',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'staff:view',
      'staff:edit',
      'audit:view_logs',
      'audit:search_history',
      'audit:export_reports',
      'settings:view',
      'settings:manage_integrations',
      'settings:receipt_config',
      'installers:view_versions',
      'installers:manage_packages',
      'installers:publish_downloads',
    ],
    colorBadge: 'bg-cyan-950/60 text-cyan-300 border-cyan-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 11. Project Manager
  {
    id: 'project_manager',
    name: 'Project Manager',
    description: 'Oversees software, mobile app, and bespoke branding deliverables, milestone timelines, and client project fulfillment.',
    category: 'Operations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:business_performance',
      'customers:view',
      'customers:view_history',
      'receipts:view',
      'transactions:view',
      'orders:manage',
      'orders:update_status',
      'reports:view',
      'reports:generate',
      'installers:view_versions',
    ],
    colorBadge: 'bg-indigo-950/60 text-indigo-300 border-indigo-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 12. Records Officer
  {
    id: 'records_officer',
    name: 'Records Officer',
    description: 'Maintains institutional documentation, physical archives, customer files, and statutory record preservation.',
    category: 'Administration',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'customers:view',
      'customers:view_history',
      'receipts:view',
      'receipts:print',
      'receipts:export',
      'transactions:view',
      'transactions:archive',
      'reports:view',
      'reports:export',
      'reports:print',
      'audit:view_logs',
      'audit:search_history',
      'installers:view_versions',
    ],
    colorBadge: 'bg-stone-950/60 text-stone-300 border-stone-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 13. Internal Auditor
  {
    id: 'internal_auditor',
    name: 'Internal Auditor',
    description: 'Independent inspection of financial transactions, payments, operational logs, and system audit trails with strict read-only review rights.',
    category: 'Executive & Governance',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:financial_summaries',
      'dashboard:business_performance',
      'customers:view',
      'customers:view_history',
      'receipts:view',
      'receipts:export',
      'finance:view_payments',
      'finance:view_balances',
      'finance:view_reports',
      'transactions:view',
      'staff:view',
      'reports:view',
      'reports:export',
      'audit:view_logs',
      'audit:search_history',
      'audit:export_reports',
      'settings:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-rose-950/60 text-rose-300 border-rose-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 14. Supervisor
  {
    id: 'supervisor',
    name: 'Supervisor',
    description: 'Floor supervision for printing, laser cutting, and mounting workshops with frontline order tracking.',
    category: 'Operations',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'dashboard:business_performance',
      'customers:view',
      'customers:create',
      'customers:edit',
      'customers:view_history',
      'receipts:view',
      'receipts:create',
      'receipts:print',
      'receipts:export',
      'transactions:view',
      'transactions:create',
      'transactions:edit',
      'orders:update_status',
      'staff:view',
      'reports:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-yellow-950/60 text-yellow-300 border-yellow-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },

  // 15. Receptionist / Front Desk Officer
  {
    id: 'receptionist',
    name: 'Receptionist / Front Desk Officer',
    description: 'First point of customer contact, greeting visitors, customer registration, and basic receipt reprints.',
    category: 'Administration',
    isSystem: true,
    active: true,
    permissions: [
      'dashboard:view',
      'customers:view',
      'customers:create',
      'receipts:view',
      'receipts:print',
      'transactions:view',
      'installers:view_versions',
    ],
    colorBadge: 'bg-pink-950/60 text-pink-300 border-pink-800/50',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

/**
 * Checks whether a given user possesses a specific permission.
 * - Administrators have universal access.
 * - If the user has explicit `customPermissions`, that is checked.
 * - Otherwise, permissions are resolved via their assigned `role`.
 */
export function userHasPermission(
  user: { role?: string; customPermissions?: string[] } | null | undefined,
  permissionId: string,
  rolesList: SystemRole[] = DEFAULT_SYSTEM_ROLES
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;

  if (Array.isArray(user.customPermissions) && user.customPermissions.length > 0) {
    if (user.customPermissions.includes(permissionId)) return true;
  }

  const roleObj = rolesList.find((r) => r.id === user.role);
  if (!roleObj) {
    // Fallback for basic roles
    if (user.role === 'manager') {
      const mgr = DEFAULT_SYSTEM_ROLES.find((r) => r.id === 'manager');
      return mgr?.permissions.includes(permissionId) || false;
    }
    if (user.role === 'staff') {
      const stf = DEFAULT_SYSTEM_ROLES.find((r) => r.id === 'staff');
      return stf?.permissions.includes(permissionId) || false;
    }
    return false;
  }

  if (!roleObj.active) return false;
  return roleObj.permissions.includes(permissionId);
}
