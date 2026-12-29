import { formatCompactRupiah, formatRupiah, type CategorySlice, type MonthlyPoint } from '../utils/finance';

interface CashflowChartProps {
  data: MonthlyPoint[];
}

export function CashflowChart({ data }: CashflowChartProps) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense]),
  );

  const chartHeight = 148;
  const chartWidth = 360;
  const topPad = 14;
  const bottomPad = 28;
  const plotHeight = chartHeight - topPad - bottomPad;
  const groupWidth = chartWidth / Math.max(1, data.length);
  const barWidth = Math.min(20, groupWidth * 0.24);
  const barGap = 6;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-4 mb-3">
        <h3 className="font-display text-sm font-semibold text-[#132018]">
          Arus Kas Bulanan
        </h3>
        <div className="flex items-center gap-4 text-xs text-[#5A655E]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0F6B4B]" aria-hidden="true" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C97B63]" aria-hidden="true" />
            Keluar
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Grafik perbandingan pemasukan dan pengeluaran bulanan"
      >
        {[0, 0.5, 1].map((step) => {
          const y = topPad + plotHeight * (1 - step);
          return (
            <g key={step}>
              <line
                x1={0}
                x2={chartWidth}
                y1={y}
                y2={y}
                stroke="#EAEEEA"
                strokeWidth={1}
                strokeDasharray={step === 0 ? undefined : '3 3'}
              />
              {step > 0 && (
                <text
                  x={2}
                  y={y - 4}
                  fontSize="9"
                  fill="#7A867E"
                  className="tabular-nums"
                >
                  {formatCompactRupiah(maxVal * step)}
                </text>
              )}
            </g>
          );
        })}

        {data.map((point, idx) => {
          const centerX = groupWidth * idx + groupWidth / 2;
          const incH = Math.max(point.income > 0 ? 4 : 0, (point.income / maxVal) * plotHeight);
          const expH = Math.max(point.expense > 0 ? 4 : 0, (point.expense / maxVal) * plotHeight);
          const incX = centerX - barWidth - barGap / 2;
          const expX = centerX + barGap / 2;
          const baseY = topPad + plotHeight;

          return (
            <g key={point.period}>
              <rect
                x={incX}
                y={baseY - incH}
                width={barWidth}
                height={incH}
                rx={4}
                fill="#0F6B4B"
              >
                <title>{`${point.label} Masuk: ${formatRupiah(point.income)}`}</title>
              </rect>
              <rect
                x={expX}
                y={baseY - expH}
                width={barWidth}
                height={expH}
                rx={4}
                fill="#C97B63"
              >
                <title>{`${point.label} Keluar: ${formatRupiah(point.expense)}`}</title>
              </rect>
              <text
                x={centerX}
                y={chartHeight - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight="500"
                fill="#4D5A52"
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface CategoryBreakdownListProps {
  title: string;
  slices: CategorySlice[];
  accentColor: string;
  emptyText: string;
}

export function CategoryBreakdownList({
  title,
  slices,
  accentColor,
  emptyText,
}: CategoryBreakdownListProps) {
  return (
    <div>
      <h3 className="font-display text-sm font-semibold text-[#132018] mb-3">{title}</h3>
      {slices.length === 0 ? (
        <p className="text-sm text-[#5A655E] py-4">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {slices.slice(0, 5).map((slice) => (
            <div key={slice.category}>
              <div className="flex items-baseline justify-between gap-2 text-sm mb-1.5">
                <span className="text-[#132018] font-medium truncate">{slice.label}</span>
                <span className="text-xs text-[#5A655E] tabular-nums whitespace-nowrap shrink-0">
                  {formatRupiah(slice.amount)} · {slice.percentage}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#EEF1EE] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(3, slice.percentage)}%`,
                    backgroundColor: accentColor,
                    transition: 'width 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
