import React from 'react';
import { Receipt } from '../types';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { ShieldCheck, Globe, Mail, Phone, MapPin, Calendar } from 'lucide-react';

interface ReceiptDocumentProps {
  receipt: Receipt;
  id?: string;
  className?: string;
}

export const ReceiptDocument: React.FC<ReceiptDocumentProps> = ({
  receipt,
  id = 'darx-receipt-print-area',
  className = '',
}) => {
  const { snapshot, receiptNumber, issueDate, staffName, status, notes, voidReason, voidedAt, voidedBy, createdAt } = receipt;
  const company = snapshot.company || OFFICIAL_COMPANY_INFO;
  const customer = snapshot.customer;
  const transaction = snapshot.transaction;
  const payment = snapshot.payment;

  const currencySymbol =
    OFFICIAL_COMPANY_INFO.currencySymbols[transaction.currency] || transaction.currency;

  // Separate user-selected transaction calendar date from creation timestamp
  const rawDateStr = transaction.transactionDate || issueDate || createdAt || new Date().toISOString();
  const parseableDate = rawDateStr.includes('T') ? rawDateStr : `${rawDateStr}T12:00:00`;
  const formattedDate = new Date(parseableDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const isVoided = status === 'Voided';

  const isTrainingCourse = transaction.items.some(
    (item) =>
      item.category === 'AI and Technology Training' ||
      item.name.toLowerCase().includes('masterclass') ||
      item.name.toLowerCase().includes('course') ||
      item.name.toLowerCase().includes('level') ||
      item.name.toLowerCase().includes('training')
  );

  return (
    <div
      id={id}
      className={`font-sans p-8 sm:p-10 max-w-3xl mx-auto rounded-sm relative print:shadow-none print:border-none print:p-6 ${className}`}
      style={{
        backgroundColor: '#ffffff',
        color: '#0f172a',
        borderColor: '#e2e8f0',
        borderWidth: '1px',
        borderStyle: 'solid',
        minHeight: '1000px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Void watermark if voided */}
      {isVoided && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 overflow-hidden"
          style={{ opacity: 0.2 }}
        >
          <div
            className="transform -rotate-45 font-black text-7xl sm:text-8xl tracking-widest px-12 py-4 rounded-xl uppercase select-none"
            style={{
              borderColor: '#dc2626',
              borderWidth: '8px',
              borderStyle: 'solid',
              color: '#dc2626',
            }}
          >
            VOIDED
          </div>
        </div>
      )}

      {/* Top Gold & Dark Accent Bar */}
      <div
        className="h-2 w-full mb-6 rounded-t"
        style={{
          background: 'linear-gradient(to right, #12151b, #d4af37, #12151b)',
        }}
      />

      {/* Header Section */}
      <div
        className="flex flex-col sm:flex-row justify-between items-start gap-6 pb-6"
        style={{ borderBottom: '1px solid #e2e8f0' }}
      >
        <div className="space-y-1 max-w-sm">
          {company.logoUrl ? (
            <img
              src={company.logoUrl}
              alt={company.companyName}
              className="h-16 max-w-[200px] object-contain mb-2"
            />
          ) : (
            <div className="flex items-center gap-2 mb-2">
              <div
                className="w-10 h-10 rounded flex items-center justify-center"
                style={{ backgroundColor: '#12151b', border: '1px solid #d4af37' }}
              >
                <span className="font-brand font-bold text-sm" style={{ color: '#d4af37' }}>
                  D·A
                </span>
              </div>
              <span
                className="font-brand font-extrabold text-xl tracking-wider"
                style={{ color: '#12151b' }}
              >
                {company.companyName}
              </span>
            </div>
          )}
          <p
            className="text-[10px] font-bold tracking-[0.22em] uppercase"
            style={{ color: '#a88720' }}
          >
            {company.tagline || OFFICIAL_COMPANY_INFO.tagline}
          </p>
          <p className="text-[9.5px] font-medium tracking-wider" style={{ color: '#64748b' }}>
            {company.motto || OFFICIAL_COMPANY_INFO.motto}
          </p>
          <p className="text-[10.5px] italic mt-1 leading-relaxed" style={{ color: '#475569' }}>
            "{company.corporateStatement || OFFICIAL_COMPANY_INFO.corporateStatement}"
          </p>
          <div className="pt-2 text-[11px] space-y-0.5" style={{ color: '#475569' }}>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: '#a88720' }} />
              <span>{company.address || OFFICIAL_COMPANY_INFO.address}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: '#a88720' }} />
              <span>{(company.phoneNumbers || OFFICIAL_COMPANY_INFO.phoneNumbers).join(' · ')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: '#a88720' }} />
              <span>{company.email || OFFICIAL_COMPANY_INFO.email}</span>
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: '#a88720' }} />
              <a
                href={company.website || OFFICIAL_COMPANY_INFO.website}
                target="_blank"
                rel="noreferrer"
                className="hover:underline font-medium text-[10.5px] break-all"
                style={{ color: '#1e40af' }}
              >
                {company.website || OFFICIAL_COMPANY_INFO.website}
              </a>
            </div>
          </div>
        </div>

        {/* Receipt Badge and Details */}
        <div className="sm:text-right space-y-2 shrink-0">
          <div
            className="inline-block px-4 py-1.5 rounded text-right"
            style={{ backgroundColor: '#12151b', color: '#ffffff' }}
          >
            <span
              className="text-[10px] font-bold tracking-widest uppercase block"
              style={{ color: '#d4af37' }}
            >
              OFFICIAL RECEIPT
            </span>
            <span className="font-mono text-base font-bold tracking-wider">{receiptNumber}</span>
          </div>

          <div className="text-[12px] space-y-1" style={{ color: '#475569' }}>
            <div>
              <span style={{ color: '#94a3b8' }}>Transaction Date: </span>
              <span className="font-semibold" style={{ color: '#0f172a' }}>
                {formattedDate}
              </span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Txn Ref: </span>
              <span className="font-mono font-medium" style={{ color: '#0f172a' }}>
                {transaction.reference}
              </span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Issuer / Staff: </span>
              <span className="font-medium" style={{ color: '#0f172a' }}>
                {staffName}
              </span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Payment Status: </span>
              <span
                className="font-semibold inline-block px-2 py-0.5 rounded text-[11px]"
                style={
                  status === 'Paid'
                    ? { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #86efac' }
                    : status === 'Partially Paid'
                    ? { backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }
                    : status === 'Voided'
                    ? { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' }
                    : { backgroundColor: '#f1f5f9', color: '#1e293b', border: '1px solid #cbd5e1' }
                }
              >
                {status.toUpperCase()}
              </span>
            </div>
            <div>
              <span style={{ color: '#94a3b8' }}>Service Status: </span>
              <span className="font-medium" style={{ color: '#0f172a' }}>
                {transaction.orderStatus}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bill To & Customer Info */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5"
        style={{ borderBottom: '1px solid #e2e8f0' }}
      >
        <div>
          <span
            className="text-[10px] font-bold uppercase tracking-wider block mb-1"
            style={{ color: '#94a3b8' }}
          >
            RECEIVED FROM (CUSTOMER)
          </span>
          <h2
            className="font-semibold text-base leading-snug"
            style={{ color: '#0f172a' }}
          >
            {customer.name}
          </h2>
          <div className="text-[11.5px] space-y-0.5 mt-1" style={{ color: '#475569' }}>
            {customer.phone && (
              <p className="flex items-center gap-1">
                <span>Phone:</span>
                <span className="font-medium" style={{ color: '#0f172a' }}>
                  {customer.phone}
                </span>
              </p>
            )}
            {customer.email && (
              <p className="flex items-center gap-1">
                <span>Email:</span>
                <span style={{ color: '#0f172a' }}>{customer.email}</span>
              </p>
            )}
            <p style={{ color: '#64748b' }}>{customer.address || 'Accra, Ghana'}</p>
          </div>
        </div>

        <div
          className="sm:text-right p-3.5 rounded flex flex-col justify-center"
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <span
            className="text-[10px] font-bold uppercase tracking-wider block"
            style={{ color: '#64748b' }}
          >
            PAYMENT TYPE & METHOD
          </span>
          <div className="font-semibold text-sm mt-0.5" style={{ color: '#1e293b' }}>
            {payment.paymentType} · {payment.paymentMethod}
          </div>
          <div className="text-[11px] mt-1" style={{ color: '#64748b' }}>
            Transaction Currency:{' '}
            <span className="font-bold" style={{ color: '#0f172a' }}>
              {transaction.currency}
            </span>
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="py-5">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr
              className="uppercase text-[10px] tracking-wider"
              style={{
                borderBottom: '2px solid #0f172a',
                color: '#0f172a',
              }}
            >
              <th className="py-2.5 font-bold">#</th>
              <th className="py-2.5 font-bold">Product / Service Description</th>
              <th className="py-2.5 font-bold text-center">Qty</th>
              <th className="py-2.5 font-bold text-right">Unit Price ({currencySymbol})</th>
              <th className="py-2.5 font-bold text-right">Total ({currencySymbol})</th>
            </tr>
          </thead>
          <tbody>
            {transaction.items.map((item, idx) => (
              <tr key={item.id || idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td className="py-3 font-mono text-[11px]" style={{ color: '#94a3b8' }}>
                  {idx + 1}
                </td>
                <td className="py-3 pr-2">
                  <div className="font-semibold" style={{ color: '#0f172a' }}>
                    {item.name}
                  </div>
                  {item.description && (
                    <div className="text-[11px] leading-snug" style={{ color: '#64748b' }}>
                      {item.description}
                    </div>
                  )}
                  <span
                    className="text-[9.5px] font-medium tracking-wide"
                    style={{ color: '#a88720' }}
                  >
                    {item.category}
                  </span>
                </td>
                <td className="py-3 text-center font-medium" style={{ color: '#1e293b' }}>
                  {item.quantity}
                </td>
                <td className="py-3 text-right font-mono" style={{ color: '#334155' }}>
                  {item.unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-3 text-right font-semibold font-mono" style={{ color: '#0f172a' }}>
                  {item.lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Financial Settlement Breakdown */}
      <div
        className="pt-3 pb-6 flex flex-col sm:flex-row justify-between gap-6"
        style={{ borderTop: '1px solid #e2e8f0' }}
      >
        {/* Payment Summary Notes */}
        <div className="sm:w-1/2 text-[11.5px] space-y-2">
          {notes && (
            <div
              className="p-3 rounded"
              style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}
            >
              <span
                className="font-bold text-[10px] uppercase tracking-wider block mb-0.5"
                style={{ color: '#64748b' }}
              >
                Receipt Remarks
              </span>
              <p className="italic" style={{ color: '#334155' }}>
                {notes}
              </p>
            </div>
          )}

          {isVoided && voidReason && (
            <div
              className="p-3 rounded"
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
              }}
            >
              <span
                className="font-bold text-[10px] uppercase tracking-wider block mb-0.5"
                style={{ color: '#dc2626' }}
              >
                Void Audit Notice
              </span>
              <p className="text-xs">Reason: {voidReason}</p>
              <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>
                Voided on {new Date(voidedAt || '').toLocaleString()} by {voidedBy}
              </p>
            </div>
          )}

          <div className="text-[10.5px] pt-1" style={{ color: '#64748b' }}>
            <span className="font-semibold" style={{ color: '#334155' }}>
              Audit Verification:
            </span>{' '}
            Registered sequential receipt #{receiptNumber} in D.A ROYAL XPRESS financial records.
          </div>
        </div>

        {/* Calculation Totals */}
        <div className="sm:w-1/2 max-w-xs ml-auto space-y-1.5 text-[12px]">
          <div className="flex justify-between" style={{ color: '#475569' }}>
            <span>Subtotal:</span>
            <span className="font-mono" style={{ color: '#0f172a' }}>
              {currencySymbol}{' '}
              {transaction.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {transaction.discountAmount > 0 && (
            <div className="flex justify-between" style={{ color: '#15803d' }}>
              <span>Discount:</span>
              <span className="font-mono">
                - {currencySymbol}{' '}
                {transaction.discountAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {transaction.taxAmount > 0 && (
            <div className="flex justify-between" style={{ color: '#475569' }}>
              <span>Tax / VAT:</span>
              <span className="font-mono" style={{ color: '#0f172a' }}>
                + {currencySymbol}{' '}
                {transaction.taxAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          <div
            className="flex justify-between text-sm font-bold pt-1"
            style={{
              borderTop: '1px solid #cbd5e1',
              color: '#0f172a',
            }}
          >
            <span>Total Service Value:</span>
            <span className="font-mono">
              {currencySymbol}{' '}
              {transaction.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {/* Critical: Amount Paid on this Receipt vs Cumulative Paid vs Remaining */}
          <div
            className="p-3 rounded space-y-1.5 mt-2"
            style={{
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
            }}
          >
            <div
              className="flex justify-between font-bold text-sm"
              style={{ color: '#78350f' }}
            >
              <span>AMOUNT PAID NOW:</span>
              <span className="font-mono text-base" style={{ color: '#b45309' }}>
                {currencySymbol}{' '}
                {Number(
                  payment.amountPaidThisReceipt ?? (payment as any).amount ?? receipt.amount ?? 0
                ).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            <div
              className="flex justify-between text-[11px] pt-1"
              style={{
                borderTop: '1px solid #fde68a',
                color: '#92400e',
              }}
            >
              <span>Total Paid to Date:</span>
              <span className="font-mono font-medium">
                {currencySymbol}{' '}
                {Number(
                  payment.cumulativePaid ??
                    payment.amountPaidThisReceipt ??
                    (payment as any).amount ??
                    receipt.amount ??
                    0
                ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div
              className="flex justify-between text-[12px] font-bold pt-1"
              style={{
                borderTop: '1px solid #fde68a',
                color:
                  Number(payment.remainingBalance ?? (payment as any).balanceRemaining ?? 0) > 0
                    ? '#b91c1c'
                    : '#15803d',
              }}
            >
              <span>OUTSTANDING BALANCE:</span>
              <span className="font-mono text-sm">
                {currencySymbol}{' '}
                {Number(
                  payment.remainingBalance ?? (payment as any).balanceRemaining ?? 0
                ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Official Payment Acknowledgement & Customer Appreciation Message */}
      <div
        className="my-5 p-4 rounded-lg text-center"
        style={{
          backgroundColor: '#fafafa',
          border: '1px solid #e2e8f0',
          borderLeft: '4px solid #d4af37',
        }}
      >
        <p
          className="text-xs font-medium leading-relaxed"
          style={{ color: '#1e293b' }}
        >
          {isTrainingCourse
            ? 'Thank you for choosing D.A ROYAL XPRESS. We sincerely appreciate your trust in us and look forward to supporting your learning journey.'
            : 'Thank you for choosing D.A ROYAL XPRESS. We sincerely appreciate your trust in us and look forward to supporting your business with excellence and innovation.'}
        </p>
        <p
          className="font-brand font-bold text-xs tracking-widest uppercase mt-2"
          style={{ color: '#a88720' }}
        >
          Learn • Build • Innovate.
        </p>
      </div>

      {/* Terms & Conditions */}
      <div className="pt-4 pb-4" style={{ borderTop: '1px solid #e2e8f0' }}>
        <span
          className="text-[10px] font-bold uppercase tracking-wider block mb-1"
          style={{ color: '#64748b' }}
        >
          OFFICIAL TERMS & SETTLEMENT POLICIES
        </span>
        <div
          className="text-[10px] leading-relaxed whitespace-pre-line p-2.5 rounded"
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            color: '#475569',
          }}
        >
          {company.terms ||
            company.receiptTerms ||
            `1. Deposits confirm project orders and lock masterclass seat allocations.
2. Production prints, final source codes, framed plaques, and brand assets are delivered strictly upon 100% balance payment.
3. Official proof of payment. For inquiries or verification, contact +233 24 592 9496.`}
        </div>
      </div>

      {/* Signature and Authenticity Seal */}
      <div
        className="pt-6 pb-2 flex flex-col sm:flex-row justify-between items-end gap-6"
        style={{ borderTop: '1px solid #e2e8f0' }}
      >
        <div className="flex items-center gap-2 text-[10.5px]" style={{ color: '#64748b' }}>
          <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: '#a88720' }} />
          <div>
            <div className="font-bold" style={{ color: '#334155' }}>
              Digital Authenticity Verified
            </div>
            <div>D.A ROYAL XPRESS Enterprise Receipting Engine</div>
          </div>
        </div>

        <div className="text-center sm:text-right">
          <div
            className="inline-block w-52 pb-1 mb-1"
            style={{ borderBottom: '2px solid #0f172a' }}
          >
            <span
              className="font-brand font-bold text-sm tracking-wider block"
              style={{ color: '#12151b' }}
            >
              {company.founder || 'Amponsah Dennis, MIT'}
            </span>
          </div>
          <p
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: '#475569' }}
          >
            {company.signatureTitle || 'Founder & Lead AI Trainer'}
          </p>
          <p className="text-[9px]" style={{ color: '#94a3b8' }}>
            Authorized Official Signatory
          </p>
        </div>
      </div>

      {/* Bottom Footer Line */}
      <div
        className="mt-6 pt-3 flex flex-col sm:flex-row justify-between items-center text-[9.5px] gap-2"
        style={{
          borderTop: '1px solid #f1f5f9',
          color: '#94a3b8',
        }}
      >
        <span>© {new Date().getFullYear()} D.A ROYAL XPRESS. All Rights Reserved.</span>
        <span>Transforming Ideas into Digital Solutions for a Smarter Future.</span>
        <span>Accra – Abeka, Ghana</span>
      </div>
    </div>
  );
};
