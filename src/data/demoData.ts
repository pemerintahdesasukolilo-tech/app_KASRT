import { ArisanSchedule, DueRecord, Household, RtSettings, Transaction } from '../types/kas';
import { getCurrentPeriod, shiftPeriod } from '../utils/finance';

export const DEMO_OWNER_ID = 'demo-rt05';

function makeDate(period: string, day: number): string {
  return `${period}-${String(day).padStart(2, '0')}`;
}

export function createDemoData(): {
  settings: RtSettings;
  households: Household[];
  dues: DueRecord[];
  transactions: Transaction[];
  schedules: ArisanSchedule[];
} {
  const curPeriod = getCurrentPeriod(); // e.g., 2026-12
  const curYear = parseInt(curPeriod.slice(0, 4), 10);
  const prevPeriod = shiftPeriod(curPeriod, -1);
  const prev2Period = shiftPeriod(curPeriod, -2);

  const settings: RtSettings = {
    ownerId: DEMO_OWNER_ID,
    rtName: 'RT 05',
    rwName: 'RW 02 Taman Sari',
    treasurerName: 'Ibu Ratna Dewi',
    monthlyKasAmount: 10000, // Iuran PJU @ 10.000
    monthlyArisanAmount: 100000,
    bankName: 'BCA',
    bankAccountMasked: '8420-•••-3918',
    seeded: true,
  };

  // Exact roster matching the user's reference KAS PJU table
  const households: Household[] = [
    { id: 'hh-1', ownerId: DEMO_OWNER_ID, name: 'BAGUS', houseCode: 'No. 1', isArisanMember: true, hasWonArisan: true, monthlyKas: 10000, monthlyArisan: 100000 },
    { id: 'hh-2', ownerId: DEMO_OWNER_ID, name: 'ARMAN', houseCode: 'No. 2', isArisanMember: true, hasWonArisan: true, monthlyKas: 10000, monthlyArisan: 100000 },
    { id: 'hh-3', ownerId: DEMO_OWNER_ID, name: 'NARSI', houseCode: 'No. 3', isArisanMember: true, hasWonArisan: false, monthlyKas: 10000, monthlyArisan: 100000 },
    { id: 'hh-4', ownerId: DEMO_OWNER_ID, name: 'PANUT', houseCode: 'No. 4', isArisanMember: true, hasWonArisan: false, monthlyKas: 10000, monthlyArisan: 100000 },
    { id: 'hh-5', ownerId: DEMO_OWNER_ID, name: 'YAHDI', houseCode: 'No. 5', isArisanMember: true, hasWonArisan: false, monthlyKas: 10000, monthlyArisan: 100000 },
  ];

  const dues: DueRecord[] = [];
  const pjuJan = `${curYear}-01`;
  const pjuFeb = `${curYear}-02`;

  // KAS PJU: Bulan 1 (Januari) semua 5 warga lunas (Rp 50.000), Bulan 2 (Februari) 4 warga lunas (Rp 40.000)
  households.forEach((h, idx) => {
    dues.push({
      id: `due-${pjuJan}-kas_pju-${h.id}`,
      ownerId: DEMO_OWNER_ID,
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: pjuJan,
      category: 'kas_pju',
      amount: 10000,
      status: 'lunas',
      method: 'tunai',
      paidAt: makeDate(pjuJan, 5 + idx),
      note: '',
    });

    if (idx < 4) {
      dues.push({
        id: `due-${pjuFeb}-kas_pju-${h.id}`,
        ownerId: DEMO_OWNER_ID,
        householdId: h.id,
        householdName: h.name,
        houseCode: h.houseCode,
        period: pjuFeb,
        category: 'kas_pju',
        amount: 10000,
        status: 'lunas',
        method: 'tunai',
        paidAt: makeDate(pjuFeb, 6 + idx),
        note: '',
      });
    }

    // DANA SOSIAL: Bulan 1 (Januari) 5 warga lunas (Rp 50.000), Bulan 2 (Februari) 3 warga lunas (Rp 30.000)
    dues.push({
      id: `due-${pjuJan}-sosial-${h.id}`,
      ownerId: DEMO_OWNER_ID,
      householdId: h.id,
      householdName: h.name,
      houseCode: h.houseCode,
      period: pjuJan,
      category: 'sosial',
      amount: 10000,
      status: 'lunas',
      method: idx % 2 === 0 ? 'tunai' : 'transfer',
      paidAt: makeDate(pjuJan, 7 + idx),
      note: '',
    });

    if (idx < 3) {
      dues.push({
        id: `due-${pjuFeb}-sosial-${h.id}`,
        ownerId: DEMO_OWNER_ID,
        householdId: h.id,
        householdName: h.name,
        houseCode: h.houseCode,
        period: pjuFeb,
        category: 'sosial',
        amount: 10000,
        status: 'lunas',
        method: 'tunai',
        paidAt: makeDate(pjuFeb, 8 + idx),
        note: '',
      });
    }
  });

  const transactions: Transaction[] = [
    // Two months ago
    { id: 'tx-101', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'iuran_pju', title: 'Iuran KAS PJU (Januari)', amount: 50000, date: makeDate(prev2Period, 10), method: 'tunai', note: '5 warga lunas', reference: 'PJU-01' },
    { id: 'tx-102', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'iuran_arisan', title: 'Setoran Arisan Putaran #1', amount: 500000, date: makeDate(prev2Period, 12), method: 'transfer', note: '5 peserta lunas', reference: 'ARS-01' },
    { id: 'tx-103', ownerId: DEMO_OWNER_ID, type: 'pengeluaran', category: 'pencairan_arisan', title: 'Pencairan Arisan Putaran #1', amount: 500000, date: makeDate(prev2Period, 18), method: 'transfer', note: 'Pemenang: BAGUS', reference: 'PAY-01' },
    { id: 'tx-104', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'dana_sosial', title: 'Iuran Dana Sosial (Januari)', amount: 50000, date: makeDate(prev2Period, 20), method: 'tunai', note: '5 warga lunas', reference: 'SOS-01' },

    // Previous month
    { id: 'tx-201', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'iuran_pju', title: 'Iuran KAS PJU (Februari)', amount: 40000, date: makeDate(prevPeriod, 9), method: 'tunai', note: '4 warga lunas', reference: 'PJU-02' },
    { id: 'tx-202', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'iuran_arisan', title: 'Setoran Arisan Putaran #2', amount: 500000, date: makeDate(prevPeriod, 11), method: 'transfer', note: '5 peserta lunas', reference: 'ARS-02' },
    { id: 'tx-203', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'dana_sosial', title: 'Iuran Dana Sosial (Februari)', amount: 30000, date: makeDate(prevPeriod, 14), method: 'tunai', note: '3 warga lunas', reference: 'SOS-02' },
    { id: 'tx-204', ownerId: DEMO_OWNER_ID, type: 'pengeluaran', category: 'pencairan_arisan', title: 'Pencairan Arisan Putaran #2', amount: 500000, date: makeDate(prevPeriod, 16), method: 'transfer', note: 'Pemenang: ARMAN', reference: 'PAY-02' },
    { id: 'tx-205', ownerId: DEMO_OWNER_ID, type: 'pengeluaran', category: 'operasional', title: 'Penggantian Lampu PJU Gang 2', amount: 35000, date: makeDate(prevPeriod, 24), method: 'qris', note: '1 unit LED 15W', reference: 'OPR-01' },

    // Current month
    { id: 'tx-301', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'iuran_arisan', title: 'Setoran Arisan Putaran #3 (3 KK)', amount: 300000, date: makeDate(curPeriod, 12), method: 'transfer', note: '2 peserta masih menunggu', reference: 'ARS-03' },
    { id: 'tx-302', ownerId: DEMO_OWNER_ID, type: 'pemasukan', category: 'donasi', title: 'Donasi Warga', amount: 100000, date: makeDate(curPeriod, 15), method: 'tunai', note: 'Sumbangan sukarela', reference: 'DNS-01' },
  ];
  transactions.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  // Putaran #3 scheduled shortly after today
  const upcomingDate = new Date();
  upcomingDate.setDate(upcomingDate.getDate() + 5);
  const upY = upcomingDate.getFullYear();
  const upM = String(upcomingDate.getMonth() + 1).padStart(2, '0');
  const upD = String(upcomingDate.getDate()).padStart(2, '0');
  const upDateStr = `${upY}-${upM}-${upD}`;
  const upPeriodStr = `${upY}-${upM}`;

  const schedules: ArisanSchedule[] = [
    {
      id: 'ars-1',
      ownerId: DEMO_OWNER_ID,
      roundNumber: 1,
      period: prev2Period,
      drawDate: makeDate(prev2Period, 18),
      time: '19:30',
      hostHouseholdId: 'hh-1',
      hostName: 'BAGUS',
      location: 'Rumah No. 1',
      potAmount: 500000,
      winnerHouseholdId: 'hh-1',
      winnerName: 'BAGUS',
      status: 'selesai',
      note: 'Pencairan via transfer',
    },
    {
      id: 'ars-2',
      ownerId: DEMO_OWNER_ID,
      roundNumber: 2,
      period: prevPeriod,
      drawDate: makeDate(prevPeriod, 16),
      time: '19:30',
      hostHouseholdId: 'hh-2',
      hostName: 'ARMAN',
      location: 'Rumah No. 2',
      potAmount: 500000,
      winnerHouseholdId: 'hh-2',
      winnerName: 'ARMAN',
      status: 'selesai',
      note: 'Pencairan via transfer',
    },
    {
      id: 'ars-3',
      ownerId: DEMO_OWNER_ID,
      roundNumber: 3,
      period: upPeriodStr,
      drawDate: upDateStr,
      time: '19:30',
      hostHouseholdId: 'hh-3',
      hostName: 'NARSI',
      location: 'Rumah No. 3',
      potAmount: 500000,
      winnerHouseholdId: '',
      winnerName: '',
      status: 'terjadwal',
      note: 'Mohon hadir 15 menit lebih awal untuk pengundian terbuka.',
    },
    {
      id: 'ars-4',
      ownerId: DEMO_OWNER_ID,
      roundNumber: 4,
      period: shiftPeriod(upPeriodStr, 1),
      drawDate: makeDate(shiftPeriod(upPeriodStr, 1), 15),
      time: '19:30',
      hostHouseholdId: 'hh-4',
      hostName: 'PANUT',
      location: 'Rumah No. 4',
      potAmount: 500000,
      winnerHouseholdId: '',
      winnerName: '',
      status: 'terjadwal',
      note: 'Tuan rumah dapat disesuaikan bila ada keperluan.',
    },
  ];

  return { settings, households, dues, transactions, schedules };
}
