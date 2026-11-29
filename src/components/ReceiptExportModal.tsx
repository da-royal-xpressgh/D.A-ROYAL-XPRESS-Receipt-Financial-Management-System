import React, { useState } from 'react';
import { Receipt } from '../types';
import { ReceiptDocument } from './ReceiptDocument';
import { toPng, toJpeg } from 'html-to-image';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  Download,
  Printer,
  Share2,
  FileText,
  Image as ImageIcon,
  Check,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface ReceiptExportModalProps {
  receipt: Receipt;
  onClose: () => void;
  onDeliverToClient?: (receipt: Receipt) => void;
}

export const ReceiptExportModal: React.FC<ReceiptExportModalProps> = ({
  receipt,
  onClose,
  onDeliverToClient,
}) => {
  const [exporting, setExporting] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const getReceiptElement = (): HTMLElement => {
    const element = document.getElementById('darx-receipt-export-view');
    if (!element) throw new Error('Receipt preview container not found.');
    return element;
  };

  const prepareExportEnvironment = async () => {
    // Wait for web fonts and assets to finish layout rendering
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    // Small microtask tick to ensure DOM is settled
    await new Promise((r) => setTimeout(r, 80));
  };

  const handleDownloadPNG = async () => {
    if (exporting) return;
    try {
      setExporting('PNG');
      setErrorMsg(null);
      await prepareExportEnvironment();
      const element = getReceiptElement();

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

      const link = document.createElement('a');
      link.download = `${receipt.receiptNumber}.png`;
      link.href = dataUrl;
      link.click();

      setSuccessMsg('PNG receipt exported and downloaded successfully.');
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('PNG Export error:', err);
      setErrorMsg(err.message || 'Failed to export PNG receipt.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadJPEG = async () => {
    if (exporting) return;
    try {
      setExporting('JPEG');
      setErrorMsg(null);
      await prepareExportEnvironment();
      const element = getReceiptElement();

      let dataUrl: string;
      try {
        dataUrl = await toJpeg(element, {
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
          skipFonts: true,
          fontEmbedCSS: '',
        });
      } catch (toJpegErr) {
        console.warn('toJpeg skipped fonts or failed, falling back to html2canvas:', toJpegErr);
        const canvas = await html2canvas(element, {
          scale: 2,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
        });
        dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      }

      const link = document.createElement('a');
      link.download = `${receipt.receiptNumber}.jpg`;
      link.href = dataUrl;
      link.click();

      setSuccessMsg('JPEG receipt exported and downloaded successfully.');
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('JPEG Export error:', err);
      setErrorMsg(err.message || 'Failed to export JPEG receipt.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (exporting) return;
    try {
      setExporting('PDF');
      setErrorMsg(null);
      await prepareExportEnvironment();
      const element = getReceiptElement();

      // Render crisp image raster using browser native renderer with remote font inlining bypassed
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

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load receipt image raster into PDF engine.'));
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const margin = 8;
      const printWidth = pageWidth - margin * 2;
      const printHeight = (img.height * printWidth) / img.width;

      let yPos = margin;
      if (printHeight < pageHeight - margin * 2) {
        yPos = (pageHeight - printHeight) / 2;
      }

      pdf.addImage(dataUrl, 'PNG', margin, yPos, printWidth, printHeight, undefined, 'FAST');
      pdf.save(`${receipt.receiptNumber}.pdf`);

      setSuccessMsg('PDF document generated and downloaded successfully.');
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('PDF Export error:', err);
      setErrorMsg(err.message || 'Failed to export PDF receipt document.');
    } finally {
      setExporting(null);
    }
  };

  const handlePrint = async () => {
    if (exporting) return;
    try {
      setExporting('PRINT');
      setErrorMsg(null);
      await prepareExportEnvironment();

      const receiptEl = document.getElementById('darx-receipt-print-area') || document.getElementById('darx-receipt-export-view');
      if (!receiptEl) {
        throw new Error('Receipt content container not found for printing.');
      }

      // Create an isolated hidden printing iframe to bypass modal styles & prevent printing sidebar/buttons
      const printIframe = document.createElement('iframe');
      printIframe.style.position = 'fixed';
      printIframe.style.right = '0';
      printIframe.style.bottom = '0';
      printIframe.style.width = '0';
      printIframe.style.height = '0';
      printIframe.style.border = '0';
      printIframe.setAttribute('title', 'D.A ROYAL XPRESS Receipt Print');
      document.body.appendChild(printIframe);

      const iframeDoc = printIframe.contentWindow?.document;
      if (!iframeDoc) {
        throw new Error('Unable to initialize printing context.');
      }

      const receiptHtml = receiptEl.outerHTML;

      iframeDoc.open();
      iframeDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Official_Receipt_${receipt.receiptNumber}</title>
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
            <style>
              @page {
                size: A4 portrait;
                margin: 8mm;
              }
              * {
                box-sizing: border-box;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              body {
                margin: 0;
                padding: 0;
                background-color: #ffffff !important;
                color: #0f172a !important;
                font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
              }
              #darx-receipt-print-area, #darx-receipt-export-view {
                width: 100% !important;
                max-width: 100% !important;
                min-height: auto !important;
                border: none !important;
                box-shadow: none !important;
                padding: 12px !important;
                margin: 0 auto !important;
                background-color: #ffffff !important;
                color: #0f172a !important;
              }
              button, .no-print {
                display: none !important;
              }
            </style>
          </head>
          <body>
            ${receiptHtml}
          </body>
        </html>
      `);
      iframeDoc.close();

      // Wait for fonts and images to load in the print context
      if (printIframe.contentWindow?.document?.fonts) {
        await printIframe.contentWindow.document.fonts.ready;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));

      // Trigger the browser's native print dialog
      printIframe.contentWindow?.focus();
      printIframe.contentWindow?.print();

      // Safely cleanup iframe after a reasonable timeout
      setTimeout(() => {
        if (document.body.contains(printIframe)) {
          document.body.removeChild(printIframe);
        }
      }, 30000);

      setSuccessMsg('Browser print dialog initiated for receipt ' + receipt.receiptNumber);
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('Print Initiation Error:', err);
      setErrorMsg(err.message || 'Failed to initiate printing. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#121620] border border-[#d4af37]/30 rounded-xl shadow-2xl flex flex-col my-auto max-h-[92vh]">
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-[#161c28] rounded-t-xl shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-brand font-bold text-lg text-slate-100">Official Receipt Viewer</span>
              <span className="font-mono text-xs px-2 py-0.5 bg-[#d4af37]/15 text-[#f5cf58] border border-[#d4af37]/30 rounded font-semibold">
                {receipt.receiptNumber}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Customer: <span className="text-slate-200 font-medium">{receipt.snapshot.customer.name}</span> ·
              Status: <span className="text-amber-300 font-semibold">{receipt.status}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Controls Bar */}
        <div className="p-3 sm:px-6 bg-[#0f131c] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadPDF}
              disabled={!!exporting}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-red-700 to-red-800 hover:from-red-600 hover:to-red-700 text-white text-xs font-semibold rounded-lg shadow transition disabled:opacity-50"
            >
              {exporting === 'PDF' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              <span>Download PDF</span>
            </button>

            <button
              onClick={handleDownloadJPEG}
              disabled={!!exporting}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#222938] hover:bg-[#2c3547] text-slate-100 text-xs font-semibold rounded-lg border border-slate-700 transition disabled:opacity-50"
            >
              {exporting === 'JPEG' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              <span>Download JPEG</span>
            </button>

            <button
              onClick={handleDownloadPNG}
              disabled={!!exporting}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#222938] hover:bg-[#2c3547] text-slate-100 text-xs font-semibold rounded-lg border border-slate-700 transition disabled:opacity-50"
            >
              {exporting === 'PNG' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Download PNG</span>
            </button>

            <button
              onClick={handlePrint}
              disabled={!!exporting}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition disabled:opacity-50"
            >
              {exporting === 'PRINT' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
              <span>Print</span>
            </button>
          </div>

          {onDeliverToClient && (
            <button
              onClick={() => onDeliverToClient(receipt)}
              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] text-xs font-bold rounded-lg shadow-md transition ml-auto"
            >
              <Share2 className="w-4 h-4" />
              <span>Deliver to Client</span>
            </button>
          )}
        </div>

        {/* Notifications */}
        {successMsg && (
          <div className="mx-6 mt-3 p-2.5 bg-emerald-950/70 border border-emerald-500/40 rounded-lg text-emerald-200 text-xs flex items-center gap-2 shrink-0">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mx-6 mt-3 p-2.5 bg-red-950/70 border border-red-500/40 rounded-lg text-red-200 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Preview Area (Scrollable) */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-[#0a0c10]">
          <div className="max-w-2xl mx-auto">
            <div id="darx-receipt-export-view">
              <ReceiptDocument receipt={receipt} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
