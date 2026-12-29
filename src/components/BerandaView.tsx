import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Plus,
  Share2,
} from 'lucide-react';
import {
  AppTab,
  ArisanSchedule,
  CATEGORY_LABELS,
  METHOD_LABELS,
  RtSettings,
  Transaction,
} from '../types/kas';
import {
  formatCountdownLabel,
  formatDateId,
  formatRupiah,
  getDaysUntil,
  getTodayIso,
  type LedgerSummary,
} from '../utils/finance';
import { ProgressRing } from './ProgressRing';

interface BerandaViewProps {
  settings: RtSettings;
  summary: LedgerSummary;
  year: number;
  pjuTotalYear: number;
  sosialTotalYear: number;
  pjuPaidLatest: { paid: number; total: number; label: string };
  sosialPaidLatest: { paid: number; total: number; label: string };
  nextSchedule: ArisanSchedule | null;
  recentTransactions: Transaction[];
  onNavigate: (tab: AppTab) => void;
  onOpenExpense: () => void;
  onOpenIncome: () => void;
  onOpenReminder: (schedule: ArisanSchedule) => void;
}

export function BerandaView({
  settings,
  summary,
  year,
  pjuTotalYear,
  sosialTotalYear,
  pjuPaidLatest,
  sosialPaidLatest,
  nextSchedule,
  recentTransactions,
  onNavigate,
  onOpenExpense,
  onOpenIncome,
  onOpenReminder,
}: BerandaViewProps) {
  const today = getTodayIso();
  const daysLeft = nextSchedule ? getDaysUntil(nextSchedule.drawDate, today) : 0;

  return (
    <div className="space-y-5">
      {/* Desktop 2-column hero split / Mobile vertical flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Dominant Focal Anchor: Saldo Kas RT */}
        <section
          aria-label="Total saldo Kas RT"
          className="lg:col-span-7 bg-[#0F6B4B] text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <p className="text-sm font-medium text-white/80">
              {settings.rtName} · {settings.rwName}
            </p>
            <p className="text-xs text-white/70 mt-4">Total Saldo Kas Transparan</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums mt-1 text-balance">
              {formatRupiah(summary.netBalance)}
            </h1>

            <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/15">
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">KAS PJU ({year})</p>
                <p className="font-display text-sm sm:text-base font-semibold tabular-nums mt-0.5 truncate">
                  {formatRupiah(pjuTotalYear)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">Dana Sosial</p>
                <p className="font-display text-sm sm:text-base font-semibold tabular-nums mt-0.5 truncate">
                  {formatRupiah(sosialTotalYear)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-white/70 truncate">Pool Arisan</p>
                <p className="font-display text-sm sm:text-base font-semibold tabular-nums mt-0.5 truncate">
                  {formatRupiah(summary.arisanPoolBalance)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-6">
            <button
              type="button"
              onClick={onOpenIncome}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-[#0F6B4B] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#ECF5F0] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Catat Pemasukan
            </button>
            <button
              type="button"
              onClick={onOpenExpense}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 text-white border border-white/25 text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-white/25 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              Catat Keluar
            </button>
          </div>
        </section>

        {/* Right column: Arisan reminder spotlight */}
        <section
          aria-label="Pengingat jadwal arisan terdekat"
          className="lg:col-span-5 bg-white rounded-2xl border border-[#E4E8E4] p-5 flex flex-col justify-between"
        >
          {nextSchedule ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#0F6B4B]">
                    <CalendarClock className="w-4 h-4 shrink-0" />
                    <span>Pengingat Arisan Putaran #{nextSchedule.roundNumber}</span>
                  </div>
                  <span className="text-xs font-semibold text-[#B45309] whitespace-nowrap">
                    {formatCountdownLabel(daysLeft)}
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold text-[#132018] mt-3 leading-snug">
                  Rumah {nextSchedule.hostName}
                </h2>
                <p className="text-sm text-[#5A655E] mt-1">
                  {formatDateId(nextSchedule.drawDate)} · {nextSchedule.time} WIB
                </p>
                <p className="text-sm text-[#5A655E] mt-0.5 truncate">
                  {nextSchedule.location}
                </p>

                <div className="mt-4 pt-3.5 border-t border-[#ECEFEA] flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#5A655E]">Estimasi Pool</span>
                  <span className="font-display text-base font-bold text-[#132018] tabular-nums">
                    {formatRupiah(nextSchedule.potAmount)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={() => onOpenReminder(nextSchedule)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#ECF5F0] text-[#0F6B4B] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#DCECE3] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  Kirim WA
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('arisan')}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE2DD] text-[#132018] text-sm font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#F4F6F4] transition-colors whitespace-nowrap"
                >
                  Buka Arisan
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-start justify-center h-full py-4">
              <p className="text-xs font-medium text-[#5A655E]">Jadwal Arisan</p>
              <h2 className="font-display text-lg font-bold text-[#132018] mt-1">
                Belum ada putaran terjadwal
              </h2>
              <p className="text-sm text-[#5A655E] mt-1 mb-4">
                Tambahkan jadwal undian berikutnya agar warga menerima pengingat tepat waktu.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('arisan')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] transition-colors whitespace-nowrap"
              >
                Atur Jadwal Arisan
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 2-Column Dues Collection Summary */}
      <section aria-label="Ringkasan iuran warga" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('iuran')}
          className="text-left bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 flex items-center gap-4 hover:border-[#0F6B4B]/40 transition-colors"
        >
          <ProgressRing
            percentage={
              pjuPaidLatest.total === 0
                ? 0
                : Math.round((pjuPaidLatest.paid / pjuPaidLatest.total) * 100)
            }
            label={`KAS PJU ${pjuPaidLatest.label} terkumpul`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#5A655E]">
              KAS PJU · {pjuPaidLatest.label} {year}
            </p>
            <p className="font-display text-lg font-bold text-[#132018] tabular-nums mt-0.5 truncate">
              {pjuPaidLatest.paid}/{pjuPaidLatest.total} Warga √
            </p>
            <p className="text-xs text-[#5A655E] tabular-nums mt-0.5 truncate">
              Total {year}: {formatRupiah(pjuTotalYear)}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7A867E] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('iuran')}
          className="text-left bg-white rounded-2xl border border-[#E4E8E4] p-4 sm:p-5 flex items-center gap-4 hover:border-[#0F6B4B]/40 transition-colors"
        >
          <ProgressRing
            percentage={
              sosialPaidLatest.total === 0
                ? 0
                : Math.round((sosialPaidLatest.paid / sosialPaidLatest.total) * 100)
            }
            label={`DANA SOSIAL ${sosialPaidLatest.label} terkumpul`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#5A655E]">
              DANA SOSIAL · {sosialPaidLatest.label} {year}
            </p>
            <p className="font-display text-lg font-bold text-[#132018] tabular-nums mt-0.5 truncate">
              {sosialPaidLatest.paid}/{sosialPaidLatest.total} Warga √
            </p>
            <p className="text-xs text-[#5A655E] tabular-nums mt-0.5 truncate">
              Total {year}: {formatRupiah(sosialTotalYear)}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7A867E] shrink-0" />
        </button>
      </section>

      {/* Recent Transparent Ledger */}
      <section className="bg-white rounded-2xl border border-[#E4E8E4] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#ECEFEA]">
          <div>
            <h2 className="font-display text-base font-bold text-[#132018]">
              Transaksi Terbaru
            </h2>
            <p className="text-xs text-[#5A655E] mt-0.5">
              Dicatat terbuka oleh {settings.treasurerName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="min-h-[44px] px-3 text-sm font-semibold text-[#0F6B4B] hover:underline whitespace-nowrap shrink-0"
          >
            Lihat Laporan
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#5A655E]">Belum ada transaksi tercatat.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEFEA]">
            {recentTransactions.slice(0, 6).map((tx) => {
              const isIncome = tx.type === 'pemasukan';
              return (
                <li
                  key={tx.id}
                  className="px-5 py-3.5 flex items-center gap-3.5 hover:bg-[#F9FAF9] transition-colors"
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
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-display text-sm font-bold tabular-nums whitespace-nowrap ${
                        isIncome ? 'text-[#0F6B4B]' : 'text-[#B42318]'
                      }`}
                    >
                      {isIncome ? '+' : '-'}{formatRupiah(tx.amount)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
