import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { DueCategory, DueRecord, Household } from '../types/kas';
import { buildAnnualDuesMatrix, formatRupiah } from '../utils/finance';

type IuranTabCategory = Extract<DueCategory, 'kas_pju' | 'sosial'>;

interface IuranViewProps {
  year: number;
  onChangeYear: (year: number) => void;
  households: Household[];
  dues: DueRecord[];
  pjuRate: number;
  sosialRate: number;
  onToggleMonthCell: (
    household: Household,
    category: IuranTabCategory,
    period: string,
    currentlyPaid: boolean,
    amount: number,
  ) => Promise<void>;
  onOpenPayment: (household: Household, category: IuranTabCategory, period: string, existingDue: DueRecord | null) => void;
  onOpenAddHousehold: () => void;
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function IuranView({
  year,
  onChangeYear,
  households,
  dues,
  pjuRate,
  sosialRate,
  onToggleMonthCell,
  onOpenPayment,
  onOpenAddHousehold,
}: IuranViewProps) {
  const [category, setCategory] = useState<IuranTabCategory>('kas_pju');

  const isPju = category === 'kas_pju';
  const sheetTitle = isPju ? 'KAS PJU' : 'DANA SOSIAL';
  const rateLabel = isPju ? 'Iuran PJU @' : 'Iuran Sosial @';
  const unitRate = isPju ? pjuRate : sosialRate;

  const matrix = useMemo(
    () => buildAnnualDuesMatrix(households, dues, year, category, unitRate),
    [households, dues, year, category, unitRate],
  );

  return (
    <div className="space-y-2 sm:space-y-5">
      {/* Desktop Page Title & Actions (hidden on compact mobile so whole sheet fits 1 screen) */}
      <div className="hidden sm:flex sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#132018]">
            Iuran Warga
          </h1>
          <p className="text-sm text-[#5A655E] mt-0.5">
            Daftar centang bulanan KAS PJU dan DANA SOSIAL selama 1 tahun penuh.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddHousehold}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#0B543A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Tambah Warga
        </button>
      </div>

      {/* Category Switcher (KAS PJU | DANA SOSIAL) + Mobile Add Button + Desktop Year Selector */}
      <div className="flex items-center justify-between gap-2">
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-[#E9EDE9] rounded-xl flex-1 sm:flex-none sm:min-w-[280px]"
          role="tablist"
          aria-label="Pilih buku iuran"
        >
          {([
            ['kas_pju', 'KAS PJU'],
            ['sosial', 'DANA SOSIAL'],
          ] as [IuranTabCategory, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={category === key}
              onClick={() => setCategory(key)}
              className={`min-h-[32px] sm:min-h-[40px] px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                category === key
                  ? 'bg-white text-[#132018] shadow-sm'
                  : 'text-[#5A655E] hover:text-[#132018]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Mobile compact add resident button */}
        <button
          type="button"
          onClick={onOpenAddHousehold}
          aria-label="Tambah warga"
          className="sm:hidden min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#0F6B4B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#0B543A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          Warga
        </button>

        {/* Desktop Year Selector */}
        <div className="hidden sm:inline-flex items-center justify-center gap-1 bg-white border border-[#E4E8E4] rounded-xl px-1 py-0.5">
          <button
            type="button"
            onClick={() => onChangeYear(year - 1)}
            aria-label="Tahun sebelumnya"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-sm font-bold text-[#132018] tabular-nums min-w-[64px] text-center">
            {year}
          </span>
          <button
            type="button"
            onClick={() => onChangeYear(year + 1)}
            aria-label="Tahun berikutnya"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Sheet Layout matching reference screenshot — fits 1 phone screen */}
      <section
        aria-label={`Tabel ${sheetTitle} tahun ${year}`}
        className="bg-white rounded-xl sm:rounded-2xl border border-[#E4E8E4] p-2 sm:p-6 space-y-2 sm:space-y-5"
      >
        {/* Centered Sheet Title + Right-aligned Unit Rate (with inline year stepper on mobile) */}
        <div className="space-y-0.5 sm:space-y-1">
          <h2 className="font-display text-sm sm:text-xl font-bold text-[#132018] text-center tracking-wide leading-tight">
            {sheetTitle}
          </h2>
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-sm text-[#132018]">
            <span className="hidden sm:inline text-[#5A655E]">Tahun {year}</span>
            <div className="sm:hidden inline-flex items-center gap-0.5 -ml-1">
              <button
                type="button"
                onClick={() => onChangeYear(year - 1)}
                aria-label="Tahun sebelumnya"
                className="h-6 w-6 rounded flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-display text-[11px] font-bold text-[#132018] tabular-nums">
                {year}
              </span>
              <button
                type="button"
                onClick={() => onChangeYear(year + 1)}
                aria-label="Tahun berikutnya"
                className="h-6 w-6 rounded flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-semibold tabular-nums whitespace-nowrap">
              {rateLabel}{' '}
              <span className="ml-1.5 sm:ml-2 font-bold">
                {formatRupiah(unitRate, false)}
              </span>
            </p>
          </div>
        </div>

        {/* 12-Month Matrix Table — fits all 12 columns on 1 mobile screen */}
        <div className="sm:overflow-x-auto">
          <table className="w-full table-fixed sm:table-auto sm:min-w-[640px] border-collapse border border-[#243229]/70 text-[10px] sm:text-sm">
            <thead>
              <tr className="bg-[#F6F8F6] text-[#132018]">
                <th
                  rowSpan={2}
                  scope="col"
                  className="border border-[#243229]/70 px-0.5 sm:px-2 py-1 sm:py-2 font-display text-[10px] sm:text-sm font-bold text-center w-[22px] sm:w-[42px]"
                >
                  No
                </th>
                <th
                  rowSpan={2}
                  scope="col"
                  className="border border-[#243229]/70 px-1 sm:px-3 py-1 sm:py-2 font-display text-[10px] sm:text-sm font-bold text-left w-[62px] sm:w-auto sm:min-w-[128px]"
                >
                  Nama
                </th>
                <th
                  colSpan={12}
                  scope="colgroup"
                  className="border border-[#243229]/70 px-1 sm:px-2 py-0.5 sm:py-1.5 font-display text-[10px] sm:text-sm font-bold text-center leading-tight"
                >
                  Bulan
                </th>
              </tr>
              <tr className="bg-[#F6F8F6] text-[#132018]">
                {MONTHS.map((m) => (
                  <th
                    key={m}
                    scope="col"
                    className="border border-[#243229]/70 px-0 sm:px-1 py-0.5 sm:py-1.5 text-[9.5px] sm:text-xs font-semibold text-center tabular-nums leading-tight sm:min-w-[38px]"
                  >
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={14}
                    className="border border-[#243229]/70 px-3 py-6 text-center text-xs sm:text-sm text-[#5A655E]"
                  >
                    Belum ada daftar warga. Tekan Tambah Warga untuk mulai.
                  </td>
                </tr>
              ) : (
                matrix.rows.map((row) => (
                  <tr key={row.household.id} className="bg-white hover:bg-[#FAFBFA]">
                    <td className="border border-[#243229]/70 px-0.5 sm:px-2 py-0.5 sm:py-1 text-center text-[10px] sm:text-sm tabular-nums text-[#132018]">
                      {row.number}
                    </td>
                    <td className="border border-[#243229]/70 p-0">
                      <button
                        type="button"
                        onClick={() => {
                          const firstUnpaid = row.cells.find((c) => !c.paid) ?? row.cells[0];
                          onOpenPayment(
                            row.household,
                            category,
                            firstUnpaid.period,
                            firstUnpaid.record,
                          );
                        }}
                        className="w-full h-[29px] sm:min-h-[42px] px-1 sm:px-3 py-0.5 sm:py-1.5 text-left text-[10px] sm:text-sm font-semibold text-[#132018] hover:text-[#0F6B4B] hover:bg-[#F2F6F3] transition-colors truncate"
                        title={`Ketuk untuk atur catatan/metode pembayaran ${row.household.name}`}
                      >
                        {row.household.name}
                      </button>
                    </td>
                    {row.cells.map((cell) => {
                      const monthName = matrix.monthlyTotals[cell.month - 1]?.label ?? `Bulan ${cell.month}`;
                      return (
                        <td
                          key={cell.period}
                          className={`border border-[#243229]/70 p-0 text-center ${
                            cell.paid ? 'bg-[#ECF5F0]/75' : 'bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onToggleMonthCell(
                                row.household,
                                category,
                                cell.period,
                                cell.paid,
                                cell.record?.amount ?? unitRate,
                              )
                            }
                            aria-pressed={cell.paid}
                            aria-label={`${cell.paid ? 'Hapus tanda lunas' : 'Tandai lunas'} ${sheetTitle} ${row.household.name} bulan ${monthName} ${year}`}
                            className={`w-full h-[29px] sm:min-h-[42px] sm:min-w-[38px] flex items-center justify-center text-[11px] sm:text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0F6B4B] ${
                              cell.paid
                                ? 'text-[#0F6B4B] hover:bg-[#DCECE3]'
                                : 'text-transparent hover:bg-[#F4F6F4] hover:text-[#B8C2BA]'
                            }`}
                          >
                            {cell.paid ? '√' : '·'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Monthly Total Table ("Jumlah") matching reference screenshot */}
        <div className="w-full sm:max-w-[360px] space-y-1 sm:space-y-2 pt-0.5 sm:pt-1">
          <h3 className="font-display text-xs sm:text-base font-bold text-[#132018] text-center leading-tight">
            Jumlah
          </h3>

          <table className="w-full border-collapse border border-[#243229]/70 text-[11px] sm:text-sm">
            <tbody>
              {matrix.monthlyTotals.map((mt) => (
                <tr key={mt.period} className="bg-white">
                  <td className="border border-[#243229]/70 px-1.5 sm:px-2 py-[3px] sm:py-1.5 text-center tabular-nums w-[28px] sm:w-[42px] text-[#132018] leading-tight">
                    {mt.month}
                  </td>
                  <td className="border border-[#243229]/70 px-2 sm:px-3 py-[3px] sm:py-1.5 text-[#132018] w-[110px] sm:w-[140px] leading-tight">
                    {mt.label}
                  </td>
                  <td className="border border-[#243229]/70 px-2 sm:px-3 py-[3px] sm:py-1.5 tabular-nums text-[#132018] leading-tight">
                    {mt.totalAmount > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <span>Rp</span>
                        <span className="font-medium">
                          {formatRupiah(mt.totalAmount, false)}
                        </span>
                      </div>
                    ) : (
                      <span className="block h-[14px] sm:h-5" aria-label="Belum ada pembayaran" />
                    )}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#F6F8F6] font-bold">
                <td
                  colSpan={2}
                  className="border border-[#243229]/70 px-2 sm:px-3 py-1 sm:py-2 text-[#132018] leading-tight"
                >
                  Total {year}
                </td>
                <td className="border border-[#243229]/70 px-2 sm:px-3 py-1 sm:py-2 tabular-nums text-[#0F6B4B] leading-tight">
                  <div className="flex items-center justify-between gap-2">
                    <span>Rp</span>
                    <span>{formatRupiah(matrix.grandTotal, false)}</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[10px] sm:text-xs text-[#5A655E] leading-tight">
          <span className="sm:hidden">Ketuk kotak bulan untuk √ · Ketuk nama untuk detail.</span>
          <span className="hidden sm:inline">
            Ketuk kotak bulan untuk memberi atau menghapus tanda √ lunas. Ketuk nama warga untuk mengatur metode atau catatan pembayaran.
          </span>
        </p>
      </section>
    </div>
  );
}
