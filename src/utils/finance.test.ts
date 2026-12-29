import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArisanReminderText,
  buildFinancialReportText,
  buildLedgerCsv,
  computeCategoryBreakdown,
  computeDuesProgress,
  computeLedgerSummary,
  computeMonthlySeries,
  formatCountdownLabel,
  formatPeriodLabel,
  formatRupiah,
  getDaysUntil,
  getEligibleArisanMembers,
  getNextArisanSchedule,
  parseCurrencyInput,
  validateHouseholdInput,
  validateScheduleInput,
  validateTransactionInput,
} from './finance';
import type { ArisanSchedule, DueRecord, Household, Transaction } from '../types/kas';

const sampleHouseholds: Household[] = [
  {
    id: 'hh1',
    ownerId: 'u1',
    name: 'Bpk. Hendra Wijaya',
    houseCode: 'Blok A-01',
    isArisanMember: true,
    hasWonArisan: true,
    monthlyKas: 50000,
    monthlyArisan: 100000,
  },
  {
    id: 'hh2',
    ownerId: 'u1',
    name: 'Ibu Ratna Sari',
    houseCode: 'Blok A-02',
    isArisanMember: true,
    hasWonArisan: false,
    monthlyKas: 50000,
    monthlyArisan: 100000,
  },
  {
    id: 'hh3',
    ownerId: 'u1',
    name: 'Bpk. Joko Susilo',
    houseCode: 'Blok A-03',
    isArisanMember: false,
    hasWonArisan: false,
    monthlyKas: 50000,
    monthlyArisan: 0,
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    ownerId: 'u1',
    type: 'pemasukan',
    category: 'iuran_kas',
    title: 'Iuran Kas Desember',
    amount: 150000,
    date: '2026-12-05',
    method: 'tunai',
    note: '',
    reference: '',
  },
  {
    id: 't2',
    ownerId: 'u1',
    type: 'pemasukan',
    category: 'iuran_arisan',
    title: 'Iuran Arisan Putaran 2',
    amount: 200000,
    date: '2026-12-06',
    method: 'transfer',
    note: '',
    reference: '',
  },
  {
    id: 't3',
    ownerId: 'u1',
    type: 'pemasukan',
    category: 'dana_sosial',
    title: 'Dana Sosial Warga',
    amount: 50000,
    date: '2026-12-07',
    method: 'qris',
    note: '',
    reference: '',
  },
  {
    id: 't4',
    ownerId: 'u1',
    type: 'pengeluaran',
    category: 'kebersihan',
    title: 'Iuran Angkut Sampah',
    amount: 75000,
    date: '2026-12-10',
    method: 'tunai',
    note: 'Bulan Desember',
    reference: '',
  },
];

test('formatRupiah formats positive, zero, and negative Indonesian amounts', () => {
  assert.equal(formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(-50000), '-Rp 50.000');
  assert.equal(formatRupiah(75000, false), '75.000');
});

test('formatPeriodLabel and countdown helpers work accurately', () => {
  assert.equal(formatPeriodLabel('2026-12'), 'Desember 2026');
  assert.equal(formatPeriodLabel('2027-01', true), 'Jan 2027');
  assert.equal(getDaysUntil('2027-01-05', '2026-12-29'), 7);
  assert.equal(formatCountdownLabel(0), 'Hari ini');
  assert.equal(formatCountdownLabel(1), 'Besok');
  assert.equal(formatCountdownLabel(7), '7 hari lagi');
});

test('computeLedgerSummary separates Kas Umum, Pool Arisan, and Dana Sosial', () => {
  const s = computeLedgerSummary(sampleTransactions);
  assert.equal(s.totalIncome, 400000);
  assert.equal(s.totalExpense, 75000);
  assert.equal(s.netBalance, 325000);
  assert.equal(s.arisanPoolBalance, 200000);
  assert.equal(s.sosialBalance, 50000);
  assert.equal(s.kasUmumBalance, 75000);
  assert.equal(s.transactionCount, 4);
});

test('computeMonthlySeries buckets transactions across requested months', () => {
  const series = computeMonthlySeries(sampleTransactions, 3, '2026-12');
  assert.equal(series.length, 3);
  assert.equal(series[2].period, '2026-12');
  assert.equal(series[2].income, 400000);
  assert.equal(series[2].expense, 75000);
  assert.equal(series[0].income, 0);
});

test('computeCategoryBreakdown calculates percentages accurately', () => {
  const incomeSlices = computeCategoryBreakdown(sampleTransactions, 'pemasukan');
  assert.equal(incomeSlices[0].category, 'iuran_arisan');
  assert.equal(incomeSlices[0].percentage, 50);
});

test('computeDuesProgress tracks paid vs expected for kas_rt and arisan', () => {
  const dues: DueRecord[] = [
    {
      id: 'd1',
      ownerId: 'u1',
      householdId: 'hh1',
      householdName: 'Bpk. Hendra Wijaya',
      houseCode: 'Blok A-01',
      period: '2026-12',
      category: 'kas_rt',
      amount: 50000,
      status: 'lunas',
      method: 'tunai',
      paidAt: '2026-12-05',
      note: '',
    },
    {
      id: 'd2',
      ownerId: 'u1',
      householdId: 'hh2',
      householdName: 'Ibu Ratna Sari',
      houseCode: 'Blok A-02',
      period: '2026-12',
      category: 'arisan',
      amount: 100000,
      status: 'lunas',
      method: 'transfer',
      paidAt: '2026-12-06',
      note: '',
    },
  ];
  const kas = computeDuesProgress(sampleHouseholds, dues, '2026-12', 'kas_rt');
  assert.equal(kas.paidCount, 1);
  assert.equal(kas.totalCount, 3);
  assert.equal(kas.expectedAmount, 150000);
  assert.equal(kas.collectedAmount, 50000);
  assert.equal(kas.percentage, 33);

  const arisan = computeDuesProgress(sampleHouseholds, dues, '2026-12', 'arisan');
  assert.equal(arisan.paidCount, 1);
  assert.equal(arisan.totalCount, 2);
  assert.equal(arisan.percentage, 50);
});

test('arisan helpers find next schedule and eligible members', () => {
  const schedules: ArisanSchedule[] = [
    {
      id: 's1',
      ownerId: 'u1',
      roundNumber: 1,
      period: '2026-11',
      drawDate: '2026-11-15',
      time: '19:30',
      hostHouseholdId: 'hh1',
      hostName: 'Bpk. Hendra Wijaya',
      location: 'Blok A-01',
      potAmount: 200000,
      winnerHouseholdId: 'hh1',
      winnerName: 'Bpk. Hendra Wijaya',
      status: 'selesai',
      note: '',
    },
    {
      id: 's2',
      ownerId: 'u1',
      roundNumber: 2,
      period: '2027-01',
      drawDate: '2027-01-10',
      time: '19:30',
      hostHouseholdId: 'hh2',
      hostName: 'Ibu Ratna Sari',
      location: 'Blok A-02',
      potAmount: 200000,
      winnerHouseholdId: '',
      winnerName: '',
      status: 'terjadwal',
      note: '',
    },
  ];
  const next = getNextArisanSchedule(schedules);
  assert.equal(next?.id, 's2');

  const eligible = getEligibleArisanMembers(sampleHouseholds);
  assert.deepEqual(
    eligible.map((h) => h.id),
    ['hh2'],
  );

  const wa = buildArisanReminderText(
    schedules[1],
    {
      rtName: 'RT 05',
      rwName: 'RW 02',
      treasurerName: 'Ibu Sari',
      bankName: 'BCA',
      bankAccountMasked: '1234-5678',
    },
    ['Bpk. Hendra Wijaya'],
  );
  assert.match(wa, /Putaran #2/);
  assert.match(wa, /Ibu Ratna Sari/);
  assert.match(wa, /Rp 200\.000/);
  assert.ok(!wa.includes('dll..'), 'WhatsApp reminder should not contain double periods');

  const waMany = buildArisanReminderText(
    schedules[1],
    {
      rtName: 'RT 05',
      rwName: 'RW 02',
      treasurerName: 'Ibu Sari',
      bankName: '',
      bankAccountMasked: '',
    },
    ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  );
  assert.match(waMany, /dll\.$/m);
  assert.ok(!waMany.includes('dll..'));

  const summary = computeLedgerSummary(sampleTransactions);
  const report = buildFinancialReportText(
    { rtName: 'RT 05', rwName: 'RW 02', treasurerName: 'Ibu Sari' },
    'Desember 2026',
    summary,
    computeDuesProgress(sampleHouseholds, [], '2026-12', 'kas_rt'),
  );
  assert.match(report, /LAPORAN TRANSPARAN RT 05/);
  assert.match(report, /Rp 325\.000/);
});

test('buildLedgerCsv escapes commas and quotes properly', () => {
  const csv = buildLedgerCsv([
    {
      ...sampleTransactions[0],
      title: 'Beli Lampu, "LED" 20W',
    },
  ]);
  assert.match(csv, /"Beli Lampu, ""LED"" 20W"/);
});

test('validation helpers enforce blueprint constraints', () => {
  assert.ok(validateTransactionInput({ title: '', amount: 50000, date: '2026-12-29' }));
  assert.ok(validateTransactionInput({ title: 'Beli Sapu', amount: 0, date: '2026-12-29' }));
  assert.ok(validateTransactionInput({ title: 'Beli Sapu', amount: 50000, date: 'invalid' }));
  assert.equal(validateTransactionInput({ title: 'Beli Sapu', amount: 50000, date: '2026-12-29' }), null);

  assert.ok(validateHouseholdInput({ name: 'A', houseCode: 'A-01', monthlyKas: 50000, monthlyArisan: 100000 }));
  assert.ok(validateHouseholdInput({ name: 'Pak Budi', houseCode: 'A$01!', monthlyKas: 50000, monthlyArisan: 100000 }));
  assert.equal(
    validateHouseholdInput({ name: 'Pak Budi', houseCode: 'Blok A-01', monthlyKas: 50000, monthlyArisan: 100000 }),
    null,
  );

  assert.ok(
    validateScheduleInput({
      drawDate: '2027-01-10',
      time: '25:99',
      hostName: 'Ibu Ratna',
      location: 'Blok A-02',
      potAmount: 500000,
    }),
  );
  assert.equal(
    validateScheduleInput({
      drawDate: '2027-01-10',
      time: '19:30',
      hostName: 'Ibu Ratna',
      location: 'Blok A-02',
      potAmount: 500000,
    }),
    null,
  );

  assert.equal(parseCurrencyInput('Rp 1.250.000'), 1250000);
});

test('buildAnnualDuesMatrix computes monthly checkmarks and Jumlah totals matching KAS PJU sheet', async () => {
  const { buildAnnualDuesMatrix } = await import('./finance');
  const names = ['BAGUS', 'ARMAN', 'NARSI', 'PANUT', 'YAHDI'];
  const hhList: Household[] = names.map((name, i) => ({
    id: `hh-${i + 1}`,
    ownerId: 'u1',
    name,
    houseCode: `No. ${i + 1}`,
    isArisanMember: true,
    hasWonArisan: false,
    monthlyKas: 10000,
    monthlyArisan: 100000,
  }));
  const pjuDues: DueRecord[] = [];
  // Bulan 1: all 5 paid (Rp 50.000)
  for (const h of hhList) {
    pjuDues.push({
      id: `d-1-${h.id}`,
      ownerId: 'u1',
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: '2026-01',
      category: 'kas_pju',
      amount: 10000,
      status: 'lunas',
      method: 'tunai',
      paidAt: '2026-01-10',
      note: '',
    });
  }
  // Bulan 2: first 4 paid (Rp 40.000)
  for (const h of hhList.slice(0, 4)) {
    pjuDues.push({
      id: `d-2-${h.id}`,
      ownerId: 'u1',
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: '2026-02',
      category: 'kas_pju',
      amount: 10000,
      status: 'lunas',
      method: 'tunai',
      paidAt: '2026-02-10',
      note: '',
    });
  }

  const matrix = buildAnnualDuesMatrix(hhList, pjuDues, 2026, 'kas_pju', 10000);
  assert.equal(matrix.rows.length, 5);
  assert.equal(matrix.rows[0].cells[0].paid, true);
  assert.equal(matrix.rows[0].cells[1].paid, true);
  assert.equal(matrix.rows[4].cells[0].paid, true);
  assert.equal(matrix.rows[4].cells[1].paid, false);
  assert.equal(matrix.monthlyTotals[0].label, 'Januari');
  assert.equal(matrix.monthlyTotals[0].totalAmount, 50000);
  assert.equal(matrix.monthlyTotals[1].label, 'Februari');
  assert.equal(matrix.monthlyTotals[1].totalAmount, 40000);
  assert.equal(matrix.monthlyTotals[2].totalAmount, 0);
  assert.equal(matrix.grandTotal, 90000);
});

test('computeFundMonthlyReport and computeFundYearlyRecap separate KAS PJU and DANA SOSIAL by month', async () => {
  const {
    computeFundMonthlyReport,
    computeFundYearlyRecap,
    buildFundReportText,
    buildFundCsv,
  } = await import('./finance');

  const hhList: Household[] = ['BAGUS', 'ARMAN', 'NARSI', 'PANUT', 'YAHDI'].map((name, i) => ({
    id: `hh-${i + 1}`,
    ownerId: 'u1',
    name,
    houseCode: `No. ${i + 1}`,
    isArisanMember: true,
    hasWonArisan: false,
    monthlyKas: 10000,
    monthlyArisan: 100000,
  }));

  const dues: DueRecord[] = [
    // KAS PJU Feb: 4 paid
    ...hhList.slice(0, 4).map((h) => ({
      id: `d-pju-${h.id}`,
      ownerId: 'u1',
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: '2026-02',
      category: 'kas_pju' as const,
      amount: 10000,
      status: 'lunas' as const,
      method: 'tunai' as const,
      paidAt: '2026-02-05',
      note: '',
    })),
    // DANA SOSIAL Feb: 3 paid
    ...hhList.slice(0, 3).map((h) => ({
      id: `d-sos-${h.id}`,
      ownerId: 'u1',
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: '2026-02',
      category: 'sosial' as const,
      amount: 10000,
      status: 'lunas' as const,
      method: 'transfer' as const,
      paidAt: '2026-02-08',
      note: '',
    })),
  ];

  const txs: Transaction[] = [
    {
      id: 'tx-lamp',
      ownerId: 'u1',
      type: 'pengeluaran',
      category: 'operasional',
      title: 'Ganti Lampu PJU',
      amount: 25000,
      date: '2026-02-15',
      method: 'qris',
      note: 'Gang 1',
      reference: '',
    },
    {
      id: 'tx-besuk',
      ownerId: 'u1',
      type: 'pengeluaran',
      category: 'dana_sosial',
      title: 'Santunan warga sakit',
      amount: 20000,
      date: '2026-02-20',
      method: 'tunai',
      note: '',
      reference: '',
    },
  ];

  const pjuFeb = computeFundMonthlyReport(hhList, dues, txs, '2026-02', 'kas_pju', 10000);
  assert.equal(pjuFeb.paidCount, 4);
  assert.equal(pjuFeb.totalIncome, 40000);
  assert.equal(pjuFeb.totalExpense, 25000);
  assert.equal(pjuFeb.netBalance, 15000);
  assert.equal(pjuFeb.expenseTransactions.length, 1);

  const sosialFeb = computeFundMonthlyReport(hhList, dues, txs, '2026-02', 'sosial', 10000);
  assert.equal(sosialFeb.paidCount, 3);
  assert.equal(sosialFeb.totalIncome, 30000);
  assert.equal(sosialFeb.totalExpense, 20000);
  assert.equal(sosialFeb.netBalance, 10000);

  const recap = computeFundYearlyRecap(hhList, dues, txs, 2026, 'kas_pju', 10000);
  assert.equal(recap.length, 12);
  assert.equal(recap[1].income, 40000);
  assert.equal(recap[1].expense, 25000);
  assert.equal(recap[1].net, 15000);
  assert.equal(recap[2].income, 0);

  const wa = buildFundReportText(
    { rtName: 'RT 05', rwName: 'RW 02', treasurerName: 'Ibu Ratna' },
    pjuFeb,
  );
  assert.match(wa, /LAPORAN KAS PJU RT 05/);
  assert.match(wa, /Februari 2026/);
  assert.match(wa, /YAHDI: Belum/);
  assert.match(wa, /Ganti Lampu PJU: Rp 25\.000/);

  const csv = buildFundCsv(sosialFeb);
  assert.match(csv, /Iuran DANA SOSIAL/);
  assert.match(csv, /Santunan warga sakit/);
  assert.match(csv, /-20000/);
});

