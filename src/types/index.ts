export type StandardRoleKey =
  | 'admin'
  | 'manager'
  | 'staff'
  | 'general_secretary'
  | 'finance_officer'
  | 'hr_manager'
  | 'operations_manager'
  | 'sales_marketing_officer'
  | 'customer_service_officer'
  | 'it_system_admin'
  | 'project_manager'
  | 'records_officer'
  | 'internal_auditor'
  | 'supervisor'
  | 'receptionist';

export type UserRole = StandardRoleKey | string;

export type PermissionCategoryKey =
  | 'dashboard'
  | 'customers'
  | 'receipts'
  | 'finance'
  | 'transactions'
  | 'staff'
  | 'reports'
  | 'audit'
  | 'settings'
  | 'installers';

export interface PermissionDefinition {
  id: string;
  category: PermissionCategoryKey;
  categoryLabel: string;
  label: string;
  description: string;
}

export interface SystemRole {
  id: string;
  name: string;
  description: string;
  category: string;
  isSystem: boolean;
  active: boolean;
  permissions: string[];
  colorBadge: string;
  assignedCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  department?: string;
  avatar?: string;
  active: boolean;
  hasAuthAccount?: boolean;
  customPermissions?: string[];
  createdAt: string;
}

export interface StaffAccessRequest {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  department?: string;
  requestedRole: string;
  notes?: string;
  status: 'pending' | 'approved' | 'declined';
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  motto: string;
  corporateStatement: string;
  brandStatement: string;
  location: string;
  address: string;
  website: string;
  email: string;
  phoneNumbers: string[];
  founder: string;
  logoUrl: string;
  logoIsCustom: boolean;
  supportedCurrencies: string[];
  exchangeRates: Record<string, number>; // relative to base GHS or configured
  receiptPrefix: string;
  receiptNumberSequence: number;
  receiptTerms: string;
  defaultCurrency: string;
  taxRatePercent: number;
  signatureTitle: string;
  signatureImage?: string;
}

export type ServiceCategory =
  | 'AI and Technology Training'
  | 'Mobile App Development'
  | 'Graphic Design and Branding'
  | 'Printing Services'
  | 'Plaques and Framing'
  | 'Web Development and Digital Solutions'
  | 'Custom Services';

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  unitPrice: number;
  currency: string;
  unit: string;
  costPrice?: number;
  active: boolean;
  createdAt: string;
}

export type CustomerCategory = 'Corporate' | 'Individual' | 'Training Student' | 'Institutional';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  category: CustomerCategory;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  // Computed aggregates
  totalPurchases?: number;
  totalPaid?: number;
  outstandingBalance?: number;
  transactionsCount?: number;
  receiptsCount?: number;
  isArchived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
}

export interface TransactionItem {
  id: string;
  productId?: string;
  name: string;
  description: string;
  category: ServiceCategory;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid' | 'Refunded' | 'Voided';

export type OrderStatus =
  | 'New'
  | 'Confirmed'
  | 'In Progress'
  | 'Awaiting Customer'
  | 'Completed'
  | 'Delivered'
  | 'Cancelled';

export interface Transaction {
  id: string;
  reference: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  currency: string;
  items: TransactionItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  transactionDate?: string;
  customerAddress?: string;
  notes?: string;
  staffId: string;
  staffName: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'Cash' | 'Mobile Money' | 'Bank Transfer' | 'Card' | 'Other';

export type PaymentType = 'Full Payment' | 'Deposit' | 'Instalment' | 'Balance Payment' | 'Refund';

export interface Payment {
  id: string;
  transactionId: string;
  transactionReference: string;
  customerId: string;
  customerName: string;
  receiptId?: string | null;
  receiptNumber?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  referenceNote?: string;
  staffId: string;
  staffName: string;
  createdAt: string;
}

export interface ReceiptSnapshot {
  company: {
    companyName: string;
    tagline: string;
    motto: string;
    corporateStatement: string;
    brandStatement: string;
    location: string;
    address: string;
    website: string;
    email: string;
    phoneNumbers: string[];
    founder: string;
    logoUrl: string;
    signatureTitle: string;
    signatureImage?: string;
    terms?: string;
    receiptTerms?: string;
  };
  customer: {
    id: string;
    name: string;
    phone: string;
    email: string;
    address: string;
  };
  transaction: {
    reference: string;
    items: TransactionItem[];
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    grandTotal: number;
    currency: string;
    orderStatus: OrderStatus;
    transactionDate?: string;
  };
  payment: {
    paymentId: string;
    amountPaidThisReceipt: number;
    cumulativePaid: number;
    previousPaid: number;
    remainingBalance: number;
    paymentMethod: PaymentMethod;
    paymentType: PaymentType;
    paymentStatus: PaymentStatus;
  };
  totals?: {
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
    amountPaidSoFar: number;
    balanceDue: number;
  };
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  transactionId: string;
  paymentId: string;
  amount?: number;
  currency?: string;
  balanceRemaining?: number;
  issueDate?: string;
  staffId: string;
  staffName: string;
  snapshot: ReceiptSnapshot;
  notes?: string;
  status: PaymentStatus;
  voidReason?: string;
  voidedAt?: string;
  voidedBy?: string;
  clearedFromView?: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  createdAt: string;
}

export type DeliveryChannel = 'Email' | 'WhatsApp' | 'Manual Download';
export type ExportFormat = 'PDF' | 'JPEG' | 'PNG';
export type DeliveryStatus = 'Pending' | 'Prepared' | 'Sent' | 'Delivered' | 'Failed';

export interface DeliveryLog {
  id: string;
  receiptNumber: string;
  receiptId: string;
  customerId: string;
  customerName: string;
  recipientContact: string;
  channel: DeliveryChannel;
  exportFormat: ExportFormat;
  status: DeliveryStatus;
  messageText: string;
  providerDetails?: string;
  staffId: string;
  staffName: string;
  createdAt: string;
}

export type AuditCategory =
  | 'AUTH'
  | 'TRANSACTION'
  | 'PAYMENT'
  | 'RECEIPT'
  | 'CUSTOMER'
  | 'PRODUCT'
  | 'SETTINGS'
  | 'DELIVERY'
  | 'AUDIT';

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  category: AuditCategory;
  details: string;
  recordId?: string;
  annotation?: string;
  retentionTag?: string;
  annotatedBy?: string;
  annotatedAt?: string;
  createdAt: string;
}
