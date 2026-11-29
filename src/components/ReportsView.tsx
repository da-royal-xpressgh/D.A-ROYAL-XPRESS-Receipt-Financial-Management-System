import React, { useState, useMemo } from 'react';
import { Transaction, Payment, Receipt, Customer, CompanySettings, ProductItem } from '../types';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import {
  TrendingUp,
  Download,
  Calendar,
  Layers,
  Users,
  CreditCard,
  Printer,
  DollarSign,
  PieChart,
  BarChart2,
  FileSpreadsheet,
} from 'lucide-react';
import { FinancialReportPrintModal } from './FinancialReportPrintModal';

interface ReportsViewProps {
  transactions: Transaction[];
  payments: Payment[];
  receipts: Receipt[];
  customers: Customer[];
  products: ProductItem[];
  settings: CompanySettings;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  payments,
  receipts,
  customers,
  products,
  settings,
}) => {
  const [timeRange, setTimeRange] = useState<
    'all' | 'today' | 'week' | 'month' | 'quarter' | 'year' | 'previous'
  >('month');
  const [previousBase, setPreviousBase] = useState<'today' | 'week' | 'month' | 'quarter' | 'year'>('month');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('GHS');
  const [reportType, setReportType] = useState<
    'executive' | 'deposits' | 'categories' | 'staff' | 'methods'
  >('executive');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Dynamic context-aware label for Previous Period
  const previousPeriodLabel = useMemo(() => {
    switch (previousBase) {
      case 'today':
        return 'Previous Period (Yesterday)';
      case 'week':
        return 'Previous Period (Previous Week)';
      case 'month':
        return 'Previous Period (Previous Month)';
      case 'quarter':
        return 'Previous Period (Previous Quarter)';
      case 'year':
        return 'Previous Period (Previous Year)';
      default:
        return 'Previous Period';
    }
  }, [previousBase]);

  // Filter by Time Range
  const filteredData = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    let txns = [...transactions];
    let pays = [...payments];

    if (timeRange === 'today') {
      txns = txns.filter((t) => new Date(t.createdAt).getTime() >= todayStart);
      pays = pays.filter((p) => new Date(p.createdAt).getTime() >= todayStart);
    } else if (timeRange === 'week') {
      const weekStart = todayStart - 7 * 86400000;
      txns = txns.filter((t) => new Date(t.createdAt).getTime() >= weekStart);
      pays = pays.filter((p) => new Date(p.createdAt).getTime() >= weekStart);
    } else if (timeRange === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      txns = txns.filter((t) => new Date(t.createdAt).getTime() >= monthStart);
      pays = pays.filter((p) => new Date(p.createdAt).getTime() >= monthStart);
    } else if (timeRange === 'quarter') {
      const quarterStart = new Date(
        now.getFullYear(),
        Math.floor(now.getMonth() / 3) * 3,
        1
      ).getTime();
      txns = txns.filter((t) => new Date(t.createdAt).getTime() >= quarterStart);
      pays = pays.filter((p) => new Date(p.createdAt).getTime() >= quarterStart);
    } else if (timeRange === 'year') {
      const yearStart = new Date(now.getFullYear(), 0, 1).getTime();
      txns = txns.filter((t) => new Date(t.createdAt).getTime() >= yearStart);
      pays = pays.filter((p) => new Date(p.createdAt).getTime() >= yearStart);
    } else if (timeRange === 'previous') {
      if (previousBase === 'today') {
        const yestStart = todayStart - 86400000;
        txns = txns.filter((t) => {
          const time = new Date(t.createdAt).getTime();
          return time >= yestStart && time < todayStart;
        });
        pays = pays.filter((p) => {
          const time = new Date(p.createdAt).getTime();
          return time >= yestStart && time < todayStart;
        });
      } else if (previousBase === 'week') {
        const weekStart = todayStart - 7 * 86400000;
        const prevWeekStart = weekStart - 7 * 86400000;
        txns = txns.filter((t) => {
          const time = new Date(t.createdAt).getTime();
          return time >= prevWeekStart && time < weekStart;
        });
        pays = pays.filter((p) => {
          const time = new Date(p.createdAt).getTime();
          return time >= prevWeekStart && time < weekStart;
        });
      } else if (previousBase === 'month') {
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
        txns = txns.filter((t) => {
          const time = new Date(t.createdAt).getTime();
          return time >= prevMonthStart && time < monthStart;
        });
        pays = pays.filter((p) => {
          const time = new Date(p.createdAt).getTime();
          return time >= prevMonthStart && time < monthStart;
        });
      } else if (previousBase === 'quarter') {
        const quarterStart = new Date(
          now.getFullYear(),
          Math.floor(now.getMonth() / 3) * 3,
          1
        ).getTime();
        const prevQuarterStart = new Date(
          now.getFullYear(),
          Math.floor(now.getMonth() / 3) * 3 - 3,
          1
        ).getTime();
        txns = txns.filter((t) => {
          const time = new Date(t.createdAt).getTime();
          return time >= prevQuarterStart && time < quarterStart;
        });
        pays = pays.filter((p) => {
          const time = new Date(p.createdAt).getTime();
          return time >= prevQuarterStart && time < quarterStart;
        });
      } else if (previousBase === 'year') {
        const yearStart = new Date(now.getFullYear(), 0, 1).getTime();
        const prevYearStart = new Date(now.getFullYear() - 1, 0, 1).getTime();
        txns = txns.filter((t) => {
          const time = new Date(t.createdAt).getTime();
          return time >= prevYearStart && time < yearStart;
        });
        pays = pays.filter((p) => {
          const time = new Date(p.createdAt).getTime();
          return time >= prevYearStart && time < yearStart;
        });
      }
    }

    return { txns, pays };
  }, [transactions, payments, timeRange, previousBase]);

  // Strict Segregated Currency Metrics (Section 4 & 14)
  const currencyTotals = useMemo(() => {
    const totalsByCurrency: Record<
      string,
      {
        totalSalesValue: number;
        actualCashReceived: number;
        outstandingReceivables: number;
        refunds: number;
        netCashReceived: number;
        transactionsCount: number;
        receiptsCount: number;
      }
    > = {};

    for (const cur of settings.supportedCurrencies) {
      const curTxns = filteredData.txns.filter((t) => t.currency === cur);
      const curPays = filteredData.pays.filter((p) => p.currency === cur);

      const totalSalesValue = curTxns.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0);
      const normalPayments = curPays.filter((p) => p.paymentType !== 'Refund');
      const refundPayments = curPays.filter((p) => p.paymentType === 'Refund');

      const actualCashReceived = normalPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const refunds = refundPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const netCashReceived = actualCashReceived - refunds;
      const outstandingReceivables = curTxns.reduce(
        (sum, t) => sum + Number(t.outstandingBalance || 0),
        0
      );

      totalsByCurrency[cur] = {
        totalSalesValue,
        actualCashReceived,
        outstandingReceivables,
        refunds,
        netCashReceived,
        transactionsCount: curTxns.length,
        receiptsCount: curPays.length,
      };
    }

    return totalsByCurrency;
  }, [filteredData, settings.supportedCurrencies]);

  const currentMetrics = currencyTotals[selectedCurrency] || {
    totalSalesValue: 0,
    actualCashReceived: 0,
    outstandingReceivables: 0,
    refunds: 0,
    netCashReceived: 0,
    transactionsCount: 0,
    receiptsCount: 0,
  };

  const currencySymbol =
    OFFICIAL_COMPANY_INFO.currencySymbols[selectedCurrency] || selectedCurrency;

  // Deposit vs Instalment vs Full Payment breakdown
  const paymentTypeBreakdown = useMemo(() => {
    const counts: Record<string, { count: number; total: number }> = {
      Deposit: { count: 0, total: 0 },
      Instalment: { count: 0, total: 0 },
      'Full Payment': { count: 0, total: 0 },
      'Balance Payment': { count: 0, total: 0 },
      Refund: { count: 0, total: 0 },
    };

    const curPays = filteredData.pays.filter((p) => p.currency === selectedCurrency);
    for (const p of curPays) {
      const type = p.paymentType || 'Deposit';
      if (!counts[type]) counts[type] = { count: 0, total: 0 };
      counts[type].count += 1;
      counts[type].total += Number(p.amount || 0);
    }
    return counts;
  }, [filteredData.pays, selectedCurrency]);

  // Category sales in selected currency
  const categorySales = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    const curTxns = filteredData.txns.filter((t) => t.currency === selectedCurrency);
    for (const t of curTxns) {
      for (const item of t.items) {
        if (!map[item.category]) map[item.category] = { count: 0, total: 0 };
        map[item.category].count += item.quantity;
        map[item.category].total += item.lineTotal;
      }
    }
    return Object.entries(map).sort((a, b) => b[1].total - a[1].total);
  }, [filteredData.txns, selectedCurrency]);

  // Staff performance in selected currency
  const staffSales = useMemo(() => {
    const map: Record<string, { txns: number; salesTotal: number; paymentsReceived: number }> = {};
    const curTxns = filteredData.txns.filter((t) => t.currency === selectedCurrency);
    const curPays = filteredData.pays.filter((p) => p.currency === selectedCurrency);

    for (const t of curTxns) {
      const name = t.staffName || 'Admin';
      if (!map[name]) map[name] = { txns: 0, salesTotal: 0, paymentsReceived: 0 };
      map[name].txns += 1;
      map[name].salesTotal += t.grandTotal;
    }
    for (const p of curPays) {
      const name = p.staffName || 'Admin';
      if (!map[name]) map[name] = { txns: 0, salesTotal: 0, paymentsReceived: 0 };
      map[name].paymentsReceived += p.amount;
    }
    return Object.entries(map);
  }, [filteredData, selectedCurrency]);

  // Export Report to CSV
  const exportReportCSV = () => {
    const headers = ['Financial Metric', `Value (${selectedCurrency})`];
    const rows = [
      ['Total Sales Value', currentMetrics.totalSalesValue.toFixed(2)],
      ['Actual Cash Received', currentMetrics.actualCashReceived.toFixed(2)],
      ['Outstanding Receivables', currentMetrics.outstandingReceivables.toFixed(2)],
      ['Refunds Issued', currentMetrics.refunds?.toFixed(2) || '0.00'],
      ['Net Cash Received', currentMetrics.netCashReceived.toFixed(2)],
      ['Total Transactions', String(currentMetrics.transactionsCount)],
      ['Receipts Issued', String(currentMetrics.receiptsCount)],
      ['', ''],
      ['Category Breakdown', 'Sales Total'],
      ...categorySales.map(([cat, data]) => [cat, data.total.toFixed(2)]),
      ['', ''],
      ['Payment Type Breakdown', 'Amount Received'],
      ...Object.entries(paymentTypeBreakdown).map(([t, d]) => [t, d.total.toFixed(2)]),
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `DARX_Financial_Report_${selectedCurrency}_${timeRange}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Open Dedicated Financial Report Print & Export Workstation
  const handlePrintReport = () => {
    setIsPrintModalOpen(true);
  };

  const activePeriodName =
    timeRange === 'all'
      ? 'All Time'
      : timeRange === 'today'
      ? 'Today'
      : timeRange === 'week'
      ? 'This Week'
      : timeRange === 'month'
      ? 'This Month'
      : timeRange === 'quarter'
      ? 'This Quarter'
      : timeRange === 'year'
      ? 'This Year'
      : previousPeriodLabel;

  const currentCurrencyTxns = useMemo(() => {
    return filteredData.txns.filter((t) => t.currency === selectedCurrency);
  }, [filteredData.txns, selectedCurrency]);

  const categoryMap = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    for (const [cat, data] of categorySales) {
      map[cat] = data;
    }
    return map;
  }, [categorySales]);

  const modalMetrics = {
    totalSalesValue: currentMetrics.totalSalesValue,
    actualCashReceived: currentMetrics.actualCashReceived,
    outstandingReceivables: currentMetrics.outstandingReceivables,
    netCashReceived: currentMetrics.netCashReceived,
    depositCollections: paymentTypeBreakdown['Deposit']?.total || 0,
    instalmentCollections: paymentTypeBreakdown['Instalment']?.total || 0,
    fullPayments:
      (paymentTypeBreakdown['Full Payment']?.total || 0) +
      (paymentTypeBreakdown['Balance Payment']?.total || 0),
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-heading">
            Financial Reports & Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Strict multi-currency financial balance sheets, revenue streams, and deposit reports
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportReportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
            title="Download CSV spreadsheet"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-750 text-amber-300 hover:text-amber-200 text-xs font-semibold rounded-lg border border-amber-500/40 transition cursor-pointer"
            title="Download formatted A4 PDF Statement"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Download PDF</span>
          </button>
          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] text-[#12151b] font-bold text-xs rounded-lg shadow transition cursor-pointer"
            title="Open Dedicated Print Workstation"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Control Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        {/* Currency Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2">
            Currency:
          </span>
          {settings.supportedCurrencies.map((cur) => (
            <button
              key={cur}
              onClick={() => setSelectedCurrency(cur)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                selectedCurrency === cur
                  ? 'bg-[#d4af37] text-[#12151b] shadow-md'
                  : 'bg-[#1a2130] text-slate-300 hover:bg-slate-800 border border-slate-700/60'
              }`}
            >
              <span>{OFFICIAL_COMPANY_INFO.currencySymbols[cur] || cur}</span>
              <span>{cur}</span>
            </button>
          ))}
        </div>

        {/* Time Ranges */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {[
            { id: 'all', label: 'All Time' },
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'quarter', label: 'This Quarter' },
            { id: 'year', label: 'This Year' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setTimeRange(tab.id as any);
                if (tab.id !== 'all') {
                  setPreviousBase(tab.id as any);
                }
              }}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition ${
                timeRange === tab.id
                  ? 'bg-slate-700 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {/* Dynamic Context-Aware Previous Period Filter */}
          <button
            onClick={() => setTimeRange('previous')}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition border ${
              timeRange === 'previous'
                ? 'bg-[#d4af37] text-slate-900 font-bold border-[#d4af37] shadow-sm'
                : 'text-amber-300/80 hover:text-amber-200 hover:bg-slate-800 border-amber-500/30'
            }`}
            title="View financial balance for the immediate previous period"
          >
            {previousPeriodLabel}
          </button>
        </div>
      </div>

      {/* Multi-Currency Grand Summary Cards */}
      <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#d4af37]" />
            <span>All Currencies Portfolio Overview (Never Blended)</span>
          </h2>
          <span className="text-xs text-slate-400">Time Range: {timeRange.toUpperCase()}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {settings.supportedCurrencies.map((cur) => {
            const data = currencyTotals[cur] || {
              totalSalesValue: 0,
              actualCashReceived: 0,
              outstandingReceivables: 0,
            };
            const sym = OFFICIAL_COMPANY_INFO.currencySymbols[cur] || cur;
            const isSelected = selectedCurrency === cur;

            return (
              <div
                key={cur}
                onClick={() => setSelectedCurrency(cur)}
                className={`p-3.5 rounded-lg border cursor-pointer transition ${
                  isSelected
                    ? 'bg-[#1a2232] border-[#d4af37] shadow-md'
                    : 'bg-[#10131c] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-xs text-slate-200">{cur}</span>
                  <span className="font-mono text-xs text-amber-300">{sym}</span>
                </div>
                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between text-slate-400">
                    <span>Sales:</span>
                    <span className="font-mono text-slate-200">
                      {sym} {data.totalSalesValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-400 font-semibold">
                    <span>Received:</span>
                    <span className="font-mono">
                      {sym} {data.actualCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-400">
                    <span>Balance:</span>
                    <span className="font-mono">
                      {sym} {data.outstandingReceivables.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Currency Deep Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-[#161c28] rounded-xl border border-slate-800 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
            Total Invoiced Sales Value
          </span>
          <div className="font-mono text-xl font-bold text-slate-100">
            {currencySymbol} {currentMetrics.totalSalesValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 block">
            {currentMetrics.transactionsCount} transaction orders
          </span>
        </div>

        <div className="p-4 bg-[#161c28] rounded-xl border border-[#d4af37]/30 space-y-1 bg-gradient-to-br from-[#18202e] to-[#121620]">
          <span className="text-[10px] text-[#f5cf58] uppercase tracking-wider block font-semibold">
            Actual Cash Received (Inflow)
          </span>
          <div className="font-mono text-xl font-black text-amber-200">
            {currencySymbol} {currentMetrics.actualCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 block">
            Across {currentMetrics.receiptsCount} verified payment receipts
          </span>
        </div>

        <div className="p-4 bg-[#161c28] rounded-xl border border-slate-800 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
            Outstanding Receivables Due
          </span>
          <div className="font-mono text-xl font-bold text-amber-400">
            {currencySymbol} {currentMetrics.outstandingReceivables.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 block">Uncollected project balances</span>
        </div>

        <div className="p-4 bg-[#161c28] rounded-xl border border-slate-800 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
            Net Cash Liquid (After Refunds)
          </span>
          <div className="font-mono text-xl font-bold text-emerald-400">
            {currencySymbol} {currentMetrics.netCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-500 block">Realized net liquidity</span>
        </div>
      </div>

      {/* Two Column Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deposit vs Instalment Payment Structure */}
        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#d4af37]" />
            <span>Deposit, Instalment & Payment Structure ({selectedCurrency})</span>
          </h2>

          <div className="space-y-3">
            {Object.entries(paymentTypeBreakdown).map(([type, data]) => {
              const percent =
                currentMetrics.actualCashReceived > 0
                  ? Math.round((data.total / currentMetrics.actualCashReceived) * 100)
                  : 0;
              return (
                <div key={type} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold">{type}</span>
                    <span className="font-mono text-slate-200">
                      {currencySymbol} {data.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} ({data.count} receipts)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#d4af37] to-[#f5cf58] rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Staff Revenue Performance */}
        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#d4af37]" />
            <span>Staff Member Billing & Collections ({selectedCurrency})</span>
          </h2>

          <div className="divide-y divide-slate-800">
            {staffSales.length === 0 ? (
              <p className="text-slate-500 italic py-4">No staff records for this currency.</p>
            ) : (
              staffSales.map(([name, data]) => (
                <div key={name} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-200">{name}</div>
                    <div className="text-[11px] text-slate-400">{data.txns} transactions created</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-white">
                      Invoiced: {currencySymbol} {data.salesTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="font-mono text-emerald-400 text-[11px]">
                      Collected: {currencySymbol} {data.paymentsReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <FinancialReportPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        currency={selectedCurrency}
        timeRange={timeRange}
        periodName={activePeriodName}
        metrics={modalMetrics}
        transactions={currentCurrencyTxns}
        categoryTotals={categoryMap}
        settings={settings}
      />
    </div>
  );
};
