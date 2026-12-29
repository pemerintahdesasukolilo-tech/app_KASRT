import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  MapPin,
  Plus,
  Share2,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { ArisanSchedule, Household, METHOD_LABELS, PaymentMethod } from '../types/kas';
import {
  formatCountdownLabel,
  formatDateId,
  formatPeriodLabel,
  formatRupiah,
  getDaysUntil,
  getEligibleArisanMembers,
  getNextArisanSchedule,
  getTodayIso,
} from '../utils/finance';
import { Sheet } from './Sheet';

interface ArisanViewProps {
  households: Household[];
  schedules: ArisanSchedule[];
  onOpenReminder: (schedule: ArisanSchedule) => void;
  onOpenAddSchedule: () => void;
  onCompleteDraw: (input: {
    schedule: ArisanSchedule;
    winner: Household;
    alsoRecordPayout: boolean;
    method: PaymentMethod;
  }) => Promise<void>;
}

export function ArisanView({
  households,
  schedules,
  onOpenReminder,
  onOpenAddSchedule,
  onCompleteDraw,
}: ArisanViewProps) {
  const nextSchedule = useMemo(() => getNextArisanSchedule(schedules), [schedules]);
  const eligibleMembers = useMemo(() => getEligibleArisanMembers(households), [households]);
  const allArisanMembers = useMemo(
    () => households.filter((h) => h.isArisanMember),
    [households],
  );
  const today = getTodayIso();

  // Draw sheet state
  const [drawOpen, setDrawOpen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightedName, setHighlightedName] = useState<string>('');
  const [winner, setWinner] = useState<Household | null>(null);
  const [alsoRecordPayout, setAlsoRecordPayout] = useState(true);
  const [payoutMethod, setPayoutMethod] = useState<PaymentMethod>('transfer');
  const [savingDraw, setSavingDraw] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    };
  }, []);

  const startOpenDraw = () => {
    if (!nextSchedule || eligibleMembers.length === 0) return;
    setWinner(null);
    setIsSpinning(false);
    setHighlightedName(eligibleMembers[0].name);
    setDrawOpen(true);
  };

  const runShuffle = () => {
    if (eligibleMembers.length === 0 || isSpinning) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const pickedIndex = Math.floor(Math.random() * eligibleMembers.length);
    const chosen = eligibleMembers[pickedIndex];

    if (prefersReduced || eligibleMembers.length === 1) {
      setHighlightedName(chosen.name);
      setWinner(chosen);
      return;
    }

    setIsSpinning(true);
    setWinner(null);
    let step = 0;
    const totalSteps = 14;
    if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    spinTimerRef.current = window.setInterval(() => {
      step += 1;
      const cur = eligibleMembers[step % eligibleMembers.length];
      setHighlightedName(cur.name);
      if (step >= totalSteps) {
        if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
        setHighlightedName(chosen.name);
        setWinner(chosen);
        setIsSpinning(false);
      }
    }, 85);
  };

  const confirmSaveWinner = async () => {
    if (!nextSchedule || !winner) return;
    setSavingDraw(true);
    try {
      await onCompleteDraw({
        schedule: nextSchedule,
        winner,
        alsoRecordPayout,
        method: payoutMethod,
      });
      setDrawOpen(false);
      setWinner(null);
    } finally {
      setSavingDraw(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#132018]">
            Arisan Warga
          </h1>
          <p className="text-sm text-[#5A655E] mt-0.5">
            Pengingat jadwal, daftar peserta aktif, dan undian terbuka transparan.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddSchedule}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#0B543A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Tambah Jadwal
        </button>
      </div>

      {/* Upcoming Arisan Highlight */}
      {nextSchedule ? (
        <section className="bg-white rounded-2xl border border-[#E4E8E4] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-[#0F6B4B]">
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  Putaran #{nextSchedule.roundNumber} · {formatPeriodLabel(nextSchedule.period)}
                </span>
                <span aria-hidden="true" className="text-[#B8C2BA]">·</span>
                <span className="font-semibold text-[#B45309]">
                  {formatCountdownLabel(getDaysUntil(nextSchedule.drawDate, today))}
                </span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#132018] text-balance">
                Tuan Rumah: {nextSchedule.hostName}
              </h2>

              <p className="text-sm text-[#5A655E]">
                {formatDateId(nextSchedule.drawDate)} pukul {nextSchedule.time} WIB
              </p>
              <p className="text-sm text-[#5A655E] inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0 text-[#7A867E]" />
                {nextSchedule.location}
              </p>
              {nextSchedule.note && (
                <p className="text-xs text-[#5A655E] pt-1">{nextSchedule.note}</p>
              )}
            </div>

            <div className="flex flex-col sm:items-end gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#ECEFEA] shrink-0">
              <div className="sm:text-right">
                <p className="text-xs text-[#5A655E]">Total Pool Putaran #{nextSchedule.roundNumber}</p>
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F6B4B] tabular-nums mt-0.5">
                  {formatRupiah(nextSchedule.potAmount)}
                </p>
                <p className="text-xs text-[#5A655E] mt-0.5 tabular-nums">
                  {eligibleMembers.length} kandidat belum menang dari {allArisanMembers.length} peserta
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onOpenReminder(nextSchedule)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#ECF5F0] text-[#0F6B4B] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#DCECE3] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  Pengingat WA
                </button>
                <button
                  type="button"
                  onClick={startOpenDraw}
                  disabled={eligibleMembers.length === 0}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#0B543A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4 shrink-0" />
                  Kocok Arisan
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-2xl border border-[#E4E8E4] p-6 text-center">
          <p className="font-display text-base font-bold text-[#132018]">
            Semua jadwal arisan sudah selesai
          </p>
          <p className="text-sm text-[#5A655E] mt-1 mb-4">
            Buat jadwal putaran berikutnya untuk mengaktifkan pengingat otomatis.
          </p>
          <button
            type="button"
            onClick={onOpenAddSchedule}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] transition-colors"
          >
            Buat Jadwal Baru
          </button>
        </section>
      )}

      {/* 2-Column Schedule Timeline + Participant Eligibility */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEFEA]">
            <h2 className="font-display text-base font-bold text-[#132018]">
              Jadwal & Riwayat Putaran
            </h2>
            <p className="text-xs text-[#5A655E] mt-0.5">
              Seluruh hasil undian tersimpan permanen sebagai bukti keterbukaan.
            </p>
          </div>
          {schedules.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#5A655E]">
              Belum ada jadwal arisan.
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFEA]">
              {schedules.map((s) => {
                const isDone = s.status === 'selesai';
                return (
                  <li key={s.id} className="px-5 py-4 flex items-start gap-3.5">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-display text-xs font-bold tabular-nums ${
                        isDone
                          ? 'bg-[#ECF5F0] text-[#0F6B4B]'
                          : 'bg-[#F2F5F2] text-[#132018]'
                      }`}
                    >
                      #{s.roundNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[#132018] truncate">
                          {s.hostName}
                        </p>
                        <span className="font-display text-sm font-bold text-[#132018] tabular-nums shrink-0">
                          {formatRupiah(s.potAmount)}
                        </span>
                      </div>
                      <p className="text-xs text-[#5A655E] mt-0.5">
                        {formatDateId(s.drawDate)} · {s.time} WIB · {s.location}
                      </p>
                      <p
                        className={`text-xs font-semibold mt-1.5 inline-flex items-center gap-1 ${
                          isDone ? 'text-[#0F6B4B]' : 'text-[#B45309]'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <Trophy className="w-3.5 h-3.5 shrink-0" />
                            Pemenang: {s.winnerName}
                          </>
                        ) : (
                          `Terjadwal · ${formatCountdownLabel(getDaysUntil(s.drawDate, today))}`
                        )}
                      </p>
                    </div>
                    <div className="w-11 shrink-0 flex justify-end">
                      {!isDone && (
                        <button
                          type="button"
                          onClick={() => onOpenReminder(s)}
                          aria-label={`Salin pengingat WhatsApp putaran ${s.roundNumber}`}
                          className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-[#0F6B4B] hover:bg-[#ECF5F0] transition-colors shrink-0"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEFEA]">
            <h2 className="font-display text-base font-bold text-[#132018]">
              Peserta Arisan ({allArisanMembers.length} KK)
            </h2>
            <p className="text-xs text-[#5A655E] mt-0.5">
              {eligibleMembers.length} menunggu giliran · {allArisanMembers.length - eligibleMembers.length} sudah dapat
            </p>
          </div>
          {allArisanMembers.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#5A655E]">
              Belum ada peserta arisan terdaftar.
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFEA]">
              {allArisanMembers.map((h) => (
                <li key={h.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#132018] truncate">{h.name}</p>
                    <p className="text-xs text-[#5A655E] mt-0.5">
                      {h.houseCode} · {formatRupiah(h.monthlyArisan)}/bln
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      h.hasWonArisan ? 'text-[#0F6B4B]' : 'text-[#5A655E]'
                    }`}
                  >
                    {h.hasWonArisan ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Sudah Dapat
                      </>
                    ) : (
                      'Menunggu'
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Transparent Draw Sheet */}
      <Sheet
        open={drawOpen}
        onClose={() => {
          if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
          setIsSpinning(false);
          setDrawOpen(false);
        }}
        title={`Kocok Arisan Putaran #${nextSchedule?.roundNumber ?? ''}`}
        subtitle={`${eligibleMembers.length} kandidat yang belum menang pada siklus ini`}
        footer={
          winner ? (
            <button
              type="button"
              onClick={confirmSaveWinner}
              disabled={savingDraw}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
            >
              {savingDraw ? 'Menyimpan...' : 'Simpan Pemenang & Catat Pencairan'}
            </button>
          ) : (
            <button
              type="button"
              onClick={runShuffle}
              disabled={isSpinning || eligibleMembers.length === 0}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0B543A] disabled:opacity-60 transition-colors"
            >
              <Shuffle className="w-4 h-4" />
              {isSpinning ? 'Mengocok Nama...' : 'Putar Undian Sekarang'}
            </button>
          )
        }
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#F6F8F6] border border-[#E4E8E4] p-6 text-center">
            <p className="text-xs font-medium text-[#5A655E]">
              {winner ? 'Pemenang Terpilih' : isSpinning ? 'Sedang mengundi secara acak...' : 'Siap Mengocok'}
            </p>
            <p className="font-display text-2xl font-bold text-[#132018] mt-2 min-h-[34px]">
              {highlightedName || '-'}
            </p>
            {winner && (
              <p className="text-sm text-[#0F6B4B] font-semibold mt-1">
                {winner.houseCode} · Hadiah {formatRupiah(nextSchedule?.potAmount ?? 0)}
              </p>
            )}
          </div>

          {winner && (
            <div className="space-y-3 pt-1">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoRecordPayout}
                  onChange={(e) => setAlsoRecordPayout(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#0F6B4B]"
                />
                <span className="text-sm text-[#132018]">
                  Otomatis catat pengeluaran pencairan sebesar{' '}
                  <strong className="tabular-nums">
                    {formatRupiah(nextSchedule?.potAmount ?? 0)}
                  </strong>{' '}
                  ke Buku Kas Transparan.
                </span>
              </label>

              {alsoRecordPayout && (
                <div>
                  <label htmlFor="metode-cair" className="block text-xs font-semibold text-[#5A655E] mb-1.5">
                    Metode Pencairan
                  </label>
                  <select
                    id="metode-cair"
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as PaymentMethod)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] bg-white text-sm text-[#132018]"
                  >
                    {(['transfer', 'tunai', 'qris'] as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={runShuffle}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE2DD] text-sm font-semibold text-[#132018] hover:bg-[#F4F6F4] transition-colors"
              >
                Kocok Ulang
              </button>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-[#5A655E] mb-2">
              Kandidat Sah ({eligibleMembers.length} KK)
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#4D5A52]">
              {eligibleMembers.map((m) => (
                <span key={m.id} className={winner?.id === m.id ? 'font-bold text-[#0F6B4B]' : ''}>
                  {m.name} ({m.houseCode})
                </span>
              ))}
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
