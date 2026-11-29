import React, { useState } from 'react';
import { Transaction, PaymentMethod, PaymentType, Receipt } from '../types';
import { api } from '../services/api';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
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
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface RecordPaymentModalProps {
  transaction: Transaction;
  onClose: () => void;
  onPaymentSuccess: (receipt: Receipt, updatedTxn: Transaction) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  transaction,
  onClose,
  onPaymentSuccess,
}) => {
  const isOnline = useOnlineStatus();
  const currencySymbol =
    OFFICIAL_COMPANY_INFO.currencySymbols[transaction.currency] || transaction.currency;

  const remainingBalance = Number(transaction.outstandingBalance || 0);

  // Default suggested payment amount: remaining balance, or deposit amount
  const [amount, setAmount] = useState<string>(
    remainingBalance > 0 ? String(remainingBalance) : '0'
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Mobile Money');
  const [paymentType, setPaymentType] = useState<PaymentType>(
    transaction.amountPaid === 0 ? 'Deposit' : remainingBalance > 0 ? 'Instalment' : 'Full Payment'
  );
  const [referenceNote, setReferenceNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const numAmount = Number(amount) || 0;
  const newBalance = Math.max(0, remainingBalance - numAmount);

  // Validation
  const isValidAmount = numAmount > 0 && numAmount <= remainingBalance + 0.001;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        referenceNote: referenceNote.trim(),
      });

      onPaymentSuccess(res.receipt, res.transaction);
    } catch (err: any) {
      setErrorMsg(err.message || 'Payment recording failed');
      setIsSubmitting(false);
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
                Record Payment / Deposit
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
                Paying for: {transaction.items.map((i) => i.name).join(', ')}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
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
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Value</span>
              <div className="font-mono font-semibold text-slate-200 mt-0.5">
                {currencySymbol} {transaction.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Already Paid</span>
              <div className="font-mono font-semibold text-emerald-400 mt-0.5">
                {currencySymbol} {transaction.amountPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Remaining Due</span>
              <div className="font-mono font-bold text-amber-400 mt-0.5">
                {currencySymbol} {remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Quick Preset Buttons */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-semibold text-slate-300">Payment Amount ({transaction.currency})</label>
              <div className="space-x-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAmount((remainingBalance * 0.5).toFixed(2));
                    setPaymentType('Deposit');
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
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full bg-[#161b26] border border-slate-700 rounded-lg pl-10 pr-3 py-2 text-slate-100 font-mono text-base font-bold focus:outline-none focus:border-[#d4af37]"
              />
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400 mt-1">
              <span>Remaining balance after this payment:</span>
              <span className={`font-mono font-semibold ${newBalance === 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                {currencySymbol} {newBalance.toFixed(2)}
              </span>
            </div>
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
                  onClick={() => setPaymentMethod(method)}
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

          {/* Receipt Generation Notice */}
          <div className="p-3 bg-slate-900/90 rounded-lg border border-slate-800 flex items-center gap-2 text-slate-300 text-[11px]">
            <FileText className="w-4 h-4 text-[#d4af37] shrink-0" />
            <span>
              An official sequential receipt (e.g. DARX-REC-2026-XXXXXX) will automatically be generated and logged upon confirmation.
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
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              <span>Record Payment & Issue Receipt</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
