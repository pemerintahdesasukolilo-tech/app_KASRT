import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  CATEGORY_LABELS,
  DUE_CATEGORY_LABELS,
  DueCategory,
  DueRecord,
  DueStatus,
  FIELD_LIMITS,
  Household,
  METHOD_LABELS,
  PaymentMethod,
  RtSettings,
  TransactionCategory,
  TransactionType,
} from '../types/kas';
import {
  computeArisanPot,
  formatPeriodLabel,
  formatRupiah,
  getTodayIso,
  parseCurrencyInput,
  validateHouseholdInput,
  validateScheduleInput,
  validateTransactionInput,
} from '../utils/finance';
import { Sheet } from './Sheet';

const INCOME_CATEGORIES: TransactionCategory[] = [
  'iuran_pju',
  'dana_sosial',
  'iuran_arisan',
  'iuran_kas',
  'donasi',
  'lainnya',
];

const EXPENSE_CATEGORIES: TransactionCategory[] = [
  'kebersihan',
  'keamanan',
  'acara_warga',
  'operasional',
  'pencairan_arisan',
  'lainnya',
];

/* ------------------ Transaction Modal ------------------ */
interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  onClose: () => void;
  onSubmit: (input: {
    type: TransactionType;
    category: TransactionCategory;
    title: string;
    amount: number;
    date: string;
    method: PaymentMethod;
    note: string;
  }) => Promise<void>;
}

export function TransactionModal({
  open,
  initialType,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [category, setCategory] = useState<TransactionCategory>(
    initialType === 'pemasukan' ? 'iuran_pju' : 'kebersihan',
  );
  const [title, setTitle] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [method, setMethod] = useState<PaymentMethod>('tunai');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(initialType);
    setCategory(initialType === 'pemasukan' ? 'iuran_pju' : 'kebersihan');
    setTitle('');
    setAmountRaw('');
    setDate(getTodayIso());
    setMethod('tunai');
    setNote('');
    setError(null);
  }, [open, initialType]);

  const categories = type === 'pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseCurrencyInput(amountRaw);
    const err = validateTransactionInput({ title, amount: numeric, date, note });
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        type,
        category,
        title: title.trim(),
        amount: numeric,
        date,
        method,
        note: note.trim(),
      });
      onClose();
    } catch {
      setError('Gagal menyimpan transaksi. Periksa koneksi Anda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={type === 'pemasukan' ? 'Catat Pemasukan' : 'Catat Pengeluaran'}
      subtitle="Transaksi langsung muncul pada Buku Kas Transparan."
      footer={
        <button
          type="submit"
          form="tx-form"
          disabled={saving}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
        >
          {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
        </button>
      }
    >
      <form id="tx-form" onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F5F2] rounded-xl">
          {(['pemasukan', 'pengeluaran'] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setCategory(t === 'pemasukan' ? 'iuran_pju' : 'kebersihan');
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-all ${
                type === t
                  ? 'bg-white text-[#132018] shadow-sm'
                  : 'text-[#5A655E]'
              }`}
            >
              {t === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="tx-title" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Keterangan Transaksi
          </label>
          <input
            id="tx-title"
            type="text"
            value={title}
            maxLength={FIELD_LIMITS.txTitleMax}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'pemasukan'
                ? 'Contoh: Donasi Kerja Bakti Blok B'
                : 'Contoh: Perbaikan Lampu Jalan Gang B'
            }
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-amount" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Nominal (Rp)
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              value={amountRaw}
              onChange={(e) => {
                const digits = parseCurrencyInput(e.target.value);
                setAmountRaw(digits > 0 ? formatRupiah(digits, false) : '');
              }}
              placeholder="Contoh: 150.000"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
            />
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Tanggal
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-category" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Kategori
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] bg-white text-sm text-[#132018]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tx-method" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Metode
            </label>
            <select
              id="tx-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] bg-white text-sm text-[#132018]"
            >
              {(['tunai', 'transfer', 'qris'] as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="tx-note" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Catatan Tambahan (Opsional)
          </label>
          <textarea
            id="tx-note"
            rows={2}
            maxLength={FIELD_LIMITS.txNoteMax}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nomor nota, penerima, atau keterangan tambahan..."
            className="w-full px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[#B42318] bg-[#FEF3F2] px-3 py-2 rounded-lg">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------ Payment Record Modal ------------------ */
interface PaymentModalProps {
  open: boolean;
  household: Household | null;
  category: DueCategory;
  period: string;
  existingDue: DueRecord | null;
  onClose: () => void;
  onSubmit: (input: {
    household: Household;
    period: string;
    category: DueCategory;
    amount: number;
    status: DueStatus;
    method: PaymentMethod;
    paidAt: string;
    note: string;
    alsoRecordTransaction: boolean;
  }) => Promise<void>;
}

export function PaymentModal({
  open,
  household,
  category,
  period,
  existingDue,
  onClose,
  onSubmit,
}: PaymentModalProps) {
  const [status, setStatus] = useState<DueStatus>('lunas');
  const [amountRaw, setAmountRaw] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('tunai');
  const [paidAt, setPaidAt] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [alsoLedger, setAlsoLedger] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !household) return;
    const defaultAmount =
      existingDue?.amount ??
      (category === 'arisan'
        ? household.monthlyArisan
        : category === 'sosial'
          ? 10000
          : household.monthlyKas);
    setStatus(existingDue?.status === 'lunas' ? 'lunas' : 'lunas');
    setAmountRaw(formatRupiah(defaultAmount, false));
    setMethod(existingDue?.method ?? 'tunai');
    setPaidAt(existingDue?.paidAt || getTodayIso());
    setNote(existingDue?.note ?? '');
    setAlsoLedger(existingDue?.status !== 'lunas');
    setError(null);
  }, [open, household, category, existingDue]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household) return;
    const numeric = parseCurrencyInput(amountRaw);
    if (numeric <= 0 || numeric > FIELD_LIMITS.maxDueAmount) {
      setError('Nominal iuran harus lebih besar dari Rp 0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        household,
        period,
        category,
        amount: numeric,
        status,
        method,
        paidAt,
        note: note.trim(),
        alsoRecordTransaction: alsoLedger,
      });
      onClose();
    } catch {
      setError('Gagal menyimpan pembayaran iuran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open && Boolean(household)}
      onClose={onClose}
      title={household?.name ?? 'Catat Iuran'}
      subtitle={
        household
          ? `${household.houseCode} · ${DUE_CATEGORY_LABELS[category]} · ${formatPeriodLabel(period)}`
          : undefined
      }
      footer={
        <button
          type="submit"
          form="payment-form"
          disabled={saving}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
        >
          {saving ? 'Menyimpan...' : status === 'lunas' ? 'Simpan Status Lunas' : 'Simpan Belum Bayar'}
        </button>
      }
    >
      <form id="payment-form" onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F5F2] rounded-xl">
          {([
            ['lunas', 'Lunas'],
            ['belum', 'Belum Bayar'],
          ] as [DueStatus, string][]).map(([s, label]) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-all ${
                status === s ? 'bg-white text-[#132018] shadow-sm' : 'text-[#5A655E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pay-amount" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Nominal (Rp)
            </label>
            <input
              id="pay-amount"
              type="text"
              inputMode="numeric"
              value={amountRaw}
              onChange={(e) => {
                const digits = parseCurrencyInput(e.target.value);
                setAmountRaw(digits > 0 ? formatRupiah(digits, false) : '');
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="pay-date" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Tanggal Bayar
            </label>
            <input
              id="pay-date"
              type="date"
              value={paidAt}
              disabled={status === 'belum'}
              onChange={(e) => setPaidAt(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] disabled:bg-[#F6F7F5]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pay-method" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Metode Pembayaran
          </label>
          <select
            id="pay-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] bg-white text-sm text-[#132018]"
          >
            {(['tunai', 'transfer', 'qris'] as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pay-note" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Catatan (Opsional)
          </label>
          <input
            id="pay-note"
            type="text"
            maxLength={FIELD_LIMITS.dueNoteMax}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Titip di pos ronda"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
          />
        </div>

        {status === 'lunas' && existingDue?.status !== 'lunas' && (
          <label className="flex items-start gap-3 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={alsoLedger}
              onChange={(e) => setAlsoLedger(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0F6B4B]"
            />
            <span className="text-xs text-[#4D5A52]">
              Otomatis catat sebagai pemasukan di Buku Kas Umum sehingga saldo RT ikut terbarui.
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-[#B42318] bg-[#FEF3F2] px-3 py-2 rounded-lg">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------ Add Household Modal ------------------ */
interface HouseholdModalProps {
  open: boolean;
  settings: RtSettings;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    houseCode: string;
    isArisanMember: boolean;
    monthlyKas: number;
    monthlyArisan: number;
    phone?: string;
  }) => Promise<void>;
}

export function HouseholdModal({ open, settings, onClose, onSubmit }: HouseholdModalProps) {
  const [name, setName] = useState('');
  const [houseCode, setHouseCode] = useState('');
  const [phone, setPhone] = useState('');
  const [isArisanMember, setIsArisanMember] = useState(true);
  const [kasRaw, setKasRaw] = useState('');
  const [arisanRaw, setArisanRaw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setHouseCode('');
    setPhone('');
    setIsArisanMember(true);
    setKasRaw(formatRupiah(settings.monthlyKasAmount, false));
    setArisanRaw(formatRupiah(settings.monthlyArisanAmount, false));
    setError(null);
  }, [open, settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyKas = parseCurrencyInput(kasRaw);
    const monthlyArisan = isArisanMember ? parseCurrencyInput(arisanRaw) : 0;
    const err = validateHouseholdInput({ name, houseCode, monthlyKas, monthlyArisan, phone });
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        houseCode: houseCode.trim(),
        isArisanMember,
        monthlyKas,
        monthlyArisan,
        phone: phone.trim(),
      });
      onClose();
    } catch {
      setError('Gagal menambahkan warga baru.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tambah Warga Baru"
      subtitle="Nomor WhatsApp disimpan terpisah dan hanya bisa dilihat pengurus."
      footer={
        <button
          type="submit"
          form="hh-form"
          disabled={saving}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
        >
          {saving ? 'Menyimpan...' : 'Simpan Data Warga'}
        </button>
      }
    >
      <form id="hh-form" onSubmit={handleSave} className="space-y-4">
        <div>
          <label htmlFor="hh-name" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Nama Kepala Keluarga / Perwakilan
          </label>
          <input
            id="hh-name"
            type="text"
            maxLength={FIELD_LIMITS.nameMax}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Bpk. Wahyu Hidayat"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="hh-code" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Blok / No. Rumah
            </label>
            <input
              id="hh-code"
              type="text"
              maxLength={FIELD_LIMITS.houseCodeMax}
              value={houseCode}
              onChange={(e) => setHouseCode(e.target.value)}
              placeholder="Contoh: Blok C-05"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
            />
          </div>
          <div>
            <label htmlFor="hh-phone" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              No. WhatsApp (Privat)
            </label>
            <input
              id="hh-phone"
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
            />
          </div>
        </div>
        <div>
          <label htmlFor="hh-kas" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Iuran Kas RT per Bulan (Rp)
          </label>
          <input
            id="hh-kas"
            type="text"
            inputMode="numeric"
            value={kasRaw}
            onChange={(e) => {
              const digits = parseCurrencyInput(e.target.value);
              setKasRaw(digits > 0 ? formatRupiah(digits, false) : '');
            }}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] tabular-nums"
          />
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isArisanMember}
            onChange={(e) => setIsArisanMember(e.target.checked)}
            className="w-4 h-4 accent-[#0F6B4B]"
          />
          <span className="text-sm text-[#132018]">Ikut serta sebagai peserta arisan RT</span>
        </label>
        {isArisanMember && (
          <div>
            <label htmlFor="hh-arisan" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Iuran Arisan per Bulan (Rp)
            </label>
            <input
              id="hh-arisan"
              type="text"
              inputMode="numeric"
              value={arisanRaw}
              onChange={(e) => {
                const digits = parseCurrencyInput(e.target.value);
                setArisanRaw(digits > 0 ? formatRupiah(digits, false) : '');
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] tabular-nums"
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs font-semibold text-[#B42318] bg-[#FEF3F2] px-3 py-2 rounded-lg">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------ Add Arisan Schedule Modal ------------------ */
interface ScheduleModalProps {
  open: boolean;
  nextRoundNumber: number;
  households: Household[];
  onClose: () => void;
  onSubmit: (input: {
    roundNumber: number;
    period: string;
    drawDate: string;
    time: string;
    hostHouseholdId: string;
    hostName: string;
    location: string;
    potAmount: number;
    note: string;
  }) => Promise<void>;
}

export function ScheduleModal({
  open,
  nextRoundNumber,
  households,
  onClose,
  onSubmit,
}: ScheduleModalProps) {
  const [drawDate, setDrawDate] = useState(getTodayIso());
  const [time, setTime] = useState('19:30');
  const [hostHouseholdId, setHostHouseholdId] = useState('');
  const [hostName, setHostName] = useState('');
  const [location, setLocation] = useState('');
  const [potRaw, setPotRaw] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultPot = computeArisanPot(households);
    const defaultHost = households.find((h) => h.isArisanMember) ?? households[0];
    setDrawDate(getTodayIso());
    setTime('19:30');
    setHostHouseholdId(defaultHost?.id ?? '');
    setHostName(defaultHost?.name ?? '');
    setLocation(defaultHost?.houseCode ?? '');
    setPotRaw(defaultPot > 0 ? formatRupiah(defaultPot, false) : '');
    setNote('');
    setError(null);
  }, [open, households]);

  const handleSelectHost = (id: string) => {
    setHostHouseholdId(id);
    const hh = households.find((h) => h.id === id);
    if (hh) {
      setHostName(hh.name);
      setLocation(hh.houseCode);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const potAmount = parseCurrencyInput(potRaw);
    const err = validateScheduleInput({
      drawDate,
      time,
      hostName,
      location,
      potAmount,
      note,
    });
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        roundNumber: nextRoundNumber,
        period: drawDate.slice(0, 7),
        drawDate,
        time,
        hostHouseholdId,
        hostName: hostName.trim(),
        location: location.trim(),
        potAmount,
        note: note.trim(),
      });
      onClose();
    } catch {
      setError('Gagal menyimpan jadwal arisan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Tambah Jadwal Putaran #${nextRoundNumber}`}
      subtitle="Warga dapat menerima pengingat jadwal melalui WhatsApp."
      footer={
        <button
          type="submit"
          form="sch-form"
          disabled={saving}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
        >
          {saving ? 'Menyimpan...' : 'Simpan Jadwal Arisan'}
        </button>
      }
    >
      <form id="sch-form" onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sch-date" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Tanggal Undian
            </label>
            <input
              id="sch-date"
              type="date"
              value={drawDate}
              onChange={(e) => setDrawDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
            />
          </div>
          <div>
            <label htmlFor="sch-time" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Waktu (WIB)
            </label>
            <input
              id="sch-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
            />
          </div>
        </div>

        {households.length > 0 && (
          <div>
            <label htmlFor="sch-host-select" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Pilih Tuan Rumah dari Daftar Warga
            </label>
            <select
              id="sch-host-select"
              value={hostHouseholdId}
              onChange={(e) => handleSelectHost(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] bg-white text-sm text-[#132018]"
            >
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.houseCode})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="sch-host-name" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Nama Tuan Rumah
            </label>
            <input
              id="sch-host-name"
              type="text"
              maxLength={FIELD_LIMITS.nameMax}
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="Contoh: Ibu Siti Aminah"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
            />
          </div>
          <div>
            <label htmlFor="sch-pot" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
              Total Pool Arisan (Rp)
            </label>
            <input
              id="sch-pot"
              type="text"
              inputMode="numeric"
              value={potRaw}
              onChange={(e) => {
                const digits = parseCurrencyInput(e.target.value);
                setPotRaw(digits > 0 ? formatRupiah(digits, false) : '');
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sch-location" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Lokasi Pertemuan
          </label>
          <input
            id="sch-location"
            type="text"
            maxLength={FIELD_LIMITS.locationMax}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Contoh: Blok A-04 / Balai Warga"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
          />
        </div>

        <div>
          <label htmlFor="sch-note" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
            Catatan Pengingat (Opsional)
          </label>
          <input
            id="sch-note"
            type="text"
            maxLength={FIELD_LIMITS.notesMax}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Membawa buku kas untuk pengecekan bersama"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE2DD] text-sm text-[#132018]"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[#B42318] bg-[#FEF3F2] px-3 py-2 rounded-lg">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------ WhatsApp Preview / Copy Modal ------------------ */
interface WhatsappModalProps {
  open: boolean;
  title: string;
  initialText: string;
  onClose: () => void;
}

export function WhatsappModal({ open, title, initialText, onClose }: WhatsappModalProps) {
  const [text, setText] = useState(initialText);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText(initialText);
    setCopied(false);
  }, [open, initialText]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.getElementById('wa-preview-text') as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.select();
        document.execCommand('copy');
        setCopied(true);
      }
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Sesuaikan isi pesan bila perlu lalu tempel ke grup WhatsApp RT."
      footer={
        <button
          type="button"
          onClick={handleCopy}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0B543A] transition-colors"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Pesan Tersalin' : 'Salin Pesan WhatsApp'}
        </button>
      }
    >
      <label htmlFor="wa-preview-text" className="sr-only">
        Isi pesan WhatsApp
      </label>
      <textarea
        id="wa-preview-text"
        rows={12}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-full p-3.5 rounded-xl border border-[#DCE2DD] bg-[#F8FAF8] text-sm text-[#132018] leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25"
      />
    </Sheet>
  );
}

/* ------------------ Settings Modal ------------------ */
interface SettingsModalProps {
  open: boolean;
  settings: RtSettings;
  isCloudMode: boolean;
  userEmail?: string | null;
  onClose: () => void;
  onSave: (input: Partial<Pick<RtSettings, 'rtName' | 'rwName' | 'treasurerName' | 'monthlyKasAmount' | 'monthlyArisanAmount' | 'bankName' | 'bankAccountMasked'>>) => Promise<void>;
  onLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onResetDemo: () => void;
}

export function SettingsModal({
  open,
  settings,
  isCloudMode,
  userEmail,
  onClose,
  onSave,
  onLogin,
  onLogout,
  onResetDemo,
}: SettingsModalProps) {
  const [rtName, setRtName] = useState(settings.rtName);
  const [rwName, setRwName] = useState(settings.rwName);
  const [treasurerName, setTreasurerName] = useState(settings.treasurerName);
  const [kasRaw, setKasRaw] = useState('');
  const [arisanRaw, setArisanRaw] = useState('');
  const [bankName, setBankName] = useState(settings.bankName);
  const [bankAccountMasked, setBankAccountMasked] = useState(settings.bankAccountMasked);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRtName(settings.rtName);
    setRwName(settings.rwName);
    setTreasurerName(settings.treasurerName);
    setKasRaw(formatRupiah(settings.monthlyKasAmount, false));
    setArisanRaw(formatRupiah(settings.monthlyArisanAmount, false));
    setBankName(settings.bankName);
    setBankAccountMasked(settings.bankAccountMasked);
  }, [open, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        rtName: rtName.trim() || settings.rtName,
        rwName: rwName.trim() || settings.rwName,
        treasurerName: treasurerName.trim() || settings.treasurerName,
        monthlyKasAmount: parseCurrencyInput(kasRaw),
        monthlyArisanAmount: parseCurrencyInput(arisanRaw),
        bankName: bankName.trim(),
        bankAccountMasked: bankAccountMasked.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pengaturan RT & Akun"
      subtitle={isCloudMode ? `Tersinkronisasi: ${userEmail ?? 'Akun Google'}` : 'Mode Pratinjau Lokal'}
      footer={
        <button
          type="submit"
          form="settings-form"
          disabled={saving}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
        >
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      }
    >
      <div className="space-y-5">
        <div className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E4E8E4] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#132018]">
              {isCloudMode ? 'Sinkronisasi Cloud Aktif' : 'Simpan ke Cloud (Google)'}
            </p>
            <p className="text-xs text-[#5A655E] mt-0.5 truncate">
              {isCloudMode
                ? userEmail ?? 'Data tersimpan aman di Firebase'
                : 'Masuk agar data RT tidak hilang saat ganti handphone.'}
            </p>
          </div>
          {isCloudMode ? (
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DCE2DD] bg-white text-xs font-semibold text-[#132018] whitespace-nowrap"
            >
              Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogin}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0F6B4B] text-xs font-semibold text-white whitespace-nowrap"
            >
              Masuk Google
            </button>
          )}
        </div>

        <form id="settings-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-rt" className="block text-xs font-semibold text-[#5A655E] mb-1">
                Nama RT
              </label>
              <input
                id="st-rt"
                type="text"
                maxLength={FIELD_LIMITS.rtNameMax}
                value={rtName}
                onChange={(e) => setRtName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm"
              />
            </div>
            <div>
              <label htmlFor="st-rw" className="block text-xs font-semibold text-[#5A655E] mb-1">
                RW / Perumahan
              </label>
              <input
                id="st-rw"
                type="text"
                maxLength={FIELD_LIMITS.rwNameMax}
                value={rwName}
                onChange={(e) => setRwName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-bendahara" className="block text-xs font-semibold text-[#5A655E] mb-1">
              Nama Bendahara
            </label>
            <input
              id="st-bendahara"
              type="text"
              maxLength={FIELD_LIMITS.nameMax}
              value={treasurerName}
              onChange={(e) => setTreasurerName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-kas" className="block text-xs font-semibold text-[#5A655E] mb-1">
                Iuran KAS PJU @ (Rp)
              </label>
              <input
                id="st-kas"
                type="text"
                inputMode="numeric"
                value={kasRaw}
                onChange={(e) => {
                  const d = parseCurrencyInput(e.target.value);
                  setKasRaw(d > 0 ? formatRupiah(d, false) : '');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="st-ars" className="block text-xs font-semibold text-[#5A655E] mb-1">
                Default Arisan (Rp)
              </label>
              <input
                id="st-ars"
                type="text"
                inputMode="numeric"
                value={arisanRaw}
                onChange={(e) => {
                  const d = parseCurrencyInput(e.target.value);
                  setArisanRaw(d > 0 ? formatRupiah(d, false) : '');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-bank" className="block text-xs font-semibold text-[#5A655E] mb-1">
                Nama Bank (Opsional)
              </label>
              <input
                id="st-bank"
                type="text"
                maxLength={FIELD_LIMITS.bankMax}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BCA / Mandiri / BRI"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm"
              />
            </div>
            <div>
              <label htmlFor="st-rek" className="block text-xs font-semibold text-[#5A655E] mb-1">
                Rekening Tersamar
              </label>
              <input
                id="st-rek"
                type="text"
                maxLength={FIELD_LIMITS.bankMax}
                value={bankAccountMasked}
                onChange={(e) => setBankAccountMasked(e.target.value)}
                placeholder="8420-•••-3918"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-sm tabular-nums"
              />
            </div>
          </div>
        </form>

        {!isCloudMode && (
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
            }}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE2DD] text-xs font-semibold text-[#5A655E] hover:bg-[#F6F7F5]"
          >
            Kembalikan Data Contoh Awal
          </button>
        )}
      </div>
    </Sheet>
  );
}
