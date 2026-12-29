import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  DueRecord,
  Household,
  METHOD_LABELS,
  RtSettings,
  Transaction,
  TransactionType,
} from '../types/kas';
import {
  buildFinancialReportText,
  buildFundCsv,
  buildFundReportText,
  buildLedgerCsv,
  computeCategoryBreakdown,
  computeFundMonthlyReport,
  computeFundYearlyRecap,
  computeLedgerSummary,
  computeMonthlySeries,
  type DuesProgress,
  formatDateId,
  formatPeriodLabel,
  formatRupiah,
  type ReportFund,
  shiftPeriod,
} from '../utils/finance';
import { CashflowChart, CategoryBreakdownList } from './CashflowChart';

type ReportTab = ReportFund | 'semua';

interface LaporanViewProps {
  settings: RtSettings;
  households: Household[];
  dues: DueRecord[];
  transactions: Transaction[];
  currentPeriod: string;
  pjuRate: number;
  sosialRate: number;
  kasProgress: DuesProgress;
  onDeleteTransaction: (id: string) => Promise<void>;
  onShareReportText: (title: string, text: string) => void;
}

export function LaporanView({
  settings,
  households,
  dues,
  transactions,
  currentPeriod,
  pjuRate,
  sosialRate,
  kasProgress,
  onDeleteTransaction,
  onShareReportText,
}: LaporanViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('kas_pju');

  // Default to the latest month that has KAS PJU / DANA SOSIAL dues recorded (fallback to currentPeriod)
  const [selectedPeriod, setSelectedPeriod] = useState<string>(() => {
    const curYearPrefix = currentPeriod.slice(0, 4);
    const periodsWithDues = dues
      .filter((d) => (d.category === 'kas_pju' || d.category === 'sosial') && d.status === 'lunas' && d.period.startsWith(curYearPrefix))
      .map((d) => d.period)
      .sort();
    return periodsWithDues[periodsWithDues.length - 1] ?? currentPeriod;
  });

  const [scope, setScope] = useState<'semua' | 'bulan_ini'>('semua');
  const [typeFilter, setTypeFilter] = useState<'semua' | TransactionType>('semua');
  const [search, setSearch] = useState('');

  const selectedYear = parseInt(selectedPeriod.slice(0, 4), 10) || new Date().getFullYear();

  // Separate monthly + yearly reports for KAS PJU and DANA SOSIAL
  const activeFund: ReportFund = activeTab === 'sosial' ? 'sosial' : 'kas_pju';
  const activeUnitRate = activeFund === 'kas_pju' ? pjuRate : sosialRate;

  const fundReport = useMemo(
    () =>
      computeFundMonthlyReport(
        households,
        dues,
        transactions,
        selectedPeriod,
        activeFund,
        activeUnitRate,
      ),
    [households, dues, transactions, selectedPeriod, activeFund, activeUnitRate],
  );

  const fundYearlyRecap = useMemo(
    () =>
      computeFundYearlyRecap(
        households,
        dues,
        transactions,
        selectedYear,
        activeFund,
        activeUnitRate,
      ),
    [households, dues, transactions, selectedYear, activeFund, activeUnitRate],
  );

  const fundYearlyTotals = useMemo(
    () =>
      fundYearlyRecap.reduce(
        (acc, r) => ({
          income: acc.income + r.income,
          expense: acc.expense + r.expense,
          net: acc.net + r.net,
        }),
        { income: 0, expense: 0, net: 0 },
      ),
    [fundYearlyRecap],
  );

  // General ledger ("Semua Kas") data
  const scopedTransactions = useMemo(() => {
    if (scope === 'bulan_ini') {
      return transactions.filter((t) => t.date.startsWith(selectedPeriod));
    }
    return transactions;
  }, [transactions, scope, selectedPeriod]);

  const summary = useMemo(
    () => computeLedgerSummary(scopedTransactions),
    [scopedTransactions],
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(transactions, 3, currentPeriod),
    [transactions, currentPeriod],
  );

  const expenseBreakdown = useMemo(
    () => computeCategoryBreakdown(scopedTransactions, 'pengeluaran'),
    [scopedTransactions],
  );

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedTransactions.filter((t) => {
      if (typeFilter !== 'semua' && t.type !== typeFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !CATEGORY_LABELS[t.category].toLowerCase().includes(q) &&
        !t.note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedTransactions, typeFilter, search]);

  const subtitleText =
    activeTab === 'semua'
      ? `${settings.rtName} · ${settings.rwName} · ${scope === 'bulan_ini' ? formatPeriodLabel(selectedPeriod) : 'Semua Periode Tercatat'}`
      : `${settings.rtName} · ${settings.rwName} · ${fundReport.fundTitle} · ${fundReport.periodLabel}`;

  const handleDownloadCsv = () => {
    const isGeneral = activeTab === 'semua';
    const csv = isGeneral ? buildLedgerCsv(filteredLedger) : buildFundCsv(fundReport);
    const filename = isGeneral
      ? `laporan-kas-rt-${scope === 'bulan_ini' ? selectedPeriod : 'semua'}.csv`
      : `laporan-${activeFund}-${selectedPeriod}.csv`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareWa = () => {
    if (activeTab === 'semua') {
      const label =
        scope === 'bulan_ini' ? formatPeriodLabel(selectedPeriod) : 'Semua Periode Tercatat';
      const text = buildFinancialReportText(settings, label, summary, kasProgress);
      onShareReportText('Ringkasan Laporan Keuangan WA', text);
      return;
    }
    const text = buildFundReportText(settings, fundReport);
    onShareReportText(`Laporan ${fundReport.fundTitle} — ${fundReport.periodLabel}`, text);
  };

  return (
    <div className="space-y-4 sm:space-y-5 print-container">
      {/* Header + Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#132018]">
            Laporan Keuangan
          </h1>
          <p className="text-sm text-[#5A655E] mt-0.5">{subtitleText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleShareWa}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#ECF5F0] text-[#0F6B4B] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#DCECE3] transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            Salin WA
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE2DD] text-[#132018] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#F4F6F4] transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Cetak laporan keuangan PDF"
            className="min-h-[42px] min-w-[42px] px-3 py-2 rounded-xl bg-white border border-[#DCE2DD] text-[#132018] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#F4F6F4] transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Cetak</span>
          </button>
        </div>
      </div>

      {/* 3-Way Separate Report Tabs: KAS PJU | DANA SOSIAL | Semua Kas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-[#E9EDE9] rounded-xl w-full sm:w-auto sm:min-w-[360px]"
          role="tablist"
          aria-label="Pilih jenis laporan"
        >
          {([
            ['kas_pju', 'KAS PJU'],
            ['sosial', 'DANA SOSIAL'],
            ['semua', 'Semua Kas'],
          ] as [ReportTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`min-h-[40px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === key
                  ? 'bg-white text-[#132018] shadow-sm'
                  : 'text-[#5A655E] hover:text-[#132018]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Month stepper for KAS PJU / DANA SOSIAL, or Scope toggle for Semua Kas */}
        {activeTab === 'semua' ? (
          <div className="inline-flex items-center gap-1 p-1 bg-[#E9EDE9] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setScope('semua')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                scope === 'semua'
                  ? 'bg-white text-[#132018] shadow-sm'
                  : 'text-[#5A655E] hover:text-[#132018]'
              }`}
            >
              Semua Periode
            </button>
            <button
              type="button"
              onClick={() => setScope('bulan_ini')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                scope === 'bulan_ini'
                  ? 'bg-white text-[#132018] shadow-sm'
                  : 'text-[#5A655E] hover:text-[#132018]'
              }`}
            >
              {formatPeriodLabel(selectedPeriod, true)}
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center justify-between sm:justify-center gap-1 bg-white border border-[#E4E8E4] rounded-xl px-1 py-0.5 self-start sm:self-auto w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedPeriod(shiftPeriod(selectedPeriod, -1))}
              aria-label="Bulan sebelumnya"
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-display text-sm font-bold text-[#132018] min-w-[140px] text-center whitespace-nowrap">
              {formatPeriodLabel(selectedPeriod)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedPeriod(shiftPeriod(selectedPeriod, 1))}
              aria-label="Bulan berikutnya"
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* SEPARATE FUND REPORT VIEW (KAS PJU or DANA SOSIAL) */}
      {activeTab !== 'semua' ? (
        <div className="space-y-4 sm:space-y-5">
          {/* Quick 12-month selector bar (6x2 on mobile, 12x1 on desktop) */}
          <div
            className="no-print grid grid-cols-6 sm:grid-cols-12 gap-1.5"
            role="group"
            aria-label={`Pilih bulan laporan ${fundReport.fundTitle} tahun ${selectedYear}`}
          >
            {fundYearlyRecap.map((m) => {
              const active = m.period === selectedPeriod;
              const hasData = m.income > 0 || m.expense > 0;
              return (
                <button
                  key={m.period}
                  type="button"
                  onClick={() => setSelectedPeriod(m.period)}
                  aria-pressed={active}
                  className={`min-h-[40px] px-1 py-1.5 rounded-lg border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'bg-[#0F6B4B] border-[#0F6B4B] text-white'
                      : hasData
                        ? 'bg-[#ECF5F0] border-[#CDE4D7] text-[#0F6B4B] hover:bg-[#DCECE3]'
                        : 'bg-white border-[#E4E8E4] text-[#5A655E] hover:bg-[#F4F6F4]'
                  }`}
                >
                  <span>{m.shortLabel}</span>
                  {hasData && !active && (
                    <span className="w-1 h-1 rounded-full bg-[#0F6B4B]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 3-Column KPI Strip for selected fund & month */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">
                Pemasukan {fundReport.fundTitle}
              </p>
              <p className="font-display text-2xl font-bold text-[#0F6B4B] tabular-nums mt-1">
                {formatRupiah(fundReport.totalIncome)}
              </p>
              <p className="text-xs text-[#5A655E] mt-1 tabular-nums">
                {fundReport.paidCount}/{fundReport.totalCount} warga lunas ({fundReport.percentage}%)
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">
                Pengeluaran {fundReport.fundTitle}
              </p>
              <p className="font-display text-2xl font-bold text-[#B42318] tabular-nums mt-1">
                {formatRupiah(fundReport.totalExpense)}
              </p>
              <p className="text-xs text-[#5A655E] mt-1 tabular-nums">
                {fundReport.expenseTransactions.length} catatan bulan ini
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">
                Saldo Bersih · {fundReport.periodLabel}
              </p>
              <p className="font-display text-2xl font-bold text-[#132018] tabular-nums mt-1">
                {formatRupiah(fundReport.netBalance)}
              </p>
              <p className="text-xs text-[#5A655E] mt-1 tabular-nums">
                Akumulasi {selectedYear}: {formatRupiah(fundYearlyTotals.net)}
              </p>
            </div>
          </section>

          {/* Split Detail Cards: Resident Payment Status + Fund Expenses */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {/* Resident Payments for the Selected Month */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden print-card">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#ECEFEA] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#132018]">
                    Iuran Warga — {fundReport.periodLabel}
                  </h2>
                  <p className="text-xs text-[#5A655E] mt-0.5">
                    Tarif {fundReport.fundTitle} @ {formatRupiah(fundReport.unitRate)}
                  </p>
                </div>
                <span className="font-display text-sm font-bold text-[#0F6B4B] tabular-nums whitespace-nowrap">
                  {fundReport.paidCount}/{fundReport.totalCount} √
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F6F8F6] text-left text-xs text-[#5A655E] font-semibold">
                      <th className="px-3 sm:px-4 py-2.5 w-10 text-center">No</th>
                      <th className="px-2 sm:px-3 py-2.5">Nama</th>
                      <th className="px-2 sm:px-3 py-2.5 text-center w-20">Status</th>
                      <th className="px-3 sm:px-4 py-2.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFEA]">
                    {fundReport.memberRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#5A655E]">
                          Belum ada daftar warga.
                        </td>
                      </tr>
                    ) : (
                      fundReport.memberRows.map((row) => (
                        <tr key={row.household.id} className={row.paid ? 'bg-white' : 'bg-[#FAFBFA]'}>
                          <td className="px-3 sm:px-4 py-2.5 text-center text-xs tabular-nums text-[#5A655E]">
                            {row.number}
                          </td>
                          <td className="px-2 sm:px-3 py-2.5">
                            <p className="font-semibold text-[#132018]">{row.household.name}</p>
                            <p className="text-[11px] text-[#5A655E] mt-0.5">
                              {row.paid
                                ? `${row.paidAt ? formatDateId(row.paidAt) : fundReport.periodLabel} · ${METHOD_LABELS[row.method]}`
                                : 'Belum bayar'}
                            </p>
                          </td>
                          <td className="px-2 sm:px-3 py-2.5 text-center">
                            <span
                              className={`text-sm font-bold ${
                                row.paid ? 'text-[#0F6B4B]' : 'text-[#8C988F]'
                              }`}
                            >
                              {row.paid ? '√' : '-'}
                            </span>
                          </td>
                          <td className="px-3 sm:px-4 py-2.5 text-right font-display font-semibold tabular-nums whitespace-nowrap text-[#132018]">
                            {row.paid ? formatRupiah(row.amount) : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F6F8F6] font-bold">
                      <td colSpan={3} className="px-3 sm:px-4 py-2.5 text-sm text-[#132018]">
                        Total Iuran {fundReport.periodLabel}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 text-right font-display text-sm tabular-nums text-[#0F6B4B] whitespace-nowrap">
                        {formatRupiah(fundReport.incomeFromDues)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Expense Transactions for this Fund & Month */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden print-card flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#ECEFEA]">
                <h2 className="font-display text-base font-bold text-[#132018]">
                  Pengeluaran {fundReport.fundTitle}
                </h2>
                <p className="text-xs text-[#5A655E] mt-0.5">
                  Catatan keluar bulan {fundReport.periodLabel}
                </p>
              </div>

              {fundReport.expenseTransactions.length === 0 ? (
                <div className="px-5 py-10 text-center flex-1 flex flex-col items-center justify-center">
                  <p className="text-sm font-medium text-[#132018]">
                    Belum ada pengeluaran bulan ini
                  </p>
                  <p className="text-xs text-[#5A655E] mt-1 max-w-[260px]">
                    {activeFund === 'kas_pju'
                      ? 'Catat pengeluaran kategori Operasional atau berlabel PJU/Lampu untuk tampil di sini.'
                      : 'Catat pengeluaran kategori Dana Sosial atau berlabel santunan/duka/bantuan untuk tampil di sini.'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#ECEFEA] flex-1">
                  {fundReport.expenseTransactions.map((tx) => (
                    <li key={tx.id} className="px-4 sm:px-5 py-3 flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-full bg-[#FEF3F2] text-[#B42318] flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#132018] truncate">{tx.title}</p>
                        <p className="text-xs text-[#5A655E] truncate">
                          {formatDateId(tx.date)} · {METHOD_LABELS[tx.method]}
                          {tx.note ? ` · ${tx.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-display text-sm font-bold text-[#B42318] tabular-nums whitespace-nowrap">
                          -{formatRupiah(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Hapus pengeluaran ${tx.title}`}
                          className="no-print min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#7A867E] hover:text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* 12-Month Recap Table (Clickable rows to inspect any month) */}
          <section className="bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden print-card">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#ECEFEA] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#132018]">
                  Rekap Bulanan {fundReport.fundTitle} — {selectedYear}
                </h2>
                <p className="text-xs text-[#5A655E] mt-0.5">
                  Ketuk baris bulan untuk melihat rincian per warga.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#F6F8F6] text-[#5A655E] font-semibold">
                    <th className="px-3 sm:px-4 py-2.5 text-left">Bulan</th>
                    <th className="px-2 sm:px-3 py-2.5 text-center w-20">Lunas</th>
                    <th className="px-2 sm:px-3 py-2.5 text-right">Masuk</th>
                    <th className="px-2 sm:px-3 py-2.5 text-right">Keluar</th>
                    <th className="px-3 sm:px-4 py-2.5 text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFEA]">
                  {fundYearlyRecap.map((m) => {
                    const active = m.period === selectedPeriod;
                    return (
                      <tr
                        key={m.period}
                        onClick={() => setSelectedPeriod(m.period)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[#ECF5F0]' : 'bg-white hover:bg-[#F8FAF8]'
                        }`}
                      >
                        <td className="px-3 sm:px-4 py-2 font-semibold text-[#132018] whitespace-nowrap">
                          {m.label}
                        </td>
                        <td className="px-2 sm:px-3 py-2 text-center tabular-nums text-[#4D5A52]">
                          {m.paidCount}/{m.totalCount}
                        </td>
                        <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-[#0F6B4B] whitespace-nowrap">
                          {m.income > 0 ? formatRupiah(m.income) : '-'}
                        </td>
                        <td className="px-2 sm:px-3 py-2 text-right tabular-nums text-[#B42318] whitespace-nowrap">
                          {m.expense > 0 ? formatRupiah(m.expense) : '-'}
                        </td>
                        <td className="px-3 sm:px-4 py-2 text-right font-display font-semibold tabular-nums text-[#132018] whitespace-nowrap">
                          {m.income > 0 || m.expense > 0 ? formatRupiah(m.net) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F6F8F6] font-bold">
                    <td colSpan={2} className="px-3 sm:px-4 py-2.5 text-[#132018]">
                      Total {selectedYear}
                    </td>
                    <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums text-[#0F6B4B] whitespace-nowrap">
                      {formatRupiah(fundYearlyTotals.income)}
                    </td>
                    <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums text-[#B42318] whitespace-nowrap">
                      {formatRupiah(fundYearlyTotals.expense)}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-right font-display tabular-nums text-[#132018] whitespace-nowrap">
                      {formatRupiah(fundYearlyTotals.net)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* GENERAL COMBINED LEDGER ("Semua Kas") */
        <div className="space-y-5">
          {/* 3-Column KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">Total Pemasukan</p>
              <p className="font-display text-2xl font-bold text-[#0F6B4B] tabular-nums mt-1">
                {formatRupiah(summary.totalIncome)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">Total Pengeluaran</p>
              <p className="font-display text-2xl font-bold text-[#B42318] tabular-nums mt-1">
                {formatRupiah(summary.totalExpense)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 print-card">
              <p className="text-xs font-medium text-[#5A655E]">Saldo Bersih</p>
              <p className="font-display text-2xl font-bold text-[#132018] tabular-nums mt-1">
                {formatRupiah(summary.netBalance)}
              </p>
            </div>
          </section>

          {/* Charts Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E8E4] p-5 print-card">
              <CashflowChart data={monthlySeries} />
            </div>
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E8E4] p-5 print-card">
              <CategoryBreakdownList
                title="Komposisi Pengeluaran"
                slices={expenseBreakdown}
                accentColor="#C97B63"
                emptyText="Belum ada pengeluaran pada periode ini."
              />
            </div>
          </section>

          {/* Filterable General Cash Ledger */}
          <section className="bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden print-card">
            <div className="px-5 py-4 border-b border-[#ECEFEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#132018]">
                  Buku Kas Umum ({filteredLedger.length})
                </h2>
                <p className="text-xs text-[#5A655E] mt-0.5">
                  Seluruh transaksi gabungan termasuk Arisan, KAS PJU, dan Dana Sosial.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 no-print">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7A867E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <label htmlFor="cari-transaksi" className="sr-only">
                    Cari transaksi
                  </label>
                  <input
                    id="cari-transaksi"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari keterangan..."
                    className="w-full sm:w-48 min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E4E8E4] text-sm text-[#132018] focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#F2F5F2] rounded-xl shrink-0">
                  {([
                    ['semua', 'Semua'],
                    ['pemasukan', 'Masuk'],
                    ['pengeluaran', 'Keluar'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTypeFilter(key)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                        typeFilter === key
                          ? 'bg-white text-[#132018] shadow-sm'
                          : 'text-[#5A655E] hover:text-[#132018]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-[#132018]">
                  Tidak ada transaksi yang ditemukan
                </p>
                <p className="text-xs text-[#5A655E] mt-1">
                  Ubah filter jenis atau kata kunci pencarian.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#ECEFEA]">
                {filteredLedger.map((tx) => {
                  const isIncome = tx.type === 'pemasukan';
                  return (
                    <li
                      key={tx.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center gap-3 hover:bg-[#F9FAF9] transition-colors"
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isIncome
                            ? 'bg-[#ECF5F0] text-[#0F6B4B]'
                            : 'bg-[#FEF3F2] text-[#B42318]'
                        }`}
                        aria-hidden="true"
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#132018] truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-[#5A655E] mt-0.5 truncate">
                          {CATEGORY_LABELS[tx.category]} · {formatDateId(tx.date)} · {METHOD_LABELS[tx.method]}
                          {tx.note ? ` · ${tx.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <p
                          className={`font-display text-sm font-bold tabular-nums whitespace-nowrap ${
                            isIncome ? 'text-[#0F6B4B]' : 'text-[#B42318]'
                          }`}
                        >
                          {isIncome ? '+' : '-'}{formatRupiah(tx.amount)}
                        </p>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Hapus transaksi ${tx.title}`}
                          className="no-print min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#7A867E] hover:text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      <footer className="text-xs text-[#5A655E] px-1 pt-1">
        Dilaporkan oleh Bendahara {settings.treasurerName} ·{' '}
        {activeTab === 'semua'
          ? `${summary.transactionCount} catatan diverifikasi.`
          : `${fundReport.fundTitle} ${fundReport.periodLabel} (${fundReport.paidCount}/${fundReport.totalCount} warga lunas).`}
      </footer>
    </div>
  );
}
