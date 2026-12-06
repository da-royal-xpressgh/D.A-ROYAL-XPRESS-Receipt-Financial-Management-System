import React, { useState, useEffect } from 'react';
import {
  Transaction,
  Customer,
  ProductItem,
  Receipt,
  Payment,
  CompanySettings,
  OrderStatus,
  ServiceCategory,
} from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { formatGhanaDate, formatGhanaDateTime, getTodayDateInput } from '../utils/date';
import {
  FileText,
  Search,
  Plus,
  CreditCard,
  CheckCircle,
  AlertTriangle,
  Clock,
  Layers,
  Trash2,
  X,
  Loader2,
  ArrowUpRight,
  ChevronDown,
  User,
  DollarSign,
  GraduationCap,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface TransactionsViewProps {
  transactions: Transaction[];
  customers: Customer[];
  products: ProductItem[];
  payments: Payment[];
  receipts: Receipt[];
  settings: CompanySettings;
  onRefresh: () => void;
  onRecordPayment: (txn: Transaction) => void;
  onViewReceipt: (receipt: Receipt) => void;
  initialOpenCreate?: boolean;
  onResetInitialCreate?: () => void;
  currentUser?: any;
  userRole?: string;
  canIssueReceipt?: boolean;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  customers,
  products,
  payments,
  receipts,
  settings,
  onRefresh,
  onRecordPayment,
  onViewReceipt,
  initialOpenCreate = false,
  onResetInitialCreate,
  currentUser,
  userRole = 'staff',
  canIssueReceipt = true,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [activeTxn, setActiveTxn] = useState<Transaction | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(initialOpenCreate);
  const isOnline = useOnlineStatus();

  // Admin Order Management States
  const [txnToDelete, setTxnToDelete] = useState<Transaction | null>(null);
  const [isDeletingTxn, setIsDeletingTxn] = useState(false);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState('');
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Creation Form State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [saveAsCustomer, setSaveAsCustomer] = useState(false);
  const [linkedCustomerId, setLinkedCustomerId] = useState<string | undefined>(undefined);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const [transactionDate, setTransactionDate] = useState(() => getTodayDateInput());
  const [generatingPaymentId, setGeneratingPaymentId] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [txnCurrency, setTxnCurrency] = useState('GHS');
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('In Progress');
  const [txnNotes, setTxnNotes] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');

  // Line items state
  const [lineItems, setLineItems] = useState<
    Array<{
      productId?: string;
      isCustom?: boolean;
      name: string;
      description: string;
      category: ServiceCategory;
      quantity: number;
      unitPrice: number;
      saveToCatalogue?: boolean;
    }>
  >([
    {
      productId: products[0]?.id || '',
      isCustom: false,
      name: products[0]?.name || 'Master AI Tools & Platforms Masterclass',
      description: products[0]?.description || '',
      category: products[0]?.category || 'AI and Technology Training',
      quantity: 1,
      unitPrice: products[0]?.unitPrice || 1500,
      saveToCatalogue: false,
    },
  ]);

  // Optional immediate initial payment during transaction creation
  const [recordInitialPayment, setRecordInitialPayment] = useState(false);
  const [initialPayAmount, setInitialPayAmount] = useState('');
  const [initialPayMethod, setInitialPayMethod] = useState('Bank Transfer');
  const [initialPayNote, setInitialPayNote] = useState('Initial kick-off deposit');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Calculations
  const subtotal = lineItems.reduce((acc, it) => acc + (it.quantity || 1) * (it.unitPrice || 0), 0);
  const numDiscount = Number(discountAmount) || 0;
  const numTax = Number(taxAmount) || 0;
  const grandTotal = Math.max(0, subtotal - numDiscount + numTax);

  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      t.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.items.some((i) => i.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCurrency = currencyFilter === 'all' || t.currency === currencyFilter;
    const matchesStatus = statusFilter === 'all' || t.paymentStatus === statusFilter;
    const matchesOrder = orderStatusFilter === 'all' || t.orderStatus === orderStatusFilter;
    return matchesSearch && matchesCurrency && matchesStatus && matchesOrder;
  });

  const [showCourseMenu, setShowCourseMenu] = useState(false);

  const handleAddCourseItem = (courseName: string, levelName: string) => {
    const fullName = `${courseName} – ${levelName}`;
    const matchedPrd = products.find((p) => p.name.toLowerCase() === fullName.toLowerCase());

    // Default prices per level (can be modified by staff to actual charged price)
    let defaultPrice = 1800;
    if (fullName.includes('Intermediate')) defaultPrice = 2800;
    else if (fullName.includes('AI Mobile Apps') && fullName.includes('Advanced')) defaultPrice = 4200;
    else if (fullName.includes('Master AI Tools')) defaultPrice = 2500;

    const newItem = {
      productId: matchedPrd ? matchedPrd.id : '',
      isCustom: false,
      name: fullName,
      description: matchedPrd
        ? matchedPrd.description
        : `Comprehensive hands-on training enrollment in ${fullName}`,
      category: 'AI and Technology Training' as ServiceCategory,
      quantity: 1,
      unitPrice: matchedPrd ? matchedPrd.unitPrice : defaultPrice,
      saveToCatalogue: false,
    };

    // If the only line item is empty, replace it; otherwise append
    if (
      lineItems.length === 1 &&
      (!lineItems[0].name.trim() || lineItems[0].name === 'Custom Service / Item')
    ) {
      setLineItems([newItem]);
    } else {
      setLineItems([...lineItems, newItem]);
    }
  };

  const handleSwitchCourseLevel = (idx: number, newLevel: string) => {
    const item = lineItems[idx];
    let baseCourse = '';
    if (item.name.includes('AI Mobile Apps Masterclass')) {
      baseCourse = 'AI Mobile Apps Masterclass';
    } else if (item.name.includes('Master AI Tools & Platforms')) {
      baseCourse = 'Master AI Tools & Platforms';
    } else {
      return;
    }

    const newFullName = `${baseCourse} – ${newLevel}`;
    const matchedPrd = products.find((p) => p.name.toLowerCase() === newFullName.toLowerCase());

    let defaultPrice = item.unitPrice;
    if (matchedPrd) {
      defaultPrice = matchedPrd.unitPrice;
    } else {
      if (newFullName.includes('Beginner')) defaultPrice = 1800;
      else if (newFullName.includes('Intermediate')) defaultPrice = 2800;
      else if (newFullName.includes('Advanced') && newFullName.includes('AI Mobile Apps')) defaultPrice = 4200;
      else if (newFullName.includes('Advanced') && newFullName.includes('Master AI Tools')) defaultPrice = 2500;
    }

    const updated = [...lineItems];
    updated[idx] = {
      ...updated[idx],
      name: newFullName,
      productId: matchedPrd ? matchedPrd.id : updated[idx].productId,
      unitPrice: defaultPrice,
      description: matchedPrd ? matchedPrd.description : updated[idx].description,
    };
    setLineItems(updated);
  };

  const handleAddCustomItem = () => {
    setLineItems([
      ...lineItems,
      {
        productId: '',
        isCustom: true,
        name: '',
        description: '',
        category: 'Custom Services',
        quantity: 1,
        unitPrice: 0,
        saveToCatalogue: false,
      },
    ]);
  };

  const handleAddLineItem = () => {
    const firstPrd = products[0];
    if (firstPrd) {
      setLineItems([
        ...lineItems,
        {
          productId: firstPrd.id,
          isCustom: false,
          name: firstPrd.name,
          description: firstPrd.description,
          category: firstPrd.category,
          quantity: 1,
          unitPrice: firstPrd.unitPrice,
          saveToCatalogue: false,
        },
      ]);
    } else {
      handleAddCustomItem();
    }
  };

  const handleRemoveLineItem = (idx: number) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, i) => i !== idx));
  };

  const handleSelectProduct = (idx: number, productId: string) => {
    if (productId === 'CUSTOM_ITEM' || productId === '') {
      const updated = [...lineItems];
      updated[idx] = {
        ...updated[idx],
        productId: '',
        isCustom: true,
        category: 'Custom Services',
        saveToCatalogue: false,
      };
      setLineItems(updated);
      return;
    }
    const prd = products.find((p) => p.id === productId);
    if (!prd) return;
    const updated = [...lineItems];
    updated[idx] = {
      productId: prd.id,
      isCustom: false,
      name: prd.name,
      description: prd.description,
      category: prd.category,
      quantity: updated[idx].quantity || 1,
      unitPrice: prd.unitPrice,
      saveToCatalogue: false,
    };
    setLineItems(updated);
  };

  const resetCreateForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setCustomerAddress('');
    setSaveAsCustomer(false);
    setLinkedCustomerId(undefined);
    setShowCustomerSuggestions(false);
    setTransactionDate(getTodayDateInput());
    setTxnCurrency(settings.defaultCurrency || 'GHS');
    setOrderStatus('In Progress');
    setTxnNotes('');
    setDiscountAmount('0');
    setTaxAmount('0');
    setRecordInitialPayment(false);
    setInitialPayAmount('');
    setFormError(null);
  };

  // Trigger Create Transaction modal when header shortcut is clicked (keeps initial payment unchecked by default)
  useEffect(() => {
    if (initialOpenCreate) {
      resetCreateForm();
      setIsCreateModalOpen(true);
      if (onResetInitialCreate) {
        onResetInitialCreate();
      }
    }
  }, [initialOpenCreate]);

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError('Customer Name is required. Please type customer name.');
      return;
    }
    if (lineItems.length === 0) {
      setFormError('Please add at least one line item.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(null);

      // 1. Create Transaction with manual customer name & optional link/save
      const res = await api.createTransaction({
        customerId: linkedCustomerId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        customerAddress: customerAddress.trim(),
        saveAsCustomer,
        transactionDate: transactionDate || getTodayDateInput(),
        currency: txnCurrency,
        items: lineItems,
        discountAmount: numDiscount,
        taxAmount: numTax,
        notes: txnNotes.trim(),
        orderStatus,
      });

      const createdTxn = res.transaction;

      // 2. If initial payment requested, record payment ONLY (decoupled from receipt auto-issuance)
      if (recordInitialPayment && Number(initialPayAmount) > 0) {
        await api.recordPayment({
          transactionId: createdTxn.id,
          amount: Number(initialPayAmount),
          paymentMethod: initialPayMethod,
          paymentType: Number(initialPayAmount) >= grandTotal ? 'Full Payment' : 'Deposit',
          paymentDate: transactionDate || getTodayDateInput(),
          referenceNote: initialPayNote,
        });
        setActionMessage(
          `Transaction ${createdTxn.reference} created and initial payment recorded. Generate an official receipt anytime from Transaction Details or Receipts History.`
        );
      } else {
        setActionMessage(`Transaction ${createdTxn.reference} created successfully.`);
      }
      setTimeout(() => setActionMessage(null), 5000);

      onRefresh();
      setIsCreateModalOpen(false);
      resetCreateForm();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOrderStatus = async (txnId: string, newStatus: OrderStatus) => {
    try {
      await api.updateTransaction(txnId, { orderStatus: newStatus });
      onRefresh();
      if (activeTxn?.id === txnId) {
        setActiveTxn({ ...activeTxn, orderStatus: newStatus });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update order status');
    }
  };

  const handleDeleteTransaction = async () => {
    if (!txnToDelete) return;
    try {
      setIsDeletingTxn(true);
      const res = await api.deleteTransaction(txnToDelete.id);
      setActionMessage(res.message || 'Service order deleted successfully.');
      setTimeout(() => setActionMessage(null), 4000);
      if (activeTxn?.id === txnToDelete.id) {
        setActiveTxn(null);
      }
      setTxnToDelete(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete order');
    } finally {
      setIsDeletingTxn(false);
    }
  };

  const handleClearAllTransactions = async () => {
    try {
      setIsClearingAll(true);
      const res = await api.clearAllTransactions();
      setActionMessage(res.message || 'All service orders cleared successfully.');
      setTimeout(() => setActionMessage(null), 4000);
      setIsClearAllModalOpen(false);
      setClearConfirmText('');
      setActiveTxn(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to clear orders');
    } finally {
      setIsClearingAll(false);
    }
  };

  const liveActiveTxn = activeTxn
    ? transactions.find((t) => t.id === activeTxn.id) || activeTxn
    : null;
  const txnPayments = liveActiveTxn
    ? payments.filter((p) => p.transactionId === liveActiveTxn.id)
    : [];
  const txnReceipts = liveActiveTxn
    ? receipts.filter((r) => r.transactionId === liveActiveTxn.id)
    : [];

  const handleGenerateReceiptFromPayment = async (paymentId: string) => {
    if (generatingPaymentId) return;
    try {
      setGeneratingPaymentId(paymentId);
      setDrawerError(null);
      const res = await api.generateReceipt({ paymentId });
      onRefresh();
      setActiveTxn(null);
      onViewReceipt(res.receipt);
    } catch (err: any) {
      setDrawerError(err.message || 'Failed to generate official receipt.');
    } finally {
      setGeneratingPaymentId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Notification */}
      {actionMessage && (
        <div className="p-3 bg-emerald-950/80 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button onClick={() => setActionMessage(null)} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Transactions & Service Orders
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Enterprise invoicing, project order tracking, milestones, and payment schedules
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {userRole === 'admin' && transactions.length > 0 && (
            <button
              onClick={() => {
                setClearConfirmText('');
                setIsClearAllModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-red-950/60 hover:bg-red-900/80 text-red-300 hover:text-white border border-red-800/60 font-semibold text-xs rounded-lg transition shadow-sm"
              title="Clear all active service orders (Admin only)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Orders</span>
            </button>
          )}

          <button
            onClick={() => {
              resetCreateForm();
              setIsCreateModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Transaction</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        <div className="relative sm:col-span-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search ref or customer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
          />
        </div>

        <div>
          <select
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Currencies</option>
            {settings.supportedCurrencies.map((c) => (
              <option key={c} value={c}>
                {c} ({OFFICIAL_COMPANY_INFO.currencySymbols[c] || c})
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Payment Statuses</option>
            <option value="Paid">Fully Paid</option>
            <option value="Partially Paid">Partially Paid (Deposits)</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>

        <div>
          <select
            value={orderStatusFilter}
            onChange={(e) => setOrderStatusFilter(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Service Order Statuses</option>
            <option value="New">New</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Delivered">Delivered</option>
          </select>
        </div>
      </div>

      {/* Main Transactions Table */}
      <div className="bg-[#141824] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#10131c] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <th className="py-3 px-4 font-bold">Transaction Reference & Date</th>
                <th className="py-3 px-4 font-bold">Customer Details</th>
                <th className="py-3 px-4 font-bold">Order Status</th>
                <th className="py-3 px-4 font-bold text-right">Total Value</th>
                <th className="py-3 px-4 font-bold text-right">Paid to Date</th>
                <th className="py-3 px-4 font-bold text-right">Balance Due</th>
                <th className="py-3 px-4 font-bold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <p className="text-sm font-medium text-slate-300">
                        {transactions.length === 0
                          ? 'No transactions available. Create a new transaction to get started.'
                          : 'No matching transactions found.'}
                      </p>
                      {transactions.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            resetCreateForm();
                            setIsCreateModalOpen(true);
                          }}
                          className="mt-2 flex items-center gap-1.5 px-3.5 py-1.5 bg-[#d4af37] hover:bg-[#e5be42] text-[#12151b] font-bold text-xs rounded shadow transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create First Transaction</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => {
                  const sym = OFFICIAL_COMPANY_INFO.currencySymbols[t.currency] || t.currency;
                  const displayDate = formatGhanaDate(t.transactionDate || t.createdAt);
                  return (
                    <tr key={t.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => setActiveTxn(t)}
                          className="font-mono font-bold text-sm text-[#f5cf58] hover:underline block text-left"
                        >
                          {t.reference}
                        </button>
                        <span className="text-[10px] text-slate-400">
                          {displayDate} · Staff: {t.staffName}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-100">{t.customerName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{t.customerPhone}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${
                              t.paymentStatus === 'Paid'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : t.paymentStatus === 'Partially Paid'
                                ? 'bg-amber-950 text-amber-400 border border-amber-800'
                                : 'bg-red-950 text-red-400 border border-red-800'
                            }`}
                          >
                            {t.paymentStatus}
                          </span>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <span>Service:</span>
                            <span className="font-medium text-slate-200">{t.orderStatus}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-200">
                        {sym} {t.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400">
                        {sym} {t.amountPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        <span
                          className={t.outstandingBalance > 0 ? 'text-amber-400' : 'text-slate-400'}
                        >
                          {sym}{' '}
                          {t.outstandingBalance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {t.outstandingBalance > 0 && (
                            <button
                              onClick={() => onRecordPayment(t)}
                              className="px-2.5 py-1 bg-[#d4af37] hover:bg-[#e5be42] text-[#12151b] font-bold text-[11px] rounded transition shadow-sm"
                              title="Record deposit or instalment"
                            >
                              Record Payment
                            </button>
                          )}
                          <button
                            onClick={() => setActiveTxn(t)}
                            className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="View Transaction Details"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          {userRole === 'admin' && (
                            <button
                              onClick={() => setTxnToDelete(t)}
                              className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-800 hover:bg-red-950/50 rounded transition"
                              title="Delete Order (Admin)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Details Drawer */}
      {liveActiveTxn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh]">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-[#f5cf58]">
                    {liveActiveTxn.reference}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                    {liveActiveTxn.currency}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Customer: <span className="text-slate-200 font-semibold">{liveActiveTxn.customerName}</span> ·
                  Phone: {liveActiveTxn.customerPhone || 'N/A'} ·
                  Date: <span className="text-slate-200 font-semibold">{formatGhanaDate(liveActiveTxn.transactionDate || liveActiveTxn.createdAt)}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {userRole === 'admin' && (
                  <button
                    onClick={() => setTxnToDelete(liveActiveTxn)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-300 hover:text-white bg-red-950/60 hover:bg-red-900 border border-red-800/60 rounded-lg transition"
                    title="Delete Order (Admin)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Delete Order</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setDrawerError(null);
                    setActiveTxn(null);
                  }}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
              {drawerError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{drawerError}</span>
                </div>
              )}
              {/* Status and Order Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#161c28] p-4 rounded-xl border border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">
                    Update Service Order Status
                  </span>
                  <select
                    value={liveActiveTxn.orderStatus}
                    onChange={(e) => handleUpdateOrderStatus(liveActiveTxn.id, e.target.value as OrderStatus)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-semibold focus:outline-none focus:border-[#d4af37]"
                  >
                    <option value="New">New Order</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Awaiting Customer">Awaiting Customer Approval</option>
                    <option value="Completed">Completed</option>
                    <option value="Delivered">Delivered & Dispatched</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center sm:text-right">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                    Financial Balance Status
                  </span>
                  <div className="font-mono text-lg font-bold text-amber-300 mt-0.5">
                    Due: {liveActiveTxn.currency} {liveActiveTxn.outstandingBalance.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-emerald-400">
                    Paid to date: {liveActiveTxn.currency} {liveActiveTxn.amountPaid.toFixed(2)} / {liveActiveTxn.grandTotal.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Itemized Service Table */}
              <div>
                <h3 className="font-bold text-slate-200 mb-2">Itemized Products & Services</h3>
                <div className="border border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#10131c] text-slate-400 text-[10px] uppercase border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Item Description</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {liveActiveTxn.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-100">{item.name}</div>
                            {item.description && (
                              <div className="text-[11px] text-slate-400">{item.description}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-medium text-slate-300">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                            {item.unitPrice.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-100">
                            {item.lineTotal.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Linked Payments & Explicit Receipt Issuance Ledger */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-slate-200 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[#d4af37]" />
                    <span>Payments & Receipt Ledger ({txnPayments.length})</span>
                  </h3>
                  {liveActiveTxn.outstandingBalance > 0 && (
                    <button
                      onClick={() => {
                        const target = liveActiveTxn;
                        setActiveTxn(null);
                        onRecordPayment(target);
                      }}
                      className="px-3 py-1 bg-[#d4af37] hover:bg-[#e5be42] text-[#12151b] font-bold text-[11px] rounded transition"
                    >
                      Record Next Payment
                    </button>
                  )}
                </div>

                {txnPayments.length === 0 ? (
                  <p className="text-slate-500 italic py-2">No payments recorded yet.</p>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800">
                    {txnPayments.map((p) => {
                      const linkedReceipt = txnReceipts.find(
                        (r) => r.id === p.receiptId || r.paymentId === p.id
                      );
                      return (
                        <div
                          key={p.id}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-800/40 transition"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {linkedReceipt ? (
                                <span className="font-mono font-bold text-[#f5cf58]">
                                  {linkedReceipt.receiptNumber}
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/50">
                                  Payment Recorded · Receipt Pending
                                </span>
                              )}
                              <span className="text-[10px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
                                {p.paymentType}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {formatGhanaDateTime(p.createdAt)} · Method: {p.paymentMethod || 'Settlement'} · Staff: {p.staffName || 'Staff'}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="font-mono font-bold text-emerald-400">
                                {p.currency || liveActiveTxn.currency || 'GHS'}{' '}
                                {Number(p.amount || 0).toFixed(2)}
                              </div>
                              {linkedReceipt &&
                                Number(
                                  linkedReceipt.snapshot?.payment?.remainingBalance ??
                                    linkedReceipt.balanceRemaining ??
                                    0
                                ) > 0 && (
                                  <div className="text-[10.5px] text-amber-400 font-mono">
                                    Bal left:{' '}
                                    {Number(
                                      linkedReceipt.snapshot?.payment?.remainingBalance ??
                                        linkedReceipt.balanceRemaining ??
                                        0
                                    ).toFixed(2)}
                                  </div>
                                )}
                            </div>

                            {linkedReceipt ? (
                              <button
                                onClick={() => {
                                  setActiveTxn(null);
                                  onViewReceipt(linkedReceipt);
                                }}
                                className="text-xs bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/40 px-2.5 py-1 rounded text-amber-200 whitespace-nowrap"
                              >
                                View Receipt
                              </button>
                            ) : (
                              canIssueReceipt &&
                              p.paymentType !== 'Refund' && (
                                <button
                                  type="button"
                                  disabled={generatingPaymentId === p.id || !isOnline}
                                  onClick={() => handleGenerateReceiptFromPayment(p.id)}
                                  className="flex items-center gap-1.5 text-xs bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold px-3 py-1 rounded shadow transition disabled:opacity-50 whitespace-nowrap"
                                >
                                  {generatingPaymentId === p.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5" />
                                  )}
                                  <span>Generate Receipt</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New Transaction Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh]">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100">
                Create New Transaction & Service Order
              </span>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTransaction} className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {formError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Customer Information Block */}
              <div className="space-y-3 p-4 bg-[#161c28] rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-4 h-4 text-[#d4af37]" />
                    <span>Customer Details</span>
                  </span>
                  {linkedCustomerId && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 font-semibold">
                      Linked to Registered Account
                    </span>
                  )}
                </div>

                {/* Customer Name with optional Autocomplete */}
                <div className="relative">
                  <label className="font-semibold text-slate-300 block mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Type customer name"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setShowCustomerSuggestions(true);
                      if (linkedCustomerId) {
                        const matched = customers.find((c) => c.id === linkedCustomerId);
                        if (matched && matched.name !== e.target.value) {
                          setLinkedCustomerId(undefined);
                        }
                      }
                    }}
                    onFocus={() => setShowCustomerSuggestions(true)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
                  />

                  {/* Autocomplete Suggestions dropdown (Non-blocking, purely optional) */}
                  {showCustomerSuggestions && customerName.trim().length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[#141923] border border-slate-700 rounded-lg shadow-2xl max-h-52 overflow-y-auto">
                      {customers.filter(
                        (c) =>
                          c.name.toLowerCase().includes(customerName.toLowerCase()) ||
                          c.phone.includes(customerName) ||
                          c.email.toLowerCase().includes(customerName.toLowerCase())
                      ).length > 0 ? (
                        <div className="py-1">
                          <div className="px-3 py-1.5 text-[10px] text-slate-400 font-semibold uppercase tracking-wider bg-[#10131b] border-b border-slate-800 flex items-center justify-between">
                            <span>Matching Registered Customers (Click to auto-fill)</span>
                            <button
                              type="button"
                              onClick={() => setShowCustomerSuggestions(false)}
                              className="text-slate-400 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {customers
                            .filter(
                              (c) =>
                                c.name.toLowerCase().includes(customerName.toLowerCase()) ||
                                c.phone.includes(customerName) ||
                                c.email.toLowerCase().includes(customerName.toLowerCase())
                            )
                            .slice(0, 6)
                            .map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setCustomerName(c.name);
                                  setCustomerPhone(c.phone || '');
                                  setCustomerEmail(c.email || '');
                                  setCustomerAddress(c.address || '');
                                  setLinkedCustomerId(c.id);
                                  setShowCustomerSuggestions(false);
                                }}
                                className="w-full text-left px-3 py-2 hover:bg-slate-800 flex items-center justify-between transition border-b border-slate-800/40 last:border-0"
                              >
                                <div>
                                  <div className="font-semibold text-slate-100">{c.name}</div>
                                  <div className="text-[10.5px] text-slate-400">
                                    {c.phone} {c.email ? `· ${c.email}` : ''}
                                  </div>
                                </div>
                                <span className="text-[9.5px] bg-[#d4af37]/20 text-[#f5cf58] px-2 py-0.5 rounded font-mono font-bold">
                                  Use Existing
                                </span>
                              </button>
                            ))}
                        </div>
                      ) : (
                        <div className="px-3 py-2 text-[11px] text-slate-400 flex items-center justify-between">
                          <span>New Customer: "{customerName}" (No existing record found)</span>
                          <button
                            type="button"
                            onClick={() => setShowCustomerSuggestions(false)}
                            className="text-slate-400 hover:text-white text-[10px]"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Additional Customer Contact Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Phone Number</label>
                    <input
                      type="text"
                      placeholder="+233 24 000 0000"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="customer@example.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Address / Location</label>
                    <input
                      type="text"
                      placeholder="Accra, Ghana"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
                    />
                  </div>
                </div>

                {/* Optional: Save as new customer in database */}
                {!linkedCustomerId && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                    <input
                      type="checkbox"
                      id="saveAsCustomerCheckbox"
                      checked={saveAsCustomer}
                      onChange={(e) => setSaveAsCustomer(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-[#d4af37] focus:ring-[#d4af37]"
                    />
                    <label htmlFor="saveAsCustomerCheckbox" className="text-[11px] text-slate-300 cursor-pointer select-none">
                      Save this customer to database for future orders
                    </label>
                  </div>
                )}
              </div>

              {/* Date & Currency Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">
                    Transaction Date *
                  </label>
                  <input
                    type="date"
                    required
                    placeholder="Select transaction date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Billing Currency</label>
                  <select
                    value={txnCurrency}
                    onChange={(e) => setTxnCurrency(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  >
                    {settings.supportedCurrencies.map((c) => (
                      <option key={c} value={c}>
                        {c} ({OFFICIAL_COMPANY_INFO.currencySymbols[c] || c})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Line Items List */}
              <div className="space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <label className="font-semibold text-slate-200">Products & Services Items</label>
                    <p className="text-[10px] text-slate-400">Select standard catalogue courses/services or enter custom items</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Masterclass Course Enrollment Dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowCourseMenu(!showCourseMenu)}
                        className="text-[11px] px-2.5 py-1 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 text-amber-300 border border-amber-500/40 rounded-lg flex items-center gap-1 font-bold transition shadow-sm"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-[#d4af37]" />
                        <span>+ Enroll in Masterclass / Course</span>
                      </button>
                      {showCourseMenu && (
                        <div className="absolute right-0 top-full mt-1 w-80 bg-[#141824] border border-[#d4af37]/40 rounded-xl shadow-2xl p-2.5 z-30 space-y-2">
                          <div className="flex items-center justify-between pb-1.5 border-b border-slate-700/60">
                            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                              Select Masterclass & Level
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowCourseMenu(false)}
                              className="text-slate-400 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="space-y-1">
                            <div className="text-[11px] font-bold text-slate-200 px-2 pt-1 flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 text-[#d4af37]" />
                              <span>AI Mobile Apps Masterclass</span>
                            </div>
                            <div className="grid grid-cols-1 gap-1 pl-1">
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddCourseItem('AI Mobile Apps Masterclass', 'Beginner Level');
                                  setShowCourseMenu(false);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-800 text-[11px] flex items-center justify-between text-slate-300 hover:text-white transition"
                              >
                                <span>• Beginner Level</span>
                                <span className="font-mono text-[10px] text-amber-300 font-bold">{txnCurrency} 1,800</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddCourseItem('AI Mobile Apps Masterclass', 'Intermediate Level');
                                  setShowCourseMenu(false);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-800 text-[11px] flex items-center justify-between text-slate-300 hover:text-white transition"
                              >
                                <span>• Intermediate Level</span>
                                <span className="font-mono text-[10px] text-amber-300 font-bold">{txnCurrency} 2,800</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddCourseItem('AI Mobile Apps Masterclass', 'Advanced Level');
                                  setShowCourseMenu(false);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-800 text-[11px] flex items-center justify-between text-slate-300 hover:text-white transition"
                              >
                                <span>• Advanced Level</span>
                                <span className="font-mono text-[10px] text-amber-300 font-bold">{txnCurrency} 4,200</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1 pt-1.5 border-t border-slate-700/60">
                            <div className="text-[11px] font-bold text-slate-200 px-2 pt-1 flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 text-[#d4af37]" />
                              <span>Master AI Tools & Platforms</span>
                            </div>
                            <div className="grid grid-cols-1 gap-1 pl-1">
                              <button
                                type="button"
                                onClick={() => {
                                  handleAddCourseItem('Master AI Tools & Platforms', 'Advanced Level');
                                  setShowCourseMenu(false);
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-slate-800 text-[11px] flex items-center justify-between text-slate-300 hover:text-white transition"
                              >
                                <span>• Advanced Level</span>
                                <span className="font-mono text-[10px] text-amber-300 font-bold">{txnCurrency} 2,500</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleAddCustomItem}
                      className="text-[11px] px-2.5 py-1 bg-[#d4af37]/20 hover:bg-[#d4af37]/30 text-[#f5cf58] border border-[#d4af37]/50 rounded-lg flex items-center gap-1 font-bold transition shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Custom Item / Service</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddLineItem}
                      className="text-[11px] px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1 font-semibold transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add From Catalogue</span>
                    </button>
                  </div>
                </div>

                {lineItems.map((item, idx) => {
                  const lineTotal = (item.quantity || 1) * (item.unitPrice || 0);
                  const isCustomItem = !item.productId || item.isCustom;
                  const isCourseItem =
                    item.category === 'AI and Technology Training' ||
                    item.name.includes('Masterclass') ||
                    item.name.includes('AI Mobile Apps') ||
                    item.name.includes('Master AI Tools');
                  const isMobileAppCourse = item.name.includes('AI Mobile Apps Masterclass');
                  const isAIToolsCourse = item.name.includes('Master AI Tools & Platforms');

                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg border space-y-2 relative transition ${
                        isCourseItem
                          ? 'bg-[#141b29] border-amber-500/40 shadow-sm'
                          : isCustomItem
                          ? 'bg-[#151c2a] border-[#d4af37]/40 shadow-sm'
                          : 'bg-[#161c28] border-slate-800'
                      }`}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-5">
                          <div className="flex items-center justify-between mb-0.5">
                            <label className="text-[10px] text-slate-400">Quick Select Catalogue</label>
                            {isCourseItem ? (
                              <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase flex items-center gap-1">
                                <GraduationCap className="w-2.5 h-2.5" />
                                <span>Course</span>
                              </span>
                            ) : isCustomItem ? (
                              <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-[#d4af37]/20 text-[#f5cf58] border border-[#d4af37]/40 uppercase">
                                Custom Item
                              </span>
                            ) : null}
                          </div>
                          <select
                            value={item.productId || (item.isCustom ? 'CUSTOM_ITEM' : '')}
                            onChange={(e) => handleSelectProduct(idx, e.target.value)}
                            className="w-full bg-[#181e2b] border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-[#d4af37]"
                          >
                            <option value="CUSTOM_ITEM">+ Add Custom Item / Service</option>
                            <optgroup label="🎓 AI Masterclasses & Selectable Levels">
                              {products
                                .filter(
                                  (p) =>
                                    p.category === 'AI and Technology Training' ||
                                    p.name.includes('Masterclass')
                                )
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.currency} {p.unitPrice})
                                  </option>
                                ))}
                            </optgroup>
                            <optgroup label="💼 General Products & Services">
                              {products
                                .filter(
                                  (p) =>
                                    p.category !== 'AI and Technology Training' &&
                                    !p.name.includes('Masterclass')
                                )
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.currency} {p.unitPrice})
                                  </option>
                                ))}
                            </optgroup>
                          </select>
                        </div>

                        <div className="sm:col-span-7">
                          <label className="text-[10px] text-slate-400 block mb-0.5">
                            {isCourseItem
                              ? 'Course & Level Description *'
                              : isCustomItem
                              ? 'Custom Item / Service Name *'
                              : 'Service Item Name *'}
                          </label>
                          <input
                            type="text"
                            required
                            placeholder={
                              isCourseItem
                                ? 'e.g. AI Mobile Apps Masterclass – Beginner Level'
                                : isCustomItem
                                ? 'Type custom item name (e.g. Custom AI-Powered Business Application Development)'
                                : 'Service item name'
                            }
                            value={item.name}
                            onChange={(e) => {
                              const updated = [...lineItems];
                              updated[idx].name = e.target.value;
                              setLineItems(updated);
                            }}
                            className="w-full bg-[#181e2b] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-[#d4af37]"
                          />

                          {/* Interactive Level Switcher for Course Masterclasses */}
                          {isCourseItem && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                              <span className="text-[10px] text-amber-300/90 font-bold flex items-center gap-1">
                                <GraduationCap className="w-3 h-3 text-[#d4af37]" />
                                <span>Select Level:</span>
                              </span>
                              {isMobileAppCourse && (
                                <>
                                  {(['Beginner Level', 'Intermediate Level', 'Advanced Level'] as const).map(
                                    (lvl) => {
                                      const isSelected = item.name.includes(lvl);
                                      return (
                                        <button
                                          key={lvl}
                                          type="button"
                                          onClick={() => handleSwitchCourseLevel(idx, lvl)}
                                          className={`text-[9.5px] px-2 py-0.5 rounded font-bold transition border ${
                                            isSelected
                                              ? 'bg-[#d4af37] text-slate-950 border-[#d4af37] shadow-sm'
                                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
                                          }`}
                                        >
                                          {lvl}
                                        </button>
                                      );
                                    }
                                  )}
                                </>
                              )}
                              {isAIToolsCourse && (
                                <span className="text-[9.5px] px-2 py-0.5 rounded font-bold bg-[#d4af37] text-slate-950 border border-[#d4af37]">
                                  Advanced Level
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            placeholder="Description (optional specifications or scope)..."
                            value={item.description}
                            onChange={(e) => {
                              const updated = [...lineItems];
                              updated[idx].description = e.target.value;
                              setLineItems(updated);
                            }}
                            className="w-full bg-[#181e2b] border border-slate-700 rounded px-2.5 py-1.5 text-slate-300 text-[11px] focus:outline-none focus:border-[#d4af37]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <div className="flex items-center">
                            <input
                              type="number"
                              min="1"
                              placeholder="Qty"
                              value={item.quantity}
                              onChange={(e) => {
                                const updated = [...lineItems];
                                updated[idx].quantity = Math.max(1, Number(e.target.value));
                                setLineItems(updated);
                              }}
                              className="w-full bg-[#181e2b] border border-slate-700 rounded px-2 py-1.5 text-center font-mono text-slate-100 text-xs"
                              title="Quantity"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Unit Price"
                            value={item.unitPrice}
                            onChange={(e) => {
                              const updated = [...lineItems];
                              updated[idx].unitPrice = Math.max(0, Number(e.target.value));
                              setLineItems(updated);
                            }}
                            className="w-full bg-[#181e2b] border border-slate-700 rounded px-2 py-1.5 text-right font-mono text-slate-100 text-xs"
                            title="Unit Price"
                          />
                        </div>

                        <div className="sm:col-span-2 text-right">
                          <div className="text-[10px] text-slate-400">Total</div>
                          <div className="font-mono text-xs font-bold text-amber-300">
                            {txnCurrency} {lineTotal.toFixed(2)}
                          </div>
                        </div>

                        <div className="sm:col-span-1 flex items-center justify-end">
                          {lineItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLineItem(idx)}
                              className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded transition"
                              title="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Optional Save to Catalogue Checkbox for Custom Items */}
                      {isCustomItem && (
                        <div className="flex items-center gap-2 pt-1 border-t border-slate-800/80">
                          <input
                            type="checkbox"
                            id={`saveCat_${idx}`}
                            checked={item.saveToCatalogue || false}
                            onChange={(e) => {
                              const updated = [...lineItems];
                              updated[idx].saveToCatalogue = e.target.checked;
                              setLineItems(updated);
                            }}
                            className="rounded border-slate-700 bg-slate-900 text-[#d4af37] focus:ring-[#d4af37]"
                          />
                          <label
                            htmlFor={`saveCat_${idx}`}
                            className="text-[10.5px] text-slate-300 cursor-pointer select-none"
                          >
                            Save this item to Catalogue for future transactions
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Financial Totals Calculation */}
              <div className="p-4 bg-[#161c28] rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between text-slate-300">
                  <span>Subtotal:</span>
                  <span className="font-mono">
                    {txnCurrency} {subtotal.toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Discount Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="w-full bg-[#181e2b] border border-slate-700 rounded px-2 py-1 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Tax / VAT Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={taxAmount}
                      onChange={(e) => setTaxAmount(e.target.value)}
                      className="w-full bg-[#181e2b] border border-slate-700 rounded px-2 py-1 font-mono text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex justify-between font-bold text-sm text-[#f5cf58] pt-2 border-t border-slate-700">
                  <span>Grand Total Value:</span>
                  <span className="font-mono text-base">
                    {txnCurrency} {grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Initial Payment Checkbox */}
              <div className="p-3 bg-[#161c28] rounded-lg border border-[#d4af37]/30 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="recordPayNow"
                    checked={recordInitialPayment}
                    onChange={(e) => {
                      setRecordInitialPayment(e.target.checked);
                      if (e.target.checked && !initialPayAmount) {
                        setInitialPayAmount((grandTotal * 0.5).toFixed(2));
                      }
                    }}
                    className="rounded border-slate-700 bg-slate-900 text-[#d4af37]"
                  />
                  <label htmlFor="recordPayNow" className="font-bold text-slate-200">
                    Record Initial Deposit or Full Payment Now (Updates balance without auto-issuing receipt)
                  </label>
                </div>

                {recordInitialPayment && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Amount Paid Now ({txnCurrency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        max={grandTotal}
                        value={initialPayAmount}
                        onChange={(e) => setInitialPayAmount(e.target.value)}
                        className="w-full bg-[#181e2b] border border-slate-700 rounded px-2.5 py-1 font-mono font-bold text-amber-300"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">Payment Method</label>
                      <select
                        value={initialPayMethod}
                        onChange={(e) => setInitialPayMethod(e.target.value)}
                        className="w-full bg-[#181e2b] border border-slate-700 rounded px-2.5 py-1 text-slate-100"
                      >
                        <option value="Mobile Money">Mobile Money</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Service Order Status and Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Service Order Status</label>
                  <select
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                  >
                    <option value="New">New Order</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Confirmed">Confirmed</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Internal Notes</label>
                  <input
                    type="text"
                    placeholder="Project milestones, special instructions..."
                    value={txnNotes}
                    onChange={(e) => setTxnNotes(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100"
                  />
                </div>
              </div>

              {/* Offline Warning */}
              {!isOnline && (
                <div className="p-3 bg-amber-950/50 border border-amber-500/40 rounded-lg flex items-center gap-2 text-xs text-amber-200">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Network connection required to record transactions or issue receipts.</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !isOnline}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                  title={!isOnline ? 'Network connection required to record transactions' : undefined}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>Create Transaction</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Single Order Confirmation Modal (Admin Only) */}
      {txnToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#121620] border border-red-500/50 rounded-xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-red-400 font-bold text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>Delete Service Order?</span>
              </div>
              <button
                onClick={() => setTxnToDelete(null)}
                disabled={isDeletingTxn}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p>
                Are you sure you want to delete service order{' '}
                <strong className="text-white font-mono">{txnToDelete.reference}</strong>?
              </p>

              <div className="bg-[#181e2b] p-3 rounded-lg border border-slate-800 space-y-1">
                <div>
                  <span className="text-slate-400">Customer:</span>{' '}
                  <strong className="text-slate-200">{txnToDelete.customerName}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Grand Total:</span>{' '}
                  <strong className="text-[#f5cf58] font-mono">
                    {txnToDelete.currency} {txnToDelete.grandTotal.toFixed(2)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Payment Status:</span>{' '}
                  <strong className="text-slate-200">{txnToDelete.paymentStatus}</strong>
                </div>
              </div>

              <div className="p-3 bg-amber-950/40 border border-amber-500/30 rounded-lg text-amber-200/90 text-[11px] leading-relaxed">
                <strong>Financial Ledger Protection:</strong> Deleting this service order removes it from active listings. All customer records, previous deposits, and generated receipts are safely preserved in the ledger.
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setTxnToDelete(null)}
                disabled={isDeletingTxn}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteTransaction}
                disabled={isDeletingTxn}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg shadow transition disabled:opacity-50"
              >
                {isDeletingTxn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Confirm Delete Order</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Orders Secondary Confirmation Modal (Admin Only) */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-[#121620] border border-red-500 rounded-xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-red-400 font-bold text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>Clear All Active Service Orders</span>
              </div>
              <button
                onClick={() => {
                  setIsClearAllModalOpen(false);
                  setClearConfirmText('');
                }}
                disabled={isClearingAll}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p className="text-sm font-semibold text-red-200">
                You are about to clear all {transactions.length} active service order records.
              </p>

              <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-lg text-red-200 text-xs leading-relaxed">
                <strong>Administrative Safety Guarantee:</strong>
                <ul className="list-disc list-inside mt-1.5 space-y-1 text-slate-300">
                  <li>Active transaction and service order records will be cleared.</li>
                  <li>Customer profile ledgers and contact details remain intact.</li>
                  <li>All payment records and historical receipts are strictly preserved.</li>
                  <li>This administrative action is permanently recorded in the security audit trail.</li>
                </ul>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Type <span className="font-mono text-red-400 font-bold">CLEAR</span> below to confirm this action:
                </label>
                <input
                  type="text"
                  placeholder="CLEAR"
                  value={clearConfirmText}
                  onChange={(e) => setClearConfirmText(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-red-500 uppercase tracking-widest"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsClearAllModalOpen(false);
                  setClearConfirmText('');
                }}
                disabled={isClearingAll}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAllTransactions}
                disabled={clearConfirmText.trim().toUpperCase() !== 'CLEAR' || isClearingAll}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg shadow transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isClearingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Clear All Orders</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
