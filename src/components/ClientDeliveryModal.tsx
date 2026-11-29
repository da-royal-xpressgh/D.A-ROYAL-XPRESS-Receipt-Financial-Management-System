import React, { useState, useEffect } from 'react';
import { Receipt, Customer, DeliveryChannel, ExportFormat, DeliveryLog } from '../types';
import { api } from '../services/api';
import {
  Mail,
  MessageSquare,
  Download,
  CheckCircle,
  AlertTriangle,
  X,
  Send,
  Loader2,
  ExternalLink,
  Share2,
} from 'lucide-react';

interface ClientDeliveryModalProps {
  receipt: Receipt;
  customers: Customer[];
  onClose: () => void;
  onDelivered?: (log: DeliveryLog) => void;
}

export const ClientDeliveryModal: React.FC<ClientDeliveryModalProps> = ({
  receipt,
  customers,
  onClose,
  onDelivered,
}) => {
  const initialCustomer =
    customers.find((c) => c.id === receipt.snapshot.customer.id) || {
      id: receipt.snapshot.customer.id || 'cust_temp',
      name: receipt.snapshot.customer.name,
      phone: receipt.snapshot.customer.phone,
      email: receipt.snapshot.customer.email,
      address: receipt.snapshot.customer.address,
      category: 'Corporate' as const,
      createdAt: '',
      updatedAt: '',
    };

  const [selectedCustomer, setSelectedCustomer] = useState<Customer>(initialCustomer);
  const [customerSearch, setCustomerSearch] = useState('');
  const [recipientContact, setRecipientContact] = useState(
    initialCustomer.email || initialCustomer.phone || ''
  );
  const [recipientPhone, setRecipientPhone] = useState(initialCustomer.phone || '');
  const [recipientEmail, setRecipientEmail] = useState(initialCustomer.email || '');
  const [channel, setChannel] = useState<DeliveryChannel>('Email');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('PDF');
  const [subject, setSubject] = useState(
    `Official Receipt #${receipt.receiptNumber} - D.A ROYAL XPRESS`
  );

  const defaultTemplate = `Dear ${selectedCustomer.name},

Thank you for doing business with D.A ROYAL XPRESS.

Please find attached your official receipt (${receipt.receiptNumber}) for your recent transaction (${receipt.snapshot.transaction.reference}).

We appreciate your trust and look forward to serving you again.

D.A ROYAL XPRESS
DESIGN • BRAND • PRINT • INNOVATE
Learn • Build • Innovate

+233 24 592 9496`;

  const [messageText, setMessageText] = useState(defaultTemplate);
  const [sending, setSending] = useState(false);
  const [resultLog, setResultLog] = useState<DeliveryLog | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Update template message when selected customer changes
  useEffect(() => {
    setMessageText(`Dear ${selectedCustomer.name},

Thank you for doing business with D.A ROYAL XPRESS.

Please find attached your official receipt (${receipt.receiptNumber}) for your recent transaction (${receipt.snapshot.transaction.reference}).

We appreciate your trust and look forward to serving you again.

D.A ROYAL XPRESS
DESIGN • BRAND • PRINT • INNOVATE
Learn • Build • Innovate

+233 24 592 9496`);

    if (channel === 'Email') {
      setRecipientContact(selectedCustomer.email || selectedCustomer.phone || '');
    } else {
      setRecipientContact(selectedCustomer.phone || selectedCustomer.email || '');
    }
  }, [selectedCustomer, channel, receipt]);

  const handleCustomerSelect = (c: Customer) => {
    setSelectedCustomer(c);
    setRecipientEmail(c.email || '');
    setRecipientPhone(c.phone || '');
  };

  const filteredCustomers = customerSearch.trim()
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
          c.phone.includes(customerSearch) ||
          c.email.toLowerCase().includes(customerSearch.toLowerCase())
      )
    : [];

  const handleExecuteDelivery = async () => {
    try {
      setSending(true);
      setErrorMsg(null);
      setDuplicateWarning(null);

      const targetContact = channel === 'Email' ? recipientEmail : recipientPhone;
      if (!targetContact) {
        throw new Error(
          channel === 'Email'
            ? 'Recipient email address is required.'
            : 'Recipient phone number is required.'
        );
      }

      // If WhatsApp channel, prepare deep link
      if (channel === 'WhatsApp') {
        const cleanPhone = recipientPhone.replace(/[^0-9]/g, '');
        const encodedText = encodeURIComponent(messageText);
        const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedText}`;
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      }

      // Record to backend delivery API
      const res = await api.sendDelivery({
        receiptNumber: receipt.receiptNumber,
        customerId: selectedCustomer.id,
        recipientContact: targetContact,
        channel,
        exportFormat,
        messageText,
      });

      setResultLog(res.log);
      if (res.duplicateWarning) {
        setDuplicateWarning(res.duplicateWarning);
      }
      if (onDelivered) {
        onDelivered(res.log);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Delivery dispatch failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-brand font-bold text-lg text-slate-100">
                Deliver Receipt to Client
              </span>
              <span className="font-mono text-xs px-2 py-0.5 bg-[#d4af37]/15 text-[#f5cf58] border border-[#d4af37]/30 rounded font-semibold">
                {receipt.receiptNumber}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Verified client receipt delivery engine & audit tracking
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Duplicate Delivery Warning */}
          {duplicateWarning && (
            <div className="p-3 bg-amber-950/60 border border-amber-500/50 rounded-lg text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Duplicate Delivery Alert</p>
                <p className="text-[11.5px] mt-0.5 text-amber-300/90">{duplicateWarning}</p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-lg text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Delivery Successful Report */}
          {resultLog && (
            <div className="p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-emerald-300">
                <CheckCircle className="w-4 h-4" />
                <span>Delivery Process Recorded ({resultLog.status})</span>
              </div>
              <p className="text-slate-300 text-[11.5px]">{resultLog.providerDetails}</p>
              <div className="text-[11px] text-slate-400 pt-1 border-t border-emerald-800/40">
                Channel: <span className="text-slate-200 font-semibold">{resultLog.channel}</span> ·
                Recipient:{' '}
                <span className="text-slate-200 font-semibold">{resultLog.recipientContact}</span> ·
                Format: <span className="text-slate-200 font-semibold">{resultLog.exportFormat}</span>
              </div>
            </div>
          )}

          {/* Step 1 & 2: Receipt and Format */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#161c28] p-3.5 rounded-lg border border-slate-800">
            <div>
              <span className="text-slate-400 font-semibold block mb-1">Receipt Reference</span>
              <div className="font-mono text-sm text-slate-200 font-bold">
                {receipt.receiptNumber}
              </div>
              <div className="text-slate-400 text-[11px] mt-0.5">
                Amount Paid: {receipt.snapshot?.transaction?.currency || receipt.currency || 'GHS'}{' '}
                {Number(
                  receipt.snapshot?.payment?.amountPaidThisReceipt ??
                    (receipt.snapshot?.payment as any)?.amount ??
                    receipt.amount ??
                    0
                ).toFixed(2)}
              </div>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block mb-1">Choose Export Format</span>
              <div className="flex items-center gap-2">
                {(['PDF', 'JPEG', 'PNG'] as ExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setExportFormat(fmt)}
                    className={`px-3 py-1.5 rounded-md font-semibold text-xs transition border ${
                      exportFormat === fmt
                        ? 'bg-[#d4af37] text-slate-900 border-[#d4af37]'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 3: Customer Search & Confirmation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-200">
                Customer Recipient Details
              </label>
              <span className="text-[11px] text-slate-400">Search to reassign or verify</span>
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Search registered customer by name, phone, or email..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#d4af37]"
              />
              {filteredCustomers.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-[#1a2130] border border-slate-700 rounded-lg shadow-xl max-h-40 overflow-y-auto z-20 divide-y divide-slate-800">
                  {filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        handleCustomerSelect(c);
                        setCustomerSearch('');
                      }}
                      className="w-full text-left p-2.5 hover:bg-slate-800 transition flex justify-between items-center"
                    >
                      <div>
                        <div className="font-medium text-slate-200">{c.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {c.phone} · {c.email || 'No email'}
                        </div>
                      </div>
                      <span className="text-[10px] text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
                        Select
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recipient Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Customer Full Name</label>
                <input
                  type="text"
                  value={selectedCustomer.name}
                  onChange={(e) =>
                    setSelectedCustomer({ ...selectedCustomer, name: e.target.value })
                  }
                  className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Recipient Phone (WhatsApp)
                </label>
                <input
                  type="text"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="+233 24 592 9496"
                  className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] text-slate-400 block mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Step 4: Choose Delivery Channel */}
          <div>
            <label className="font-semibold text-slate-200 block mb-2">
              Select Delivery Channel
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={() => setChannel('Email')}
                className={`p-3 rounded-lg border text-center transition flex flex-col items-center gap-1.5 ${
                  channel === 'Email'
                    ? 'bg-[#1e2638] border-[#d4af37] text-white shadow'
                    : 'bg-[#141822] border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-[#1a202c]'
                }`}
              >
                <Mail
                  className={`w-5 h-5 ${channel === 'Email' ? 'text-[#f5cf58]' : 'text-slate-400'}`}
                />
                <span className="font-semibold text-xs">Email</span>
              </button>

              <button
                onClick={() => setChannel('WhatsApp')}
                className={`p-3 rounded-lg border text-center transition flex flex-col items-center gap-1.5 ${
                  channel === 'WhatsApp'
                    ? 'bg-[#12281c] border-emerald-500 text-white shadow'
                    : 'bg-[#141822] border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-[#1a202c]'
                }`}
              >
                <MessageSquare
                  className={`w-5 h-5 ${
                    channel === 'WhatsApp' ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span className="font-semibold text-xs">WhatsApp</span>
              </button>

              <button
                onClick={() => setChannel('Manual Download')}
                className={`p-3 rounded-lg border text-center transition flex flex-col items-center gap-1.5 ${
                  channel === 'Manual Download'
                    ? 'bg-[#1e2638] border-[#d4af37] text-white shadow'
                    : 'bg-[#141822] border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-[#1a202c]'
                }`}
              >
                <Download
                  className={`w-5 h-5 ${
                    channel === 'Manual Download' ? 'text-[#f5cf58]' : 'text-slate-400'
                  }`}
                />
                <span className="font-semibold text-xs">Download & Share</span>
              </button>
            </div>
          </div>

          {/* Step 5: Email Subject & Message Body (Editable Official Template) */}
          {channel === 'Email' && (
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Email Subject Line</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-[#161b26] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-semibold text-slate-300">
                Official Message Content (Editable)
              </label>
              <span className="text-[10px] text-slate-500">Auto-filled with client name</span>
            </div>
            <textarea
              rows={7}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full bg-[#161b26] border border-slate-700 rounded-lg p-3 text-slate-200 font-sans text-xs leading-relaxed focus:outline-none focus:border-[#d4af37]"
            />
          </div>

          {/* Attachment note */}
          <div className="p-3 bg-slate-900/80 rounded-lg border border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span>Attachment: {receipt.receiptNumber}.{exportFormat.toLowerCase()}</span>
            <span className="text-amber-400/90 font-medium">Ready for dispatch</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-[#161c28] rounded-b-xl flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-400 hover:text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
          >
            Cancel
          </button>

          <button
            onClick={handleExecuteDelivery}
            disabled={sending}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] text-xs font-bold rounded-lg shadow-lg transition disabled:opacity-50"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : channel === 'WhatsApp' ? (
              <Share2 className="w-4 h-4" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>
              {channel === 'WhatsApp'
                ? 'Launch WhatsApp & Dispatch'
                : channel === 'Email'
                ? 'Send Official Email'
                : 'Confirm Manual Handover'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
