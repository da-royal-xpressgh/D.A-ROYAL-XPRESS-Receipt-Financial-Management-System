import React, { useState, useRef } from 'react';
import { CompanySettings, Transaction, Payment, Customer } from '../types';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { formatGhanaDate, formatGhanaDateTime, getTodayDateInput } from '../utils/date';
import { toPng } from 'html-to-image';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  Printer,
  Download,
  FileSpreadsheet,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Building,
  Phone,
  Mail,
  Globe,
  FileText,
} from 'lucide-react';

interface FinancialReportPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency: string;
  timeRange: string;
  periodName: string;
  metrics: {
    totalSalesValue: number;
    actualCashReceived: number;
    outstandingReceivables: number;
    netCashReceived: number;
    depositCollections: number;
    instalmentCollections: number;
    fullPayments: number;
  };
  transactions: Transaction[];
  categoryTotals: Record<string, { total: number; count: number }>;
  settings: CompanySettings;
}

export const FinancialReportPrintModal: React.FC<FinancialReportPrintModalProps> = ({
  isOpen,
  onClose,
  currency,
  timeRange,
  periodName,
  metrics,
  transactions,
  categoryTotals,
  settings,
}) => {
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const currencySymbol = OFFICIAL_COMPANY_INFO.currencySymbols[currency] || currency;

  // Prepare assets before printing/rendering
  const prepareRenderEnvironment = async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await new Promise((r) => setTimeout(r, 120));
  };

  // 1. Direct PDF Generation using jsPDF and html-to-image
  const handleDownloadPDF = async () => {
    if (isExportingPDF || !printAreaRef.current) return;
    try {
      setIsExportingPDF(true);
      setErrorMessage(null);
      setStatusMessage('Preparing high-resolution financial statement PDF...');
      await prepareRenderEnvironment();

      const element = printAreaRef.current;
      let dataUrl: string;
      try {
        dataUrl = await toPng(element, {
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
          skipFonts: true,
          fontEmbedCSS: '',
        });
      } catch (toPngErr) {
        console.warn('toPng skipped fonts or failed, falling back to html2canvas:', toPngErr);
        const canvas = await html2canvas(element, {
          scale: 2,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
        });
        dataUrl = canvas.toDataURL('image/png');
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgProps = pdf.getImageProperties(dataUrl);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      const pageHeight = pdf.internal.pageSize.getHeight();

      let heightLeft = pdfHeight;
      let position = 0;

      // Add first page
      pdf.addImage(dataUrl, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      // Support multi-page reports if transaction list is long
      while (heightLeft > 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      const fileName = `DARX_Financial_Report_${currency}_${timeRange}_${getTodayDateInput()}.pdf`;
      pdf.save(fileName);

      setStatusMessage('PDF report downloaded successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      console.error('PDF export error:', err);
      setErrorMessage(err.message || 'Failed to generate PDF report.');
    } finally {
      setIsExportingPDF(false);
    }
  };

  // 2. Direct Window Print with Print Stylesheet isolation
  const handlePrintSystem = async () => {
    if (isPrinting) return;
    try {
      setIsPrinting(true);
      setErrorMessage(null);
      setStatusMessage('Opening browser print dialogue...');
      await prepareRenderEnvironment();

      // Attempt native window.print()
      window.print();
      setStatusMessage('Print dialogue requested.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      console.warn('Browser print dialogue error:', err);
      setErrorMessage(
        'Browser printing blocked or restricted in this environment. Downloading PDF alternative...'
      );
      // Automatic seamless fallback to PDF download!
      await handleDownloadPDF();
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      {/* Styles for isolated clean printing */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-financial-statement, #printable-financial-statement * {
            visibility: visible !important;
          }
          #printable-financial-statement {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 12mm !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          tr {
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div className="relative w-full max-w-4xl bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl flex flex-col my-auto max-h-[95vh] overflow-hidden">
        {/* Modal Toolbar Header */}
        <div className="p-4 bg-slate-850 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
                Official Financial Statement & Print Workstation
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded font-mono">
                  {currency}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Period: <strong className="text-slate-200">{periodName}</strong> · Letterhead Verified
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintSystem}
              disabled={isPrinting || isExportingPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition cursor-pointer"
              title="Print directly to system paper/PDF printer"
            >
              {isPrinting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" /> : <Printer className="w-3.5 h-3.5 text-amber-400" />}
              <span>Print Statement</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              disabled={isExportingPDF || isPrinting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-bold transition shadow cursor-pointer"
              title="Download clean official PDF copy"
            >
              {isExportingPDF ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-950" /> : <Download className="w-3.5 h-3.5 text-slate-950" />}
              <span>Download PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ml-1"
              title="Close Print Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notifications Bar */}
        {statusMessage && (
          <div className="bg-emerald-950/80 border-b border-emerald-800 text-emerald-200 px-4 py-2 text-xs flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-950/80 border-b border-rose-800 text-rose-200 px-4 py-2 text-xs flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Preview Scroll Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950 flex justify-center">
          {/* Printable Document Sheet (Exact A4 Styling) */}
          <div
            id="printable-financial-statement"
            ref={printAreaRef}
            className="w-full max-w-[800px] bg-white text-slate-900 p-8 sm:p-10 shadow-2xl rounded-sm border border-slate-200 text-[11px] leading-normal font-sans"
            style={{ minHeight: '1050px' }}
          >
            {/* 1. Official Corporate Letterhead */}
            <div className="border-b-2 border-amber-600 pb-4 mb-5 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-wider">
                  D.A ROYAL XPRESS
                </h1>
                <div className="text-[10px] font-bold text-amber-700 tracking-widest uppercase mt-0.5">
                  DESIGN • BRAND • PRINT • INNOVATE
                </div>
                <div className="text-[9.5px] text-slate-600 font-medium italic mt-0.5">
                  Learn • Build • Innovate
                </div>
                <div className="text-[8.5px] text-slate-500 mt-1 max-w-sm">
                  Empowering Minds Through Technology, Innovation, and Practical Digital Skills.
                </div>
              </div>

              <div className="text-right text-[8.5px] text-slate-600 space-y-0.5 shrink-0">
                <div className="font-semibold text-slate-800">Accra – Abeka, Ghana</div>
                <div>Phone: +233 245 929 496 / +233 241 327 771</div>
                <div>Email: amponsahd9@gmail.com / daroyalxpressgh@gmail.com</div>
                <div className="text-amber-800 font-mono">
                  https://d-a-royal-xpress-technology...run.app
                </div>
              </div>
            </div>

            {/* 2. Statement Metadata Bar */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Financial Balance & Performance Statement
                </h2>
                <p className="text-[9.5px] text-slate-500 mt-0.5">
                  Reporting Currency: <strong className="text-slate-900 font-mono">{currency}</strong> (Strictly Segregated Audit Record)
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block bg-slate-900 text-white font-bold text-[9.5px] px-2.5 py-1 rounded">
                  Period: {periodName}
                </span>
                <div className="text-[8.5px] text-slate-500 mt-1">
                  Generated: {formatGhanaDateTime(new Date().toISOString())}
                </div>
              </div>
            </div>

            {/* 3. KPI Highlights Cards */}
            <div className="grid grid-cols-4 gap-2.5 mb-5">
              <div className="border border-slate-200 rounded-md p-2.5 bg-slate-50">
                <div className="text-[8px] font-bold text-slate-500 uppercase tracking-wide">Total Sales</div>
                <div className="text-xs sm:text-sm font-black text-slate-900 font-mono mt-0.5">
                  {currencySymbol} {metrics.totalSalesValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="border border-emerald-200 rounded-md p-2.5 bg-emerald-50/50">
                <div className="text-[8px] font-bold text-emerald-800 uppercase tracking-wide">Cash Received</div>
                <div className="text-xs sm:text-sm font-black text-emerald-700 font-mono mt-0.5">
                  {currencySymbol} {metrics.actualCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="border border-amber-200 rounded-md p-2.5 bg-amber-50/50">
                <div className="text-[8px] font-bold text-amber-800 uppercase tracking-wide">Receivables</div>
                <div className="text-xs sm:text-sm font-black text-amber-700 font-mono mt-0.5">
                  {currencySymbol} {metrics.outstandingReceivables.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="border border-blue-200 rounded-md p-2.5 bg-blue-50/50">
                <div className="text-[8px] font-bold text-blue-800 uppercase tracking-wide">Net Realized</div>
                <div className="text-xs sm:text-sm font-black text-blue-700 font-mono mt-0.5">
                  {currencySymbol} {metrics.netCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* 4. Service Categories Breakdown */}
            <div className="mb-5">
              <h3 className="text-[10px] font-bold text-slate-800 uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200">
                Revenue Streams by Service Category
              </h3>
              <table className="w-full text-left text-[9.5px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1 px-2 font-bold">Service Category</th>
                    <th className="py-1 px-2 font-bold text-center">Orders</th>
                    <th className="py-1 px-2 font-bold text-right">Invoiced Volume ({currency})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.entries(categoryTotals).map(([cat, val]) => (
                    <tr key={cat}>
                      <td className="py-1 px-2 font-medium text-slate-800">{cat}</td>
                      <td className="py-1 px-2 text-center text-slate-600 font-mono">{val.count}</td>
                      <td className="py-1 px-2 text-right font-mono font-bold text-slate-900">
                        {currencySymbol} {val.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 5. Detailed Transactions Ledger */}
            <div className="mb-6">
              <h3 className="text-[10px] font-bold text-slate-800 uppercase tracking-wider mb-1.5 pb-1 border-b border-slate-200">
                Itemized Orders & Payment Ledger ({transactions.filter((t) => t.currency === currency).length} Records)
              </h3>
              <table className="w-full text-left text-[9px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1 px-2 font-bold">Ref #</th>
                    <th className="py-1 px-2 font-bold">Date</th>
                    <th className="py-1 px-2 font-bold">Customer Name</th>
                    <th className="py-1 px-2 font-bold">Status</th>
                    <th className="py-1 px-2 font-bold text-right">Total</th>
                    <th className="py-1 px-2 font-bold text-right">Paid</th>
                    <th className="py-1 px-2 font-bold text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {transactions
                    .filter((t) => t.currency === currency)
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-1 px-2 font-mono font-bold text-slate-900">{t.reference}</td>
                        <td className="py-1 px-2 text-slate-600">{formatGhanaDate(t.transactionDate || t.createdAt)}</td>
                        <td className="py-1 px-2 text-slate-800 font-medium">{t.customerName}</td>
                        <td className="py-1 px-2 text-slate-600">{t.orderStatus}</td>
                        <td className="py-1 px-2 text-right font-mono font-bold">
                          {currencySymbol} {t.grandTotal.toFixed(2)}
                        </td>
                        <td className="py-1 px-2 text-right font-mono text-emerald-700">
                          {currencySymbol} {t.amountPaid.toFixed(2)}
                        </td>
                        <td className="py-1 px-2 text-right font-mono text-amber-700 font-bold">
                          {currencySymbol} {t.outstandingBalance.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  {transactions.filter((t) => t.currency === currency).length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-slate-500 italic">
                        No transactions recorded in {currency} for the selected period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* 6. Legal & Audit Verification Footer */}
            <div className="border-t border-slate-200 pt-3 mt-auto flex items-center justify-between text-[8px] text-slate-500">
              <div>
                <strong>D.A ROYAL XPRESS Technology & Innovation</strong> · Founder & Lead AI Trainer: Amponsah Dennis, MIT
              </div>
              <div className="font-mono">
                Official Financial Statement · Strictly Verified Record
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
