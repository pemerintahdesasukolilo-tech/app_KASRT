export type DueCategory = 'kas_pju' | 'sosial' | 'kas_rt' | 'arisan';
export type DueStatus = 'lunas' | 'belum';
export type PaymentMethod = 'tunai' | 'transfer' | 'qris';

export type TransactionType = 'pemasukan' | 'pengeluaran';
export type TransactionCategory =
  | 'iuran_pju'
  | 'dana_sosial'
  | 'iuran_kas'
  | 'iuran_arisan'
  | 'donasi'
  | 'kebersihan'
  | 'keamanan'
  | 'acara_warga'
  | 'pencairan_arisan'
  | 'operasional'
  | 'lainnya';

export type ArisanStatus = 'terjadwal' | 'selesai';

export interface Household {
  id: string;
  ownerId: string;
  name: string;
  houseCode: string;
  isArisanMember: boolean;
  hasWonArisan: boolean;
  monthlyKas: number;
  monthlyArisan: number;
  phone?: string; // Stored only in private/contact subcollection on Firestore
  notes?: string;
}

export interface DueRecord {
  id: string;
  ownerId: string;
  householdId: string;
  householdName: string;
  houseCode: string;
  period: string; // YYYY-MM
  category: DueCategory;
  amount: number;
  status: DueStatus;
  method: PaymentMethod;
  paidAt: string; // '' or YYYY-MM-DD
  note: string;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  note: string;
  reference: string;
}

export interface ArisanSchedule {
  id: string;
  ownerId: string;
  roundNumber: number;
  period: string; // YYYY-MM
  drawDate: string; // YYYY-MM-DD
  time: string; // HH:MM
  hostHouseholdId: string;
  hostName: string;
  location: string;
  potAmount: number;
  winnerHouseholdId: string;
  winnerName: string;
  status: ArisanStatus;
  note: string;
}

export interface RtSettings {
  ownerId: string;
  rtName: string;
  rwName: string;
  treasurerName: string;
  monthlyKasAmount: number;
  monthlyArisanAmount: number;
  bankName: string;
  bankAccountMasked: string;
  seeded: boolean;
}

export type AppTab = 'beranda' | 'iuran' | 'arisan' | 'laporan';

// Verbatim constraints synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  nameMin: 2,
  nameMax: 80,
  houseCodeMin: 2,
  houseCodeMax: 24,
  phoneMax: 24,
  notesMax: 200,
  dueNoteMax: 180,
  txTitleMin: 2,
  txTitleMax: 100,
  txNoteMax: 240,
  txRefMax: 64,
  locationMin: 2,
  locationMax: 120,
  rtNameMin: 2,
  rtNameMax: 60,
  rwNameMin: 1,
  rwNameMax: 40,
  bankMax: 40,
  maxDueAmount: 100_000_000,
  maxTxAmount: 500_000_000,
} as const;

export const FIELD_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  houseCode: /^[a-zA-Z0-9\s\-/.]+$/,
  period: /^[0-9]{4}-(0[1-9]|1[0-2])$/,
  date: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  time: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
} as const;

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  iuran_pju: 'Iuran KAS PJU',
  dana_sosial: 'Dana Sosial',
  iuran_kas: 'Iuran Kas RT',
  iuran_arisan: 'Iuran Arisan',
  donasi: 'Donasi Warga',
  kebersihan: 'Kebersihan',
  keamanan: 'Keamanan',
  acara_warga: 'Acara Warga',
  pencairan_arisan: 'Pencairan Arisan',
  operasional: 'Operasional',
  lainnya: 'Lainnya',
};

export const DUE_CATEGORY_LABELS: Record<DueCategory, string> = {
  kas_pju: 'KAS PJU',
  sosial: 'DANA SOSIAL',
  kas_rt: 'Kas RT',
  arisan: 'Arisan',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};
