import { useMemo, useState } from 'react';
import { formatCompactRupiah, formatRupiah } from '../../lib/format';
import type { Transaction } from '../../types/api';

const MONTHS_SHORT = [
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

interface MonthBucket {
  key: string;
  label: string;
  income: number;
  expense: number;
  isCurrent: boolean;
}

export function CashflowChart({ transactions }: { transactions: Transaction[] }) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const buckets = useMemo<MonthBucket[]>(() => {
    const now = new Date();
    const list: MonthBucket[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.push({
        key,
        label: MONTHS_SHORT[d.getMonth()],
        income: 0,
        expense: 0,
        isCurrent: i === 0,
      });
    }

    const map = new Map(list.map((b) => [b.key, b]));
    for (const tx of transactions) {
      const d = new Date(tx.occurredAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = map.get(key);
      if (!bucket) continue;
      if (tx.type === 'INCOME') bucket.income += tx.amount;
      else if (tx.type === 'EXPENSE') bucket.expense += tx.amount;
    }

    return list;
  }, [transactions]);

  const maxVal = useMemo(() => {
    let max = 0;
    for (const b of buckets) {
      if (b.income > max) max = b.income;
      if (b.expense > max) max = b.expense;
    }
    return max > 0 ? max : 1_000_000;
  }, [buckets]);

  const hasData = buckets.some((b) => b.income > 0 || b.expense > 0);

  return (
    <div>
      {!hasData ? (
        <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 text-center">
          <p className="max-w-xs text-xs text-on-surface-variant">
            Belum ada data arus kas 6 bulan terakhir. Catat pemasukan atau pengeluaran untuk melihat grafik.
          </p>
        </div>
      ) : (
        <div className="grid h-44 grid-cols-6 items-end gap-2 sm:gap-4 border-b border-outline-variant pb-2 pt-4">
          {buckets.map((b, idx) => {
            const incHeight = Math.max(b.income > 0 ? 8 : 0, Math.round((b.income / maxVal) * 100));
            const expHeight = Math.max(b.expense > 0 ? 8 : 0, Math.round((b.expense / maxVal) * 100));
            const isHovered = hoveredKey === b.key;
            const tooltipAlign =
              idx === 0
                ? 'left-0'
                : idx === buckets.length - 1
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2';

            return (
              <div
                key={b.key}
                className="relative flex h-full flex-col items-center justify-end gap-1.5"
                onMouseEnter={() => setHoveredKey(b.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => setHoveredKey((prev) => (prev === b.key ? null : b.key))}
              >
                {isHovered && (
                  <div
                    className={`animate-surface-enter shadow-popover pointer-events-none absolute -top-2 z-20 w-36 sm:w-44 -translate-y-full rounded-lg border border-outline-variant bg-surface-container-lowest p-2.5 text-[11px] ${tooltipAlign}`}
                  >
                    <p className="mb-1 font-semibold text-on-surface">{b.label}</p>
                    <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                      <span>Masuk</span>
                      <span className="tabular-nums font-semibold text-income">
                        {formatRupiah(b.income)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                      <span>Keluar</span>
                      <span className="tabular-nums font-semibold text-expense">
                        {formatRupiah(b.expense)}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex h-32 w-full items-end justify-center gap-1 sm:gap-1.5 rounded-lg px-0.5 sm:px-1 transition-state hover:bg-surface-container-low/60 cursor-pointer">
                  <div
                    className="w-2.5 sm:w-4 rounded-t-sm bg-secondary transition-all duration-300"
                    style={{ height: `${incHeight}%` }}
                    title={`${b.label} Masuk: ${formatCompactRupiah(b.income)}`}
                  />
                  <div
                    className="w-2.5 sm:w-4 rounded-t-sm bg-expense transition-all duration-300"
                    style={{ height: `${expHeight}%` }}
                    title={`${b.label} Keluar: ${formatCompactRupiah(b.expense)}`}
                  />
                </div>
                <span
                  className={`font-mono-code text-xs ${
                    b.isCurrent ? 'font-semibold text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-secondary" aria-hidden="true" />
            <span className="text-xs text-on-surface-variant">Pemasukan</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-expense" aria-hidden="true" />
            <span className="text-xs text-on-surface-variant">Pengeluaran</span>
          </div>
        </div>
        <span className="font-mono-code tabular-nums text-xs text-outline">
          Skala maks: {formatCompactRupiah(maxVal)}
        </span>
      </div>
    </div>
  );
}
