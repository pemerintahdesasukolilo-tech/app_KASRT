import {
  ArisanSchedule,
  CATEGORY_LABELS,
  DueCategory,
  DueRecord,
  FIELD_LIMITS,
  FIELD_PATTERNS,
  Household,
  METHOD_LABELS,
  PaymentMethod,
  RtSettings,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/kas';

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatRupiah(amount: number, withPrefix = true): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const prefix = withPrefix ? 'Rp ' : '';
  return isNegative ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace('.', ',');
    return `${sign}${val} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}${abs}`;
}

export function formatPeriodLabel(period: string, short = false): string {
  if (!FIELD_PATTERNS.period.test(period)) return period;
  const [year, monthStr] = period.split('-');
  const idx = parseInt(monthStr, 10) - 1;
  const name = short ? BULAN_SHORT_ID[idx] : BULAN_ID[idx];
  return `${name} ${year}`;
}

export function formatDateId(dateStr: string): string {
  if (!FIELD_PATTERNS.date.test(dateStr)) return dateStr || '-';
  const [year, monthStr, dayStr] = dateStr.split('-');
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  return `${day} ${BULAN_ID[monthIdx]} ${year}`;
}

export function getDaysUntil(targetDateStr: string, fromDateStr: string): number {
  if (!FIELD_PATTERNS.date.test(targetDateStr) || !FIELD_PATTERNS.date.test(fromDateStr)) {
    return 0;
  }
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const target = Date.UTC(ty, tm - 1, td);
  const from = Date.UTC(fy, fm - 1, fd);
  return Math.round((target - from) / (1000 * 60 * 60 * 24));
}

export function formatCountdownLabel(daysUntil: number): string {
  if (daysUntil === 0) return 'Hari ini';
  if (daysUntil === 1) return 'Besok';
  if (daysUntil > 1) return `${daysUntil} hari lagi`;
  return `${Math.abs(daysUntil)} hari lalu`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentPeriod(): string {
  return getTodayIso().slice(0, 7);
}

export function shiftPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const ny = date.getUTCFullYear();
  const nm = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export interface LedgerSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  kasUmumBalance: number;
  kasPjuBalance: number;
  arisanPoolBalance: number;
  sosialBalance: number;
  transactionCount: number;
}

export function computeLedgerSummary(transactions: Transaction[]): LedgerSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let arisanIn = 0;
  let arisanOut = 0;
  let sosialIn = 0;
  let pjuIn = 0;

  for (const tx of transactions) {
    if (tx.type === 'pemasukan') {
      totalIncome += tx.amount;
      if (tx.category === 'iuran_arisan') arisanIn += tx.amount;
      if (tx.category === 'dana_sosial') sosialIn += tx.amount;
      if (tx.category === 'iuran_pju') pjuIn += tx.amount;
    } else {
      totalExpense += tx.amount;
      if (tx.category === 'pencairan_arisan') arisanOut += tx.amount;
    }
  }

  const netBalance = totalIncome - totalExpense;
  const arisanPoolBalance = Math.max(0, arisanIn - arisanOut);
  const sosialBalance = sosialIn;
  const kasPjuBalance = pjuIn;
  const kasUmumBalance = netBalance - arisanPoolBalance - sosialBalance;

  return {
    totalIncome,
    totalExpense,
    netBalance,
    kasUmumBalance,
    kasPjuBalance,
    arisanPoolBalance,
    sosialBalance,
    transactionCount: transactions.length,
  };
}

export interface MonthlyPoint {
  period: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export function computeMonthlySeries(
  transactions: Transaction[],
  monthsCount = 4,
  anchorPeriod?: string,
): MonthlyPoint[] {
  const base = anchorPeriod && FIELD_PATTERNS.period.test(anchorPeriod)
    ? anchorPeriod
    : getCurrentPeriod();
  const periods: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    periods.push(shiftPeriod(base, -i));
  }

  const map = new Map<string, { income: number; expense: number }>();
  for (const p of periods) {
    map.set(p, { income: 0, expense: 0 });
  }

  for (const tx of transactions) {
    const p = tx.date.slice(0, 7);
    const bucket = map.get(p);
    if (!bucket) continue;
    if (tx.type === 'pemasukan') {
      bucket.income += tx.amount;
    } else {
      bucket.expense += tx.amount;
    }
  }

  return periods.map((p) => {
    const bucket = map.get(p) ?? { income: 0, expense: 0 };
    return {
      period: p,
      label: BULAN_SHORT_ID[parseInt(p.split('-')[1], 10) - 1],
      income: bucket.income,
      expense: bucket.expense,
      net: bucket.income - bucket.expense,
    };
  });
}

export interface CategorySlice {
  category: TransactionCategory;
  label: string;
  amount: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  type: TransactionType,
): CategorySlice[] {
  const totals = new Map<TransactionCategory, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    grandTotal += tx.amount;
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
  }

  if (grandTotal === 0) return [];

  return Array.from(totals.entries())
    .map(([category, amount]) => ({
      category,
      label: CATEGORY_LABELS[category],
      amount,
      percentage: Math.round((amount / grandTotal) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface DuesProgress {
  period: string;
  category: DueCategory | 'semua';
  expectedAmount: number;
  collectedAmount: number;
  paidCount: number;
  totalCount: number;
  percentage: number;
}

export function computeDuesProgress(
  households: Household[],
  dues: DueRecord[],
  period: string,
  category: DueCategory | 'semua' = 'kas_pju',
): DuesProgress {
  const periodDues = dues.filter((d) => d.period === period);

  if (category === 'kas_pju' || category === 'kas_rt' || category === 'sosial') {
    const totalCount = households.length;
    const expectedAmount = households.reduce((acc, h) => acc + h.monthlyKas, 0);
    const matching = periodDues.filter(
      (d) => d.category === category && d.status === 'lunas',
    );
    const paidIds = new Set(matching.map((d) => d.householdId));
    const collectedAmount = matching.reduce((acc, d) => acc + d.amount, 0);
    const paidCount = households.filter((h) => paidIds.has(h.id)).length;
    const percentage = totalCount === 0 ? 0 : Math.round((paidCount / totalCount) * 100);
    return { period, category, expectedAmount, collectedAmount, paidCount, totalCount, percentage };
  }

  if (category === 'arisan') {
    const members = households.filter((h) => h.isArisanMember);
    const totalCount = members.length;
    const expectedAmount = members.reduce((acc, h) => acc + h.monthlyArisan, 0);
    const paidIds = new Set(
      periodDues
        .filter((d) => d.category === 'arisan' && d.status === 'lunas')
        .map((d) => d.householdId),
    );
    const collectedAmount = periodDues
      .filter((d) => d.category === 'arisan' && d.status === 'lunas')
      .reduce((acc, d) => acc + d.amount, 0);
    const paidCount = members.filter((h) => paidIds.has(h.id)).length;
    const percentage = totalCount === 0 ? 0 : Math.round((paidCount / totalCount) * 100);
    return { period, category, expectedAmount, collectedAmount, paidCount, totalCount, percentage };
  }

  const relevant = periodDues;
  const totalCount = relevant.length;
  const paidItems = relevant.filter((d) => d.status === 'lunas');
  const paidCount = paidItems.length;
  const expectedAmount = relevant.reduce((acc, d) => acc + d.amount, 0);
  const collectedAmount = paidItems.reduce((acc, d) => acc + d.amount, 0);
  const percentage = totalCount === 0 ? 0 : Math.round((paidCount / totalCount) * 100);
  return { period, category, expectedAmount, collectedAmount, paidCount, totalCount, percentage };
}

export interface AnnualMatrixCell {
  month: number; // 1..12
  period: string; // YYYY-MM
  paid: boolean;
  amount: number;
  record: DueRecord | null;
}

export interface AnnualMatrixRow {
  number: number;
  household: Household;
  cells: AnnualMatrixCell[];
  paidMonthsCount: number;
  totalPaid: number;
}

export interface AnnualMonthlyTotal {
  month: number; // 1..12
  label: string; // Januari..Desember
  period: string;
  paidCount: number;
  totalAmount: number;
}

export interface AnnualDuesMatrix {
  year: number;
  category: DueCategory;
  unitRate: number;
  rows: AnnualMatrixRow[];
  monthlyTotals: AnnualMonthlyTotal[];
  grandTotal: number;
}

export function buildAnnualDuesMatrix(
  households: Household[],
  dues: DueRecord[],
  year: number,
  category: DueCategory,
  unitRate: number,
): AnnualDuesMatrix {
  const yearPrefix = `${year}-`;
  const lookup = new Map<string, DueRecord>();
  for (const d of dues) {
    if (d.category === category && d.period.startsWith(yearPrefix)) {
      lookup.set(`${d.householdId}:${d.period}`, d);
    }
  }

  const monthlyTotals: AnnualMonthlyTotal[] = Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const period = `${year}-${String(month).padStart(2, '0')}`;
    return {
      month,
      label: BULAN_ID[idx],
      period,
      paidCount: 0,
      totalAmount: 0,
    };
  });

  let grandTotal = 0;

  const rows: AnnualMatrixRow[] = households.map((household, rowIdx) => {
    let paidMonthsCount = 0;
    let totalPaid = 0;

    const cells: AnnualMatrixCell[] = monthlyTotals.map((mt) => {
      const record = lookup.get(`${household.id}:${mt.period}`) ?? null;
      const paid = record?.status === 'lunas';
      const amount = paid ? (record?.amount ?? unitRate) : 0;
      if (paid) {
        paidMonthsCount += 1;
        totalPaid += amount;
        mt.paidCount += 1;
        mt.totalAmount += amount;
        grandTotal += amount;
      }
      return {
        month: mt.month,
        period: mt.period,
        paid,
        amount,
        record,
      };
    });

    return {
      number: rowIdx + 1,
      household,
      cells,
      paidMonthsCount,
      totalPaid,
    };
  });

  return {
    year,
    category,
    unitRate,
    rows,
    monthlyTotals,
    grandTotal,
  };
}

export function getNextArisanSchedule(schedules: ArisanSchedule[]): ArisanSchedule | null {
  const upcoming = schedules
    .filter((s) => s.status === 'terjadwal')
    .sort((a, b) => a.drawDate.localeCompare(b.drawDate) || a.roundNumber - b.roundNumber);
  return upcoming[0] ?? null;
}

export function getEligibleArisanMembers(households: Household[]): Household[] {
  return households.filter((h) => h.isArisanMember && !h.hasWonArisan);
}

export function computeArisanPot(households: Household[]): number {
  return households
    .filter((h) => h.isArisanMember)
    .reduce((acc, h) => acc + h.monthlyArisan, 0);
}

export function buildArisanReminderText(
  schedule: ArisanSchedule,
  settings: Pick<RtSettings, 'rtName' | 'rwName' | 'treasurerName' | 'bankName' | 'bankAccountMasked'>,
  unpaidNames: string[] = [],
): string {
  const bankLine =
    settings.bankName && settings.bankAccountMasked
      ? `\nTransfer iuran: ${settings.bankName} ${settings.bankAccountMasked}`
      : '';
  const unpaidLine =
    unpaidNames.length > 0
      ? `\n\nPengingat iuran arisan belum lunas (${unpaidNames.length} KK): ${unpaidNames.slice(0, 6).join(', ')}${unpaidNames.length > 6 ? ', dll.' : '.'}`
      : '\n\nTerima kasih, seluruh iuran arisan bulan ini sudah tercatat lunas.';

  return [
    `PENGINGAT ARISAN WARGA ${settings.rtName.toUpperCase()} / ${settings.rwName.toUpperCase()}`,
    '',
    `Assalamu'alaikum & salam hangat Bapak/Ibu warga,`,
    `Mengingatkan jadwal arisan Putaran #${schedule.roundNumber} (${formatPeriodLabel(schedule.period)}):`,
    `- Hari/Tanggal: ${formatDateId(schedule.drawDate)}`,
    `- Waktu: ${schedule.time} WIB`,
    `- Tuan Rumah: ${schedule.hostName}`,
    `- Lokasi: ${schedule.location}`,
    `- Total Pool Arisan: ${formatRupiah(schedule.potAmount)}`,
    bankLine.trimStart(),
    unpaidLine.trimStart(),
    '',
    `Salam kompak,`,
    `Bendahara ${settings.treasurerName}`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim();
}

export function buildFinancialReportText(
  settings: Pick<RtSettings, 'rtName' | 'rwName' | 'treasurerName'>,
  periodLabel: string,
  summary: LedgerSummary,
  duesProgress: DuesProgress,
): string {
  return [
    `LAPORAN TRANSPARAN ${settings.rtName.toUpperCase()} / ${settings.rwName.toUpperCase()}`,
    `Periode: ${periodLabel}`,
    '--------------------------------',
    `Total Pemasukan : ${formatRupiah(summary.totalIncome)}`,
    `Total Pengeluaran: ${formatRupiah(summary.totalExpense)}`,
    `Saldo Akhir Kas : ${formatRupiah(summary.netBalance)}`,
    '',
    'Rincian Kantong Dana:',
    `- KAS PJU       : ${formatRupiah(summary.kasPjuBalance)}`,
    `- Dana Sosial   : ${formatRupiah(summary.sosialBalance)}`,
    `- Pool Arisan   : ${formatRupiah(summary.arisanPoolBalance)}`,
    '',
    `Kolektibilitas Iuran: ${duesProgress.paidCount}/${duesProgress.totalCount} warga (${duesProgress.percentage}%)`,
    `Jumlah Transaksi: ${summary.transactionCount} catatan`,
    '',
    `Dilaporkan secara terbuka oleh Bendahara ${settings.treasurerName}.`,
  ].join('\n');
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLedgerCsv(transactions: Transaction[]): string {
  const header = ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Nominal (Rp)', 'Catatan'];
  const rows = transactions.map((tx) => [
    tx.date,
    tx.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
    CATEGORY_LABELS[tx.category],
    tx.title,
    METHOD_LABELS[tx.method],
    tx.type === 'pemasukan' ? tx.amount : -tx.amount,
    tx.note,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export type ReportFund = 'kas_pju' | 'sosial';

export interface FundMemberRow {
  number: number;
  household: Household;
  paid: boolean;
  amount: number;
  paidAt: string;
  method: PaymentMethod;
  note: string;
}

export interface FundMonthlyReport {
  fund: ReportFund;
  fundTitle: string;
  period: string;
  periodLabel: string;
  unitRate: number;
  paidCount: number;
  totalCount: number;
  percentage: number;
  incomeFromDues: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  memberRows: FundMemberRow[];
  expenseTransactions: Transaction[];
  extraIncomeTransactions: Transaction[];
}

export interface FundYearMonthRow {
  month: number;
  period: string;
  shortLabel: string;
  label: string;
  paidCount: number;
  totalCount: number;
  income: number;
  expense: number;
  net: number;
}

export function matchesFundExpense(tx: Transaction, fund: ReportFund): boolean {
  if (tx.type !== 'pengeluaran') return false;
  const hay = `${tx.title} ${tx.note}`.toLowerCase();
  if (fund === 'kas_pju') {
    return (
      tx.category === 'operasional' ||
      /\b(pju|lampu|listrik|tiang|kabel)\b/.test(hay)
    );
  }
  return (
    tx.category === 'dana_sosial' ||
    /\b(sosial|sakit|duka|santunan|bantuan|besuk|meninggal|tali asih)\b/.test(hay)
  );
}

export function computeFundMonthlyReport(
  households: Household[],
  dues: DueRecord[],
  transactions: Transaction[],
  period: string,
  fund: ReportFund,
  unitRate: number,
): FundMonthlyReport {
  const fundTitle = fund === 'kas_pju' ? 'KAS PJU' : 'DANA SOSIAL';
  const dueMap = new Map<string, DueRecord>();
  for (const d of dues) {
    if (d.category === fund && d.period === period) {
      dueMap.set(d.householdId, d);
    }
  }

  let incomeFromDues = 0;
  let paidCount = 0;

  const memberRows: FundMemberRow[] = households.map((household, idx) => {
    const rec = dueMap.get(household.id);
    const paid = rec?.status === 'lunas';
    const amount = paid ? (rec?.amount ?? unitRate) : 0;
    if (paid) {
      paidCount += 1;
      incomeFromDues += amount;
    }
    return {
      number: idx + 1,
      household,
      paid,
      amount,
      paidAt: paid ? (rec?.paidAt ?? '') : '',
      method: rec?.method ?? 'tunai',
      note: rec?.note ?? '',
    };
  });

  const periodTxs = transactions.filter((t) => t.date.startsWith(period));
  const expenseTransactions = periodTxs.filter((t) => matchesFundExpense(t, fund));
  const totalExpense = expenseTransactions.reduce((acc, t) => acc + t.amount, 0);

  // Include manual extra income transactions for this fund that aren't auto-created from dues or demo aggregate rows
  const targetIncomeCategory: TransactionCategory = fund === 'kas_pju' ? 'iuran_pju' : 'dana_sosial';
  const extraIncomeTransactions = periodTxs.filter(
    (t) =>
      t.type === 'pemasukan' &&
      t.category === targetIncomeCategory &&
      !t.id.startsWith('tx-due-') &&
      !t.reference.startsWith('PJU-') &&
      !t.reference.startsWith('SOS-'),
  );
  const extraIncome = extraIncomeTransactions.reduce((acc, t) => acc + t.amount, 0);

  const totalIncome = incomeFromDues + extraIncome;
  const totalCount = households.length;
  const percentage = totalCount === 0 ? 0 : Math.round((paidCount / totalCount) * 100);

  return {
    fund,
    fundTitle,
    period,
    periodLabel: formatPeriodLabel(period),
    unitRate,
    paidCount,
    totalCount,
    percentage,
    incomeFromDues,
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    memberRows,
    expenseTransactions,
    extraIncomeTransactions,
  };
}

export function computeFundYearlyRecap(
  households: Household[],
  dues: DueRecord[],
  transactions: Transaction[],
  year: number,
  fund: ReportFund,
  unitRate: number,
): FundYearMonthRow[] {
  return Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const period = `${year}-${String(month).padStart(2, '0')}`;
    const report = computeFundMonthlyReport(households, dues, transactions, period, fund, unitRate);
    return {
      month,
      period,
      shortLabel: BULAN_SHORT_ID[idx],
      label: BULAN_ID[idx],
      paidCount: report.paidCount,
      totalCount: report.totalCount,
      income: report.totalIncome,
      expense: report.totalExpense,
      net: report.netBalance,
    };
  });
}

export function buildFundReportText(
  settings: Pick<RtSettings, 'rtName' | 'rwName' | 'treasurerName'>,
  report: FundMonthlyReport,
): string {
  const unpaidNames = report.memberRows.filter((r) => !r.paid).map((r) => r.household.name);
  const paidLines = report.memberRows.map(
    (r) =>
      `${r.number}. ${r.household.name}: ${r.paid ? `√ (${formatRupiah(r.amount)})` : 'Belum'}`,
  );
  const expenseLines =
    report.expenseTransactions.length > 0
      ? [
          '',
          'Rincian Pengeluaran:',
          ...report.expenseTransactions.map(
            (tx) => `- ${tx.title}: ${formatRupiah(tx.amount)} (${formatDateId(tx.date)})`,
          ),
        ]
      : [];

  return [
    `LAPORAN ${report.fundTitle} ${settings.rtName.toUpperCase()} / ${settings.rwName.toUpperCase()}`,
    `Periode: ${report.periodLabel}`,
    '--------------------------------',
    `Pemasukan   : ${formatRupiah(report.totalIncome)}`,
    `Pengeluaran : ${formatRupiah(report.totalExpense)}`,
    `Saldo Bersih: ${formatRupiah(report.netBalance)}`,
    `Warga Lunas : ${report.paidCount}/${report.totalCount} (${report.percentage}%)`,
    '',
    'Status Pembayaran Warga:',
    ...paidLines,
    ...expenseLines,
    unpaidNames.length > 0 ? `\nBelum lunas: ${unpaidNames.join(', ')}.` : '\nSeluruh warga sudah lunas bulan ini.',
    '',
    `Dilaporkan terbuka oleh Bendahara ${settings.treasurerName}.`,
  ].join('\n');
}

export function buildFundCsv(report: FundMonthlyReport): string {
  const header = ['Jenis', 'No', 'Nama / Keterangan', 'Status / Tanggal', 'Metode', 'Nominal (Rp)', 'Catatan'];
  const rows: (string | number)[][] = report.memberRows.map((r) => [
    `Iuran ${report.fundTitle}`,
    r.number,
    r.household.name,
    r.paid ? `Lunas (${r.paidAt || report.period})` : 'Belum',
    r.paid ? METHOD_LABELS[r.method] : '-',
    r.paid ? r.amount : 0,
    r.note,
  ]);
  for (const tx of report.extraIncomeTransactions) {
    rows.push([
      'Pemasukan Lain',
      '',
      tx.title,
      tx.date,
      METHOD_LABELS[tx.method],
      tx.amount,
      tx.note,
    ]);
  }
  for (const tx of report.expenseTransactions) {
    rows.push([
      'Pengeluaran',
      '',
      tx.title,
      tx.date,
      METHOD_LABELS[tx.method],
      -tx.amount,
      tx.note,
    ]);
  }
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function validateTransactionInput(input: {
  title: string;
  amount: string | number;
  date: string;
  note?: string;
}): string | null {
  const title = input.title.trim();
  if (title.length < FIELD_LIMITS.txTitleMin) return 'Nama transaksi minimal 2 karakter.';
  if (title.length > FIELD_LIMITS.txTitleMax) return `Nama transaksi maksimal ${FIELD_LIMITS.txTitleMax} karakter.`;

  const numeric = typeof input.amount === 'number' ? input.amount : Number(String(input.amount).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return 'Nominal harus lebih besar dari Rp 0.';
  if (numeric > FIELD_LIMITS.maxTxAmount) return `Nominal maksimal ${formatRupiah(FIELD_LIMITS.maxTxAmount)}.`;

  if (!FIELD_PATTERNS.date.test(input.date)) return 'Format tanggal tidak valid (YYYY-MM-DD).';
  if ((input.note ?? '').length > FIELD_LIMITS.txNoteMax) return `Catatan maksimal ${FIELD_LIMITS.txNoteMax} karakter.`;
  return null;
}

export function validateHouseholdInput(input: {
  name: string;
  houseCode: string;
  monthlyKas: number;
  monthlyArisan: number;
  phone?: string;
}): string | null {
  const name = input.name.trim();
  if (name.length < FIELD_LIMITS.nameMin) return 'Nama kepala keluarga minimal 2 karakter.';
  if (name.length > FIELD_LIMITS.nameMax) return `Nama maksimal ${FIELD_LIMITS.nameMax} karakter.`;

  const code = input.houseCode.trim();
  if (code.length < FIELD_LIMITS.houseCodeMin || code.length > FIELD_LIMITS.houseCodeMax) {
    return 'Kode rumah/blok harus 2–24 karakter.';
  }
  if (!FIELD_PATTERNS.houseCode.test(code)) {
    return 'Kode rumah hanya boleh berisi huruf, angka, spasi, -, /, atau titik.';
  }
  if (!Number.isFinite(input.monthlyKas) || input.monthlyKas < 0 || input.monthlyKas > FIELD_LIMITS.maxDueAmount) {
    return 'Nominal iuran kas tidak valid.';
  }
  if (!Number.isFinite(input.monthlyArisan) || input.monthlyArisan < 0 || input.monthlyArisan > FIELD_LIMITS.maxDueAmount) {
    return 'Nominal iuran arisan tidak valid.';
  }
  if ((input.phone ?? '').length > FIELD_LIMITS.phoneMax) {
    return `Nomor telepon maksimal ${FIELD_LIMITS.phoneMax} karakter.`;
  }
  return null;
}

export function validateScheduleInput(input: {
  drawDate: string;
  time: string;
  hostName: string;
  location: string;
  potAmount: number;
  note?: string;
}): string | null {
  if (!FIELD_PATTERNS.date.test(input.drawDate)) return 'Pilih tanggal pengundian yang valid.';
  if (!FIELD_PATTERNS.time.test(input.time)) return 'Format waktu harus JJ:MM (contoh 19:30).';
  if (input.hostName.trim().length < FIELD_LIMITS.nameMin) return 'Nama tuan rumah minimal 2 karakter.';
  if (input.location.trim().length < FIELD_LIMITS.locationMin) return 'Lokasi pertemuan minimal 2 karakter.';
  if (input.location.trim().length > FIELD_LIMITS.locationMax) return `Lokasi maksimal ${FIELD_LIMITS.locationMax} karakter.`;
  if (!Number.isFinite(input.potAmount) || input.potAmount < 0 || input.potAmount > FIELD_LIMITS.maxTxAmount) {
    return 'Total pool arisan tidak valid.';
  }
  if ((input.note ?? '').length > FIELD_LIMITS.notesMax) return `Catatan maksimal ${FIELD_LIMITS.notesMax} karakter.`;
  return null;
}

export function parseCurrencyInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10);
}

export function sanitizeMethod(val: string): PaymentMethod {
  if (val === 'transfer' || val === 'qris') return val;
  return 'tunai';
}
