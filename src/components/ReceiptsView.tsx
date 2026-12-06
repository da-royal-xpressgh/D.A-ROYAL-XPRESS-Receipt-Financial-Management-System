import React, { useState } from 'react';
import { Receipt, Payment, CompanySettings, UserRole } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { formatGhanaDate, formatGhanaDateTime } from '../utils/date';
import {
  FileText,
  Search,
  Printer,
  Download,
  Share2,
  Ban,
  Clock,
  CheckCircle,
  AlertTriangle,
  Eye,
  ShieldAlert,
  X,
  Loader2,
  Trash2,
  Archive,
} from 'lucide-react';

interface ReceiptsViewProps {
  receipts: Receipt[];
  payments?: Payment[];
  settings: CompanySettings;
  onRefresh: () => void;
  onViewReceipt: (receipt: Receipt) => void;
  onDeliverReceipt: (receipt: Receipt) => void;
  userRole: UserRole;
  canCreateReceipt?: boolean;
}

export const ReceiptsView: React.FC<ReceiptsViewProps> = ({
  receipts,
  payments = [],
  settings,
  onRefresh,
  onViewReceipt,
  onDeliverReceipt,
  userRole,
  canCreateReceipt = true,
}) => {
  const [generatingPaymentId, setGeneratingPaymentId] = useState<string | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');

  // Void Receipt Modal State
  const [receiptToVoid, setReceiptToVoid] = useState<Receipt | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  // Admin Delete / Clear All States
  const [receiptToDelete, setReceiptToDelete] = useState<Receipt | null>(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [clearConfirmInput, setClearConfirmInput] = useState('');
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredReceipts = receipts.filter((r) => {
    const cust = r.snapshot?.customer;
    const txn = r.snapshot?.transaction;
    const pay = r.snapshot?.payment;

    const matchesSearch =
      r.receiptNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (cust?.name && cust.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (cust?.phone && cust.phone.includes(searchTerm)) ||
      (cust?.email && cust.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (txn?.reference && txn.reference.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (txn?.items && txn.items.some((i) => i.name.toLowerCase().includes(searchTerm.toLowerCase()))) ||
      r.staffName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCurrency = currencyFilter === 'all' || txn?.currency === currencyFilter;
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchesMethod = methodFilter === 'all' || pay?.paymentMethod === methodFilter;

    return matchesSearch && matchesCurrency && matchesStatus && matchesMethod;
  });

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptToVoid || !voidReason.trim()) {
      setVoidError('Traceable reason is required to void this receipt.');
      return;
    }

    try {
      setIsVoiding(true);
      setVoidError(null);
      await api.voidReceipt(receiptToVoid.id, voidReason.trim());
      setReceiptToVoid(null);
      setVoidReason('');
      onRefresh();
    } catch (err: any) {
      setVoidError(err.message || 'Failed to void receipt');
    } finally {
      setIsVoiding(false);
    }
  };

  const handleConfirmDeleteReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptToDelete) return;
    try {
      setIsActionLoading(true);
      setActionError(null);
      await api.deleteReceipt(receiptToDelete.id);
      setReceiptToDelete(null);
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || 'Failed to remove receipt.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmClearAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clearConfirmInput.trim() !== 'CLEAR') {
      setActionError('Please type CLEAR exactly to confirm bulk removal.');
      return;
    }
    try {
      setIsActionLoading(true);
      setActionError(null);
      await api.clearAllReceipts('CLEAR');
      setIsClearAllModalOpen(false);
      setClearConfirmInput('');
      onRefresh();
    } catch (err: any) {
      setActionError(err.message || 'Failed to clear receipt history.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const pendingPayments = payments.filter((p) => !p.receiptId && p.paymentType !== 'Refund');

  const handleGenerateOfficialReceipt = async (paymentId: string) => {
    if (generatingPaymentId) return;
    try {
      setGeneratingPaymentId(paymentId);
      setIssueError(null);
      const res = await api.generateReceipt({ paymentId });
      onRefresh();
      onViewReceipt(res.receipt);
    } catch (err: any) {
      setIssueError(err.message || 'Failed to issue official receipt.');
    } finally {
      setGeneratingPaymentId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Official Receipts & Audit History
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable snapshots of historical transactions, payments, and client deliveries
          </p>
        </div>

        {/* Admin Clear All Button */}
        {userRole === 'admin' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsClearAllModalOpen(true);
                setClearConfirmInput('');
                setActionError(null);
              }}
              disabled={receipts.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 hover:text-white text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
              title="Clear all active receipt records from view (Admin only)"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Clear All Receipts</span>
            </button>
          </div>
        )}
      </div>

      {/* Recorded Payments Awaiting Official Receipt */}
      {pendingPayments.length > 0 && (
        <div className="bg-[#141824] border border-[#d4af37]/35 rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-heading font-bold text-sm text-[#f5cf58] flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Recorded Payments Awaiting Official Receipt ({pendingPayments.length})</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                These payments are recorded in the financial ledger. Issue official sequential receipts individually when ready.
              </p>
            </div>
          </div>

          {issueError && (
            <div className="p-2.5 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{issueError}</span>
            </div>
          )}

          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg overflow-hidden bg-[#10131c]">
            {pendingPayments.map((p) => {
              const sym = OFFICIAL_COMPANY_INFO.currencySymbols[p.currency] || p.currency;
              return (
                <div
                  key={p.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-800/30 transition"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-slate-100">
                        {p.transactionReference || p.transactionId}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/40">
                        {p.paymentType} · {p.paymentMethod}
                      </span>
                    </div>
                    <div className="text-slate-300 font-medium mt-0.5">{p.customerName}</div>
                    <div className="text-[11px] text-slate-500">
                      Recorded {formatGhanaDateTime(p.createdAt)} · Staff: {p.staffName || 'Staff'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="font-mono font-bold text-emerald-400 text-sm">
                      {sym}{' '}
                      {Number(p.amount || 0).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                      })}
                    </div>
                    {canCreateReceipt && (
                      <button
                        type="button"
                        disabled={generatingPaymentId === p.id}
                        onClick={() => handleGenerateOfficialReceipt(p.id)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition disabled:opacity-50 whitespace-nowrap"
                      >
                        {generatingPaymentId === p.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileText className="w-3.5 h-3.5" />
                        )}
                        <span>Generate Official Receipt</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        <div className="relative sm:col-span-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search receipt #, customer, or phone..."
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
            <option value="all">All Statuses</option>
            <option value="Paid">Fully Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Voided">Voided</option>
          </select>
        </div>

        <div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="w-full bg-[#181e2b] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]"
          >
            <option value="all">All Payment Methods</option>
            <option value="Mobile Money">Mobile Money</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-[#141824] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#10131c] text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <th className="py-3 px-4 font-bold">Receipt Number & Date</th>
                <th className="py-3 px-4 font-bold">Customer Details</th>
                <th className="py-3 px-4 font-bold">Payment Mode</th>
                <th className="py-3 px-4 font-bold text-right">Amount Paid</th>
                <th className="py-3 px-4 font-bold text-right">Remaining Balance</th>
                <th className="py-3 px-4 font-bold text-center">Status</th>
                <th className="py-3 px-4 font-bold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 italic">
                    No matching receipts found.
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((r) => {
                  const cust = r.snapshot?.customer;
                  const txn = r.snapshot?.transaction;
                  const pay = r.snapshot?.payment;
                  const sym =
                    OFFICIAL_COMPANY_INFO.currencySymbols[txn?.currency || 'GHS'] ||
                    txn?.currency ||
                    'GH₵';

                  const isVoided = r.status === 'Voided';

                  return (
                    <tr
                      key={r.id}
                      className={`hover:bg-slate-800/40 transition ${
                        isVoided ? 'opacity-60 bg-red-950/10' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => onViewReceipt(r)}
                          className="font-mono font-bold text-sm text-[#f5cf58] hover:underline block text-left"
                        >
                          {r.receiptNumber}
                        </button>
                        <div className="text-[10.5px] text-slate-500">
                          {formatGhanaDateTime(r.issueDate || r.createdAt)} · Staff: {r.staffName || 'Staff'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-100">{cust?.name || 'Customer'}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{cust?.phone}</div>
                        {txn?.items && txn.items.length > 0 && (
                          <div
                            className="text-[11px] text-amber-300/90 font-medium mt-0.5 line-clamp-1"
                            title={txn.items.map((i) => i.name).join(', ')}
                          >
                            {txn.items.map((i) => i.name).join(', ')}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500 font-mono">Ref: {txn?.reference}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-200">{pay?.paymentType || (r as any).paymentType || 'Settlement'}</div>
                        <div className="text-[11px] text-slate-400">{pay?.paymentMethod || (r as any).paymentMethod || 'Payment'}</div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400 text-sm">
                        {sym} {Number(pay?.amountPaidThisReceipt ?? (pay as any)?.amount ?? r.amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold">
                        <span className={Number(pay?.remainingBalance ?? (pay as any)?.balanceRemaining ?? r.balanceRemaining ?? 0) > 0 ? 'text-amber-400' : 'text-slate-400'}>
                          {sym} {Number(pay?.remainingBalance ?? (pay as any)?.balanceRemaining ?? r.balanceRemaining ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${
                            r.status === 'Paid'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : r.status === 'Partially Paid'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-red-950 text-red-400 border border-red-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => onViewReceipt(r)}
                            className="p-1.5 text-slate-300 hover:text-white bg-slate-800 rounded hover:bg-slate-700 transition"
                            title="Preview / Export (PDF, JPEG, PNG)"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onDeliverReceipt(r)}
                            className="p-1.5 text-amber-300 hover:text-white bg-amber-950/60 border border-amber-800/40 rounded hover:bg-amber-900/60 transition"
                            title="Deliver to Client (Email / WhatsApp)"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>

                          {!isVoided && userRole !== 'staff' && (
                            <button
                              onClick={() => {
                                setReceiptToVoid(r);
                                setVoidReason('');
                                setVoidError(null);
                              }}
                              className="p-1.5 text-slate-500 hover:text-red-400 bg-slate-800 rounded hover:bg-slate-700 transition"
                              title="Void Receipt"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {userRole === 'admin' && (
                            <button
                              onClick={() => {
                                setReceiptToDelete(r);
                                setActionError(null);
                              }}
                              className="p-1.5 text-slate-500 hover:text-rose-400 bg-slate-800 rounded hover:bg-slate-700 transition"
                              title="Remove / Archive Receipt (Admin only)"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-400/80 hover:text-rose-400" />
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

      {/* Void Receipt Modal (Manager & Admin only) */}
      {receiptToVoid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md bg-[#121620] border border-red-500/40 rounded-xl shadow-2xl flex flex-col my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-red-950/30 rounded-t-xl shrink-0">
              <div className="flex items-center gap-2 text-red-400">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span className="font-brand font-bold text-base text-slate-100">
                  Void Receipt #{receiptToVoid.receiptNumber}
                </span>
              </div>
              <button
                onClick={() => setReceiptToVoid(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmVoid} className="p-5 space-y-4 text-xs">
              {voidError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{voidError}</span>
                </div>
              )}

              <p className="text-slate-300">
                Voiding this receipt will mark it as void in historical records, adjust the linked
                transaction balance, and permanently log your user identity in the audit ledger.
              </p>

              <div>
                <label className="font-semibold text-slate-200 block mb-1">
                  Traceable Justification / Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Specify why this receipt is being voided (e.g. accidental double entry, payment refund, cashier error)..."
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="w-full bg-[#181e2b] border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptToVoid(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVoiding}
                  className="flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 text-white font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isVoiding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                  <span>Authorize Void</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Administrator Individual Receipt Removal */}
      {receiptToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md bg-[#121620] border border-rose-500/40 rounded-xl shadow-2xl flex flex-col my-auto overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-rose-950/30">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                <Trash2 className="w-4 h-4" />
                <span>Remove Receipt #{receiptToDelete.receiptNumber}</span>
              </div>
              <button
                onClick={() => setReceiptToDelete(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDeleteReceipt} className="p-5 space-y-4 text-xs">
              {actionError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div className="bg-slate-900/80 p-3.5 rounded-lg border border-slate-800 space-y-1.5 text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Receipt Number:</span>
                  <span className="font-mono font-bold text-amber-300">{receiptToDelete.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Customer:</span>
                  <span className="font-medium text-slate-100">{receiptToDelete.snapshot?.customer?.name || 'Customer'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment Amount:</span>
                  <span className="font-mono font-bold text-emerald-400">
                    {receiptToDelete.snapshot?.transaction?.currency || 'GHS'} {receiptToDelete.snapshot?.payment?.amountPaidThisReceipt?.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Issued Date:</span>
                  <span>{formatGhanaDate(receiptToDelete.issueDate || receiptToDelete.createdAt)}</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-850 border border-slate-800 text-slate-300 space-y-1 text-[11px]">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Archive className="w-3.5 h-3.5 text-amber-400" />
                  <span>Statutory Accounting Retention Compliance</span>
                </div>
                <p className="text-slate-400">
                  This action clears the receipt from active view and archives it for financial compliance. The original payment record, transaction history, customer ledger balance, and audit trail remain permanently preserved.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptToDelete(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-rose-700 hover:bg-rose-600 text-white font-bold rounded-lg shadow transition disabled:opacity-50"
                >
                  {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Confirm Removal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Administrator Clear All Receipts */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md bg-[#121620] border border-rose-500/40 rounded-xl shadow-2xl flex flex-col my-auto overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-rose-950/40">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                <span>Bulk Clear Receipt History (Administrator Only)</span>
              </div>
              <button
                onClick={() => setIsClearAllModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmClearAll} className="p-5 space-y-4 text-xs">
              {actionError && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <p className="text-slate-300">
                You are about to clear all active receipt records from the visible Receipt History.
              </p>

              <div className="p-3.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 text-slate-300 text-[11px]">
                <div className="font-semibold text-amber-300">Preserved Records & Compliance Guarantee:</div>
                <ul className="list-disc list-inside space-y-1 text-slate-400">
                  <li>Underlying payment transactions are <strong>NOT</strong> deleted.</li>
                  <li>Customer ledger balances and debts remain <strong>100% accurate</strong>.</li>
                  <li>Service orders and deliverables are <strong>NOT</strong> affected.</li>
                  <li>Receipt records are archived with administrator signature, timestamp, and audit logging.</li>
                </ul>
              </div>

              <div>
                <label className="font-semibold text-rose-300 block mb-1">
                  Type <span className="font-mono text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">CLEAR</span> to authorize bulk removal:
                </label>
                <input
                  type="text"
                  required
                  value={clearConfirmInput}
                  onChange={(e) => setClearConfirmInput(e.target.value)}
                  placeholder="Type CLEAR in capital letters"
                  className="w-full bg-[#181e2b] border border-rose-500/60 rounded-lg p-2.5 text-slate-100 font-mono focus:outline-none focus:border-rose-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsClearAllModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading || clearConfirmInput.trim() !== 'CLEAR'}
                  className="flex items-center gap-2 px-5 py-2.5 bg-rose-700 hover:bg-rose-600 disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold rounded-lg shadow transition"
                >
                  {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>Authorize Bulk Clear</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
