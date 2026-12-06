import React, { useState } from 'react';
import { Customer, Transaction, Receipt, CustomerCategory } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { formatGhanaDate, getTodayDateInput } from '../utils/date';
import {
  Users,
  Search,
  Plus,
  Mail,
  Phone,
  MapPin,
  FileText,
  DollarSign,
  AlertTriangle,
  Download,
  X,
  Edit2,
  Trash2,
  Loader2,
  CheckCircle,
  Clock,
  ChevronRight,
} from 'lucide-react';

interface CustomersViewProps {
  customers: Customer[];
  transactions: Transaction[];
  receipts: Receipt[];
  onRefresh: () => void;
  onViewReceipt: (receipt: Receipt) => void;
  onViewTransaction: (txn: Transaction) => void;
  userRole: string;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  transactions,
  receipts,
  onRefresh,
  onViewReceipt,
  onViewTransaction,
  userRole,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeProfile, setActiveProfile] = useState<Customer | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCategory, setFormCategory] = useState<CustomerCategory>('Corporate');
  const [formNotes, setFormNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Customer Deletion State
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteNotification, setDeleteNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Search & Filter
  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm) ||
      (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      c.address.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    setFormAddress('Accra, Ghana');
    setFormCategory('Corporate');
    setFormNotes('');
    setFormError(null);
    setDuplicateWarning(null);
    setIsModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormName(customer.name);
    setFormPhone(customer.phone);
    setFormEmail(customer.email || '');
    setFormAddress(customer.address);
    setFormCategory(customer.category);
    setFormNotes(customer.notes || '');
    setFormError(null);
    setDuplicateWarning(null);
    setIsModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim()) {
      setFormError('Customer full name and phone number are required.');
      return;
    }

    try {
      setIsSaving(true);
      setFormError(null);

      if (editingCustomer) {
        await api.updateCustomer(editingCustomer.id, {
          name: formName.trim(),
          phone: formPhone.trim(),
          email: formEmail.trim(),
          address: formAddress.trim(),
          category: formCategory,
          notes: formNotes.trim(),
        });
      } else {
        const res = await api.createCustomer({
          name: formName.trim(),
          phone: formPhone.trim(),
          email: formEmail.trim(),
          address: formAddress.trim(),
          category: formCategory,
          notes: formNotes.trim(),
        });
        if (res.duplicateWarning) {
          setDuplicateWarning(res.duplicateWarning);
        }
      }

      onRefresh();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save customer');
    } finally {
      setIsSaving(false);
    }
  };

  const promptDeleteCustomer = (customer: Customer) => {
    if (userRole?.toLowerCase() !== 'admin') {
      setDeleteNotification({
        type: 'error',
        message: 'Access Denied: Only administrators can delete customer records.',
      });
      setTimeout(() => setDeleteNotification(null), 5000);
      return;
    }
    setCustomerToDelete(customer);
  };

  const handleConfirmDelete = async () => {
    if (!customerToDelete) return;
    setIsDeleting(true);
    try {
      const res = await api.deleteCustomer(customerToDelete.id);
      if (activeProfile?.id === customerToDelete.id) {
        setActiveProfile(null);
      }
      const customerName = customerToDelete.name;
      setCustomerToDelete(null);
      setDeleteNotification({
        type: 'success',
        message:
          res.message ||
          (res.isArchived
            ? `Customer "${customerName}" safely archived from active view. Historical financial records preserved.`
            : `Customer "${customerName}" permanently deleted.`),
      });
      setTimeout(() => setDeleteNotification(null), 6000);
      onRefresh();
    } catch (err: any) {
      setDeleteNotification({
        type: 'error',
        message: err.message || 'Could not delete customer record.',
      });
      setTimeout(() => setDeleteNotification(null), 6000);
    } finally {
      setIsDeleting(false);
    }
  };

  // Export customers to CSV
  const exportToCSV = () => {
    const headers = ['ID', 'Name', 'Category', 'Phone', 'Email', 'Address', 'Purchases (GHS)', 'Paid (GHS)', 'Outstanding (GHS)'];
    const rows = filteredCustomers.map((c) => [
      c.id,
      `"${c.name.replace(/"/g, '""')}"`,
      c.category,
      c.phone,
      c.email,
      `"${c.address.replace(/"/g, '""')}"`,
      c.totalPurchases?.toFixed(2) || '0.00',
      c.totalPaid?.toFixed(2) || '0.00',
      c.outstandingBalance?.toFixed(2) || '0.00',
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DARX_Customers_${getTodayDateInput()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Profile Drawer Data
  const profileTxns = activeProfile
    ? transactions.filter((t) => t.customerId === activeProfile.id)
    : [];
  const profileReceipts = activeProfile
    ? receipts.filter((r) => r.snapshot.customer.id === activeProfile.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Operation Status Toast / Notification */}
      {deleteNotification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between border shadow-lg animate-in fade-in duration-200 ${
            deleteNotification.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
              : 'bg-red-950/80 border-red-500/50 text-red-200'
          }`}
        >
          <div className="flex items-center gap-3">
            {deleteNotification.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            )}
            <span className="text-sm font-medium">{deleteNotification.message}</span>
          </div>
          <button
            onClick={() => setDeleteNotification(null)}
            className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">Customer Management</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Registered accounts, transaction histories, and balance ledgers
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={exportToCSV}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={openAddModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Customer</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search customer by name, phone, email, or location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
          />
        </div>

        <div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Categories</option>
            <option value="Corporate">Corporate Clients</option>
            <option value="Individual">Individual Clients</option>
            <option value="Training Student">Training Students / Cohort</option>
            <option value="Institutional">Institutional / Non-Profit</option>
          </select>
        </div>
      </div>

      {/* Main Customers Table */}
      <div className="bg-[#141824] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#10131c] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <th className="py-3 px-4 font-bold">Customer Name & Category</th>
                <th className="py-3 px-4 font-bold">Contact Details</th>
                <th className="py-3 px-4 font-bold text-right">Total Purchases</th>
                <th className="py-3 px-4 font-bold text-right">Total Paid</th>
                <th className="py-3 px-4 font-bold text-right">Outstanding Balance</th>
                <th className="py-3 px-4 font-bold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 italic">
                    No matching customers found.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => {
                  const balance = Number(c.outstandingBalance || 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => setActiveProfile(c)}
                          className="font-bold text-sm text-slate-100 hover:text-[#f5cf58] text-left block"
                        >
                          {c.name}
                        </button>
                        <span className="text-[10px] font-medium text-amber-400/90 tracking-wide">
                          {c.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-300 space-y-0.5">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span>{c.phone}</span>
                        </div>
                        {c.email && (
                          <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                            <Mail className="w-3 h-3 text-slate-500" />
                            <span>{c.email}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-200">
                        GH₵ {(c.totalPurchases || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400">
                        GH₵ {(c.totalPaid || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        <span className={balance > 0 ? 'text-amber-400' : 'text-slate-400'}>
                          GH₵ {balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setActiveProfile(c)}
                            className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="View Profile & Ledger"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEditModal(c)}
                            className="p-1.5 text-slate-400 hover:text-[#f5cf58] bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="Edit details"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => promptDeleteCustomer(c)}
                            className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-800 rounded hover:bg-slate-700 transition"
                            title={userRole?.toLowerCase() === 'admin' ? `Delete customer ${c.name}` : 'Admin privileges required to delete'}
                            aria-label={`Delete customer ${c.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Profile & History Drawer / Modal */}
      {activeProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto max-h-[90vh]">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <div>
                <span className="font-mono text-[10px] text-amber-400 uppercase tracking-wider block">
                  Customer Profile & Ledger
                </span>
                <h2 className="font-brand font-bold text-lg text-slate-100">{activeProfile.name}</h2>
              </div>
              <button
                onClick={() => setActiveProfile(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
              {/* Profile Details Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#161c28] p-4 rounded-xl border border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Phone & WhatsApp</span>
                  <div className="font-mono font-medium text-slate-200 mt-0.5">{activeProfile.phone}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Email Address</span>
                  <div className="font-mono text-slate-200 mt-0.5">{activeProfile.email || 'None'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Address</span>
                  <div className="text-slate-200 mt-0.5">{activeProfile.address}</div>
                </div>
              </div>

              {/* Transactions History */}
              <div>
                <h3 className="font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#d4af37]" />
                  <span>Transaction Invoices ({profileTxns.length})</span>
                </h3>
                {profileTxns.length === 0 ? (
                  <p className="text-slate-500 italic py-2">No transactions recorded for this customer.</p>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800">
                    {profileTxns.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 flex items-center justify-between hover:bg-slate-800/40 transition"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-200">{t.reference}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              {t.paymentStatus}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatGhanaDate(t.transactionDate || t.createdAt)} · Status: {t.orderStatus}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="font-mono font-bold text-white">
                              {t.currency} {t.grandTotal.toFixed(2)}
                            </div>
                            <div className="text-[11px] text-amber-400 font-mono">
                              Bal: {t.outstandingBalance.toFixed(2)}
                            </div>
                          </div>
                          <button
                            onClick={() => onViewTransaction(t)}
                            className="text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded text-slate-300"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Receipts Issued History */}
              <div>
                <h3 className="font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>Receipts Issued ({profileReceipts.length})</span>
                </h3>
                {profileReceipts.length === 0 ? (
                  <p className="text-slate-500 italic py-2">No receipts issued yet.</p>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800">
                    {profileReceipts.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 flex items-center justify-between hover:bg-slate-800/40 transition"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-300">{r.receiptNumber}</span>
                            <span className="text-[10px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
                              {r.snapshot.payment.paymentType}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatGhanaDate(r.issueDate || r.createdAt)} · Method: {r.snapshot?.payment?.paymentMethod || (r as any).paymentMethod || 'Settlement'} · Staff: {r.staffName || 'Staff'}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="font-mono font-bold text-emerald-400">
                              {r.snapshot?.transaction?.currency || r.currency || 'GHS'}{' '}
                              {Number(
                                r.snapshot?.payment?.amountPaidThisReceipt ??
                                  (r.snapshot?.payment as any)?.amount ??
                                  r.amount ??
                                  0
                              ).toFixed(2)}
                            </div>
                          </div>
                          <button
                            onClick={() => onViewReceipt(r)}
                            className="text-xs bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/40 px-2.5 py-1 rounded text-amber-200"
                          >
                            View Receipt
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
              <span className="font-brand font-bold text-base text-slate-100">
                {editingCustomer ? 'Edit Customer Record' : 'Register New Customer'}
              </span>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Full / Business Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Global Logistics Ltd or Dennis Amponsah"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Phone / WhatsApp *</label>
                  <input
                    type="text"
                    required
                    placeholder="+233 24 592 9496"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as CustomerCategory)}
                    className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                  >
                    <option value="Corporate">Corporate</option>
                    <option value="Individual">Individual</option>
                    <option value="Training Student">Training Student</option>
                    <option value="Institutional">Institutional</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Email Address</label>
                <input
                  type="email"
                  placeholder="client@example.com"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Physical Address / City</label>
                <input
                  type="text"
                  placeholder="Accra – Abeka, Ghana"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Notes / Preferences</label>
                <textarea
                  rows={2}
                  placeholder="Additional customer details, special requirements, etc."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>{editingCustomer ? 'Save Changes' : 'Register Customer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Deletion Confirmation Modal */}
      {customerToDelete && (() => {
        const linkedOrders = transactions.filter((t) => t.customerId === customerToDelete.id);
        const linkedReceipts = receipts.filter(
          (r) => (r as any).customerId === customerToDelete.id || r.snapshot?.customer?.id === customerToDelete.id
        );
        const hasFinancialHistory = linkedOrders.length > 0 || linkedReceipts.length > 0;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#121622] border border-red-500/30 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col my-auto text-slate-100">
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-800 bg-gradient-to-r from-red-950/40 via-[#181d2c] to-slate-900 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-heading font-extrabold text-base text-slate-100">
                      Delete Customer Record
                    </h3>
                    <p className="text-xs text-slate-400">
                      Data validation & archive protection check
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => !isDeleting && setCustomerToDelete(null)}
                  disabled={isDeleting}
                  aria-label="Close deletion modal"
                  className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4">
                {/* Primary Question */}
                <div className="text-sm font-semibold text-slate-200">
                  Are you sure you want to delete this customer? This action cannot be undone.
                </div>

                {/* Customer Snapshot Box */}
                <div className="bg-[#181f2f] border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between items-center border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Customer Name:</span>
                    <span className="font-bold text-slate-100 font-heading text-sm">{customerToDelete.name}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Phone:</span>
                    <span className="font-mono text-slate-200">{customerToDelete.phone}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Category:</span>
                    <span className="text-amber-400 font-medium">{customerToDelete.category}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Total Purchases:</span>
                    <span className="font-mono text-slate-200">
                      GH₵ {(customerToDelete.totalPurchases || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Outstanding Balance:</span>
                    <span className="font-mono font-bold text-amber-400">
                      GH₵ {(customerToDelete.outstandingBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Data Protection / Archival Notice */}
                {hasFinancialHistory ? (
                  <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Financial Records Protection Notice</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      This customer is linked to <strong>{linkedOrders.length} service order(s)</strong> and <strong>{linkedReceipts.length} payment receipt(s)</strong>.
                      To protect enterprise audit trails, tax ledgers, and payment history, all historical financial records will remain 100% intact.
                      Confirming will safely archive this customer from active management directories.
                    </p>
                  </div>
                ) : (
                  <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3.5 text-xs text-slate-300">
                    This customer has no historical orders or receipts. Confirming will permanently remove this customer from the database.
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-800 bg-[#0e121b] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCustomerToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg shadow-lg transition disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>{hasFinancialHistory ? 'Archive & Remove Customer' : 'Confirm Delete Customer'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
