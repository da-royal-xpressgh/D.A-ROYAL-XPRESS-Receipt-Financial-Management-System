import React, { useState } from 'react';
import { Transaction, PaymentMethod, PaymentType, Payment, Receipt } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { getTodayDateInput } from '../utils/date';
import {
  CreditCard,
  Banknote,
  Smartphone,
  Building,
  CheckCircle,
  AlertTriangle,
  X,
  Loader2,
  FileText,
  WifiOff,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface RecordPaymentModalProps {
  transaction: Transaction;
  canIssueReceipt?: boolean;
  onClose: () => void;
  onPaymentRecorded: (updatedTxn: Transaction, payment: Payment) => void;
  onReceiptGenerated: (receipt: Receipt) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  transaction,
  canIssueReceipt = true,
  onClose,
  onPaymentRecorded,
  onReceiptGenerated,
}) => {
  const isOnline = useOnlineStatus();
  const currencySymbol =
    OFFICIAL_COMPANY_INFO.currencySymbols[transaction.currency] || transaction.currency;

  const remainingBalance = Number(transaction.outstandingBalance || 0);

  const [amount, setAmount] = useState<string>(
    remainingBalance > 0 ? String(remainingBalance) : '0'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Mobile Money');
  const [paymentType, setPaymentType] = useState<PaymentType>(
    transaction.amountPaid === 0 ? 'Deposit' : remainingBalance > 0 ? 'Instalment' : 'Full Payment'
  );
  const [paymentDate, setPaymentDate] = useState<string>(() => getTodayDateInput());
  const [referenceNote, setReferenceNote] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingReceipt, setIsGeneratingReceipt] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [recordedState, setRecordedState] = useState<{
    payment: Payment;
    transaction: Transaction;
  } | null>(null);

  const numAmount = Number(amount) || 0;
  const newBalance = Math.max(0, remainingBalance - numAmount);
  const isValidAmount = numAmount > 0 && numAmount <= remainingBalance + 0.001;

  const rotateKey = () => {
    setIdempotencyKey(`pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isValidAmount) {
      if (numAmount > remainingBalance) {
        setErrorMsg(
          `Payment amount (${currencySymbol} ${numAmount.toFixed(2)}) cannot exceed remaining balance (${currencySymbol} ${remainingBalance.toFixed(2)}).`
        );
      } else {
        setErrorMsg('Please specify a valid payment amount greater than zero.');
      }
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      const res = await api.recordPayment({
        transactionId: transaction.id,
        amount: numAmount,
        paymentMethod,
        paymentType,
        paymentDate,
        referenceNote: referenceNote.trim(),
        idempotencyKey,
      });

      setRecordedState({
        payment: res.payment,
        transaction: res.transaction,
      });
      onPaymentRecorded(res.transaction, res.payment);
    } catch (err: any) {
      setErrorMsg(err.message || 'Payment recording failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateReceiptNow = async () => {
    if (!recordedState || isGeneratingReceipt) return;
    try {
      setIsGeneratingReceipt(true);
      setErrorMsg(null);
      const res = await api.generateReceipt({
        paymentId: recordedState.payment.id,
        notes: referenceNote.trim() || undefined,
      });
      onReceiptGenerated(res.receipt);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to generate official receipt.');
      setIsGeneratingReceipt(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-brand font-bold text-lg text-slate-100">
                {recordedState ? 'Payment Recorded' : 'Record Payment / Deposit'}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 bg-[#d4af37]/15 text-[#f5cf58] border border-[#d4af37]/30 rounded font-semibold">
                {transaction.reference}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Customer: <span className="text-slate-200 font-medium">{transaction.customerName}</span>
            </p>
            {transaction.items && transaction.items.length > 0 && (
              <p className="text-[11px] text-amber-300 font-semibold mt-0.5 line-clamp-1">
                Service: {transaction.items.map((i) => i.name).join(', ')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 2: Explicit Post-Payment Receipt Generation Choice */}
        {recordedState ? (
          <div className="p-5 sm:p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-emerald-300 text-sm">
                  Payment Recorded Successfully
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {currencySymbol}{' '}
                  {Number(recordedState.payment.amount || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}{' '}
                  ({recordedState.payment.paymentType} via {recordedState.payment.paymentMethod}) has been posted to{' '}
                  <span className="font-mono text-white">{transaction.reference}</span>.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-[#161c28] rounded-lg border border-slate-800 grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Amount Recorded
                </span>
                <div className="font-mono font-bold text-emerald-400 mt-0.5">
                  {currencySymbol}{' '}
                  {Number(recordedState.payment.amount || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  New Balance Due
                </span>
                <div className="font-mono font-bold text-amber-400 mt-0.5">
                  {currencySymbol}{' '}
                  {Number(recordedState.transaction.outstandingBalance || 0).toLocaleString(
                    'en-US',
                    { minimumFractionDigits: 2 }
                  )}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Receipt Status
                </span>
                <div className="font-semibold text-amber-300 mt-0.5">Not Issued Yet</div>
              </div>
            </div>

            <div className="p-3 bg-slate-900/90 rounded-lg border border-slate-800 flex items-start gap-2 text-slate-300 text-[11px]">
              <FileText className="w-4 h-4 text-[#d4af37] shrink-0 mt-0.5" />
              <span>
                You can issue the official sequential receipt now or generate it later from the Receipts History or Transaction Details ledger.
              </span>
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isGeneratingReceipt}
                className="px-4 py-2 text-slate-300 hover:text-white rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition"
              >
                Done (Generate Receipt Later)
              </button>

              {canIssueReceipt && (
                <button
                  type="button"
                  onClick={handleGenerateReceiptNow}
                  disabled={isGeneratingReceipt || !isOnline}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] font-bold rounded-lg shadow-lg transition disabled:opacity-50"
                >
                  {isGeneratingReceipt ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ReceiptIcon className="w-4 h-4" />
                  )}
                  <span>Generate Official Receipt</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Step 1: Payment Entry Form */
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Balance Status Card */}
            <div className="p-3.5 bg-[#161c28] rounded-lg border border-slate-800 grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Total Value
                </span>
                <div className="font-mono font-semibold text-slate-200 mt-0.5">
                  {currencySymbol}{' '}
                  {transaction.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Already Paid
                </span>
                <div className="font-mono font-semibold text-emerald-400 mt-0.5">
                  {currencySymbol}{' '}
                  {transaction.amountPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Remaining Due
                </span>
                <div className="font-mono font-bold text-amber-400 mt-0.5">
                  {currencySymbol}{' '}
                  {remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Payment Amount & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="font-semibold text-slate-300">
                    Payment Amount ({transaction.currency})
                  </label>
                  <div className="space-x-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAmount((remainingBalance * 0.5).toFixed(2));
                        setPaymentType('Deposit');
                        rotateKey();
                      }}
                      className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded text-amber-300"
                    >
                      50% Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAmount(remainingBalance.toFixed(2));
                        setPaymentType(transaction.amountPaid > 0 ? 'Balance Payment' : 'Full Payment');
                        rotateKey();
                      }}
                      className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded text-emerald-300"
                    >
                      Full Balance
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute left-3 top-2.5 font-mono font-bold text-amber-400 text-sm">
                    {currencySymbol}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={remainingBalance}
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      rotateKey();
                    }}
                    required
                    className="w-full bg-[#161b26] border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-slate-100 font-mono text-base font-bold focus:outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Payment Date</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => {
                    setPaymentDate(e.target.value);
                    rotateKey();
                  }}
                  required
                  className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-2.5 py-2.5 text-slate-100 focus:outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400 -mt-1">
              <span>Remaining balance after this payment:</span>
              <span
                className={`font-mono font-semibold ${
                  newBalance === 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {currencySymbol} {newBalance.toFixed(2)}
              </span>
            </div>

            {/* Payment Type Selection */}
            <div>
              <label className="font-semibold text-slate-300 block mb-1.5">Payment Type</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Deposit', 'Instalment', 'Full Payment'] as PaymentType[]).map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setPaymentType(t)}
                    className={`py-2 px-2.5 rounded-lg border text-center transition font-semibold text-xs ${
                      paymentType === t
                        ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f5cf58]'
                        : 'bg-[#161b26] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method Selection */}
            <div>
              <label className="font-semibold text-slate-300 block mb-1.5">Payment Method</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { method: 'Mobile Money' as PaymentMethod, icon: Smartphone, label: 'Mobile Money' },
                  { method: 'Bank Transfer' as PaymentMethod, icon: Building, label: 'Bank Transfer' },
                  { method: 'Cash' as PaymentMethod, icon: Banknote, label: 'Cash' },
                  { method: 'Card' as PaymentMethod, icon: CreditCard, label: 'Card' },
                ].map(({ method, icon: Icon, label }) => (
                  <button
                    type="button"
                    key={method}
                    onClick={() => {
                      setPaymentMethod(method);
                      rotateKey();
                    }}
                    className={`p-2.5 rounded-lg border text-center transition flex flex-col items-center gap-1 text-[11px] font-semibold ${
                      paymentMethod === method
                        ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f5cf58]'
                        : 'bg-[#161b26] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Reference Note */}
            <div>
              <label className="font-semibold text-slate-300 block mb-1">
                Payment Reference / Transaction Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. MTN MoMo Ref #MM-884920, or Cheque #004128"
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
                className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            {/* Decoupled Workflow Notice */}
            <div className="p-3 bg-slate-900/90 rounded-lg border border-slate-800 flex items-center gap-2 text-slate-300 text-[11px]">
              <FileText className="w-4 h-4 text-[#d4af37] shrink-0" />
              <span>
                Recording this payment updates the transaction balance without automatically issuing a receipt. You may generate the official receipt immediately after saving or later.
              </span>
            </div>

            {/* Offline Warning */}
            {!isOnline && (
              <div className="p-3 bg-amber-950/50 border border-amber-500/40 rounded-lg flex items-center gap-2 text-xs text-amber-200">
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Network connection required to record transactions or issue receipts.</span>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting || !isValidAmount || !isOnline}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] font-bold rounded-lg shadow-lg transition disabled:opacity-50"
                title={!isOnline ? 'Network connection required to record payments' : undefined}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                <span>Record Payment</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
