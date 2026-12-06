import React, { useState, useMemo } from 'react';
import { Transaction, Payment, Receipt, Customer, CompanySettings, ProductItem, User } from '../types';
import { OFFICIAL_COMPANY_INFO } from '../constants/company';
import { formatGhanaDate, parseSafeDate } from '../utils/date';
import {
  TrendingUp,
  CreditCard,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  DollarSign,
  Users,
  Briefcase,
  ArrowUpRight,
  Filter,
  Plus,
  Calendar,
  Layers,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';

interface DashboardProps {
  transactions: Transaction[];
  payments: Payment[];
  receipts: Receipt[];
  customers: Customer[];
  products: ProductItem[];
  settings: CompanySettings;
  currentUser?: User;
  canCreateTransaction?: boolean;
  onNewTransaction: () => void;
  onViewReceipt: (receipt: Receipt) => void;
  onViewTransaction: (txn: Transaction) => void;
  onViewCustomer: (customer: Customer) => void;
  onOpenStaffManagement?: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  transactions,
  payments,
  receipts,
  customers,
  products,
  settings,
  currentUser,
  canCreateTransaction = true,
  onNewTransaction,
  onViewReceipt,
  onViewTransaction,
  onViewCustomer,
  onOpenStaffManagement,
}) => {
  // Filters
  const [dateFilter, setDateFilter] = useState<
    'all' | 'today' | 'yesterday' | 'week' | 'month' | 'last_month' | 'quarter' | 'year'
  >('all');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('GHS');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Filtered dataset
  const filteredData = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    let txns = [...transactions];
    let pays = [...payments];

    const getTime = (value: unknown) => parseSafeDate(value)?.getTime() ?? 0;

    if (dateFilter === 'today') {
      txns = txns.filter((t) => getTime(t.createdAt) >= todayStart);
      pays = pays.filter((p) => getTime(p.createdAt) >= todayStart);
    } else if (dateFilter === 'yesterday') {
      const yesterdayStart = todayStart - 86400000;
      txns = txns.filter((t) => {
        const ms = getTime(t.createdAt);
        return ms >= yesterdayStart && ms < todayStart;
      });
      pays = pays.filter((p) => {
        const ms = getTime(p.createdAt);
        return ms >= yesterdayStart && ms < todayStart;
      });
    } else if (dateFilter === 'week') {
      const weekStart = todayStart - 7 * 86400000;
      txns = txns.filter((t) => getTime(t.createdAt) >= weekStart);
      pays = pays.filter((p) => getTime(p.createdAt) >= weekStart);
    } else if (dateFilter === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      txns = txns.filter((t) => getTime(t.createdAt) >= monthStart);
      pays = pays.filter((p) => getTime(p.createdAt) >= monthStart);
    } else if (dateFilter === 'last_month') {
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      txns = txns.filter((t) => {
        const ms = getTime(t.createdAt);
        return ms >= lastMonthStart && ms < thisMonthStart;
      });
      pays = pays.filter((p) => {
        const ms = getTime(p.createdAt);
        return ms >= lastMonthStart && ms < thisMonthStart;
      });
    } else if (dateFilter === 'quarter') {
      const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).getTime();
      txns = txns.filter((t) => getTime(t.createdAt) >= quarterStart);
      pays = pays.filter((p) => getTime(p.createdAt) >= quarterStart);
    } else if (dateFilter === 'year') {
      const yearStart = new Date(now.getFullYear(), 0, 1).getTime();
      txns = txns.filter((t) => getTime(t.createdAt) >= yearStart);
      pays = pays.filter((p) => getTime(p.createdAt) >= yearStart);
    }

    if (selectedCategory !== 'all') {
      txns = txns.filter((t) => t.items.some((i) => i.category === selectedCategory));
    }

    return { txns, pays };
  }, [transactions, payments, dateFilter, selectedCategory]);

  // Currency specific calculations (NEVER MERGE CURRENCIES)
  const currencyMetrics = useMemo(() => {
    const curTxns = filteredData.txns.filter((t) => t.currency === selectedCurrency);
    const curPays = filteredData.pays.filter((p) => p.currency === selectedCurrency);

    const totalSalesValue = curTxns.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0);
    const normalPayments = curPays.filter((p) => p.paymentType !== 'Refund');
    const refunds = curPays.filter((p) => p.paymentType === 'Refund');

    const actualCashReceived = normalPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const refundAmount = refunds.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const netCashReceived = actualCashReceived - refundAmount;
    const outstandingReceivables = curTxns.reduce(
      (sum, t) => sum + Number(t.outstandingBalance || 0),
      0
    );

    const fullyPaidCount = curTxns.filter((t) => t.paymentStatus === 'Paid').length;
    const partialCount = curTxns.filter((t) => t.paymentStatus === 'Partially Paid').length;
    const unpaidCount = curTxns.filter((t) => t.paymentStatus === 'Unpaid').length;

    return {
      totalSalesValue,
      actualCashReceived,
      refundAmount,
      netCashReceived,
      outstandingReceivables,
      fullyPaidCount,
      partialCount,
      unpaidCount,
      transactionsCount: curTxns.length,
      receiptsCount: curPays.filter((p) => Boolean(p.receiptId)).length,
    };
  }, [filteredData, selectedCurrency]);

  const currencySymbol =
    OFFICIAL_COMPANY_INFO.currencySymbols[selectedCurrency] || selectedCurrency;

  // Category breakdown for selected currency
  const categorySales = useMemo(() => {
    const counts: Record<string, number> = {};
    const curTxns = filteredData.txns.filter((t) => t.currency === selectedCurrency);
    for (const t of curTxns) {
      for (const item of t.items) {
        counts[item.category] = (counts[item.category] || 0) + Number(item.lineTotal || 0);
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [filteredData.txns, selectedCurrency]);

  const recentReceipts = receipts.slice(0, 5);
  const recentTransactions = transactions.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Action */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#161c28] via-[#1a2232] to-[#121620] border border-[#d4af37]/25 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.1),transparent_70%)] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-brand font-bold text-xs tracking-widest text-[#f5cf58] uppercase">
                D.A ROYAL XPRESS
              </span>
              <span className="text-slate-500 text-xs">·</span>
              <span className="text-xs text-slate-300 font-medium">
                {currentUser?.role === 'admin'
                  ? 'Executive Financial Overview'
                  : 'Operational Financial Workspace'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-heading">
              {currentUser
                ? `Welcome back, ${currentUser.name.split(' ')[0]}`
                : 'Financial & Receipt Dashboard'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-xl">
              {settings.brandStatement ||
                'Transforming Ideas into Digital Solutions for a Smarter Future.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenStaffManagement && (
              <button
                onClick={onOpenStaffManagement}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#181e2b] hover:bg-[#21293b] border border-slate-700 text-slate-200 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-[#f5cf58]" />
                <span>Staff & Access</span>
              </button>
            )}
            {canCreateTransaction && (
              <button
                onClick={onNewTransaction}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#d4af37] to-[#b38f24] hover:from-[#e5be42] hover:to-[#c49e2e] text-[#12151b] font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-[#d4af37]/10 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Create Transaction / Order</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Currency Tabs */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#131722] p-3 rounded-xl border border-slate-800">
        {/* Currencies Selector (CRITICAL: Never merge currencies!) */}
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

        {/* Date Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {[
            { id: 'all', label: 'All Time' },
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'year', label: 'This Year' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setDateFilter(tab.id as any)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition ${
                dateFilter === tab.id
                  ? 'bg-slate-700 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary Financial Metric Cards (Strictly for Selected Currency) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales Value */}
        <div className="bg-[#151a26] border border-slate-800 p-5 rounded-xl space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Sales Value
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-white tracking-tight">
            {currencySymbol}{' '}
            {currencyMetrics.totalSalesValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
            <span>Volume: {currencyMetrics.transactionsCount} transactions</span>
            <span className="text-blue-400 font-mono">{selectedCurrency}</span>
          </div>
        </div>

        {/* Actual Cash Received */}
        <div className="bg-[#151a26] border border-[#d4af37]/30 p-5 rounded-xl space-y-2 relative overflow-hidden bg-gradient-to-b from-[#181f2d] to-[#141924]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#f5cf58] uppercase tracking-wider">
              Cash Received (Inflow)
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/30 flex items-center justify-center text-[#f5cf58]">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono text-2xl font-black text-amber-200 tracking-tight">
            {currencySymbol}{' '}
            {currencyMetrics.actualCashReceived.toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-amber-900/30">
            <span>Verified in {currencyMetrics.receiptsCount} receipts</span>
            <span className="text-emerald-400 font-semibold">Realized</span>
          </div>
        </div>

        {/* Outstanding Receivables */}
        <div className="bg-[#151a26] border border-slate-800 p-5 rounded-xl space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Outstanding Balances
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-amber-400 tracking-tight">
            {currencySymbol}{' '}
            {currencyMetrics.outstandingReceivables.toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
            <span>Partial / Pending accounts</span>
            <span className="text-amber-400 font-medium">Receivables</span>
          </div>
        </div>

        {/* Net Cash Received */}
        <div className="bg-[#151a26] border border-slate-800 p-5 rounded-xl space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Net Cash Received
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-emerald-400 tracking-tight">
            {currencySymbol}{' '}
            {currencyMetrics.netCashReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
            <span>Refunds: {currencySymbol} {currencyMetrics.refundAmount.toFixed(2)}</span>
            <span className="text-emerald-400 font-mono">Net Liquidity</span>
          </div>
        </div>
      </div>

      {/* Operational Breakdown Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#11141c] p-4 rounded-xl border border-slate-800 text-xs">
        <div className="border-r border-slate-800 pr-3">
          <span className="text-slate-400">Total Registered Customers:</span>
          <div className="font-bold text-base text-slate-100 mt-0.5">{customers.length}</div>
        </div>
        <div className="border-r border-slate-800 pr-3">
          <span className="text-slate-400">Fully Settled Orders:</span>
          <div className="font-bold text-base text-emerald-400 mt-0.5">
            {currencyMetrics.fullyPaidCount}
          </div>
        </div>
        <div className="border-r border-slate-800 pr-3">
          <span className="text-slate-400">Partially Paid / Deposits:</span>
          <div className="font-bold text-base text-amber-400 mt-0.5">
            {currencyMetrics.partialCount}
          </div>
        </div>
        <div>
          <span className="text-slate-400">Pending Full Balance:</span>
          <div className="font-bold text-base text-slate-300 mt-0.5">
            {currencyMetrics.unpaidCount}
          </div>
        </div>
      </div>

      {/* Two Column Layout: Service Categories & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Service Category Performance */}
        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#d4af37]" />
              <span>Revenue by Service Category ({selectedCurrency})</span>
            </h2>
          </div>

          <div className="space-y-3">
            {categorySales.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4">No transactions in this currency.</p>
            ) : (
              categorySales.map(([cat, total]) => {
                const percent =
                  currencyMetrics.totalSalesValue > 0
                    ? Math.round((total / currencyMetrics.totalSalesValue) * 100)
                    : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium truncate max-w-[200px]">{cat}</span>
                      <span className="font-mono text-slate-200">
                        {currencySymbol} {total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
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
              })
            )}
          </div>
        </div>

        {/* Recent Issued Receipts */}
        <div className="bg-[#141824] border border-slate-800 rounded-xl p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#d4af37]" />
              <span>Recently Issued Official Receipts</span>
            </h2>
            <span className="text-xs text-slate-400">Total logged: {receipts.length}</span>
          </div>

          <div className="divide-y divide-slate-800/80">
            {recentReceipts.length === 0 ? (
              <div className="py-12 text-center text-slate-400 italic">
                <p className="text-sm font-medium text-slate-300">
                  No transactions available. Create a new transaction to get started.
                </p>
                <button
                  type="button"
                  onClick={onNewTransaction}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#d4af37] hover:bg-[#e5be42] text-[#12151b] font-bold text-xs rounded shadow transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Transaction</span>
                </button>
              </div>
            ) : (
              recentReceipts.map((r) => {
                const currency =
                  r.snapshot?.transaction?.currency ||
                  (r.snapshot?.payment as any)?.currency ||
                  r.currency ||
                  'GHS';
                const curSymbol =
                  OFFICIAL_COMPANY_INFO.currencySymbols[currency] || currency;
                const paidAmount = Number(
                  r.snapshot?.payment?.amountPaidThisReceipt ??
                    (r.snapshot?.payment as any)?.amount ??
                    r.amount ??
                    0
                );
                const remainingBal = Number(
                  r.snapshot?.payment?.remainingBalance ??
                    (r.snapshot?.payment as any)?.balanceRemaining ??
                    r.balanceRemaining ??
                    r.snapshot?.totals?.balanceDue ??
                    0
                );
                const customerName =
                  r.snapshot?.customer?.name || (r as any).customerName || 'Valued Customer';
                const dateStr = r.issueDate || r.createdAt || new Date().toISOString();
                const payMethod =
                  r.snapshot?.payment?.paymentMethod || (r as any).paymentMethod || 'Settlement';

                return (
                  <div
                    key={r.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-800/40 px-2 rounded-lg transition"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {r.receiptNumber}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            r.status === 'Paid'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : r.status === 'Partially Paid'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-red-950 text-red-400 border border-red-800'
                          }`}
                        >
                          {r.status || 'Paid'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 font-medium mt-0.5">
                        {customerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatGhanaDate(dateStr)} · Staff: {r.staffName || 'Staff'} · {payMethod}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:text-right">
                      <div>
                        <div className="font-mono text-sm font-bold text-white">
                          {curSymbol}{' '}
                          {paidAmount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                          })}
                        </div>
                        {remainingBal > 0 && (
                          <div className="text-[11px] text-amber-400/90 font-mono">
                            Due: {remainingBal.toFixed(2)}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => onViewReceipt(r)}
                        className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded-lg hover:bg-slate-700 transition cursor-pointer"
                        title="View & Export Receipt"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              }))}
          </div>
        </div>
      </div>
    </div>
  );
};
