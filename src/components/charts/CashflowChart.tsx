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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-xs font-medium text-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
            Pemasukan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-secondary-container" />
            Pengeluaran
          </span>
        </div>
        <span className="tabular-nums text-xs text-outline">
          Skala maks: {formatCompactRupiah(maxVal)}
        </span>
      </div>

      {!hasData ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container-low/50 text-center">
          <p className="max-w-xs text-xs text-on-surface-variant">
            Belum ada data arus kas 6 bulan terakhir. Catat pemasukan atau pengeluaran untuk melihat grafik.
          </p>
        </div>
      ) : (
        <div className="grid h-52 grid-cols-6 items-end gap-3 pt-6">
          {buckets.map((b) => {
            const incHeight = Math.max(b.income > 0 ? 8 : 0, Math.round((b.income / maxVal) * 100));
            const expHeight = Math.max(b.expense > 0 ? 8 : 0, Math.round((b.expense / maxVal) * 100));
            const isHovered = hoveredKey === b.key;

            return (
              <div
                key={b.key}
                className="relative flex h-full flex-col items-center justify-end gap-2"
                onMouseEnter={() => setHoveredKey(b.key)}
                onMouseLeave={() => setHoveredKey(null)}
              >
                {isHovered && (
                  <div className="animate-surface-enter shadow-popover pointer-events-none absolute -top-2 z-20 w-40 -translate-y-full rounded-xl border border-outline-variant bg-surface-container-lowest p-2.5 text-[11px]">
                    <p className="mb-1 font-semibold text-on-surface">{b.label}</p>
                    <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                      <span>Masuk</span>
                      <span className="tabular-nums font-semibold text-success">
                        {formatRupiah(b.income)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                      <span>Keluar</span>
                      <span className="tabular-nums font-semibold text-on-surface">
                        {formatRupiah(b.expense)}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex h-36 w-full items-end justify-center gap-1.5 rounded-xl px-1 transition-state hover:bg-surface-container-low/60">
                  <div
                    className="w-3.5 rounded-t-md bg-primary transition-all duration-300 sm:w-4"
                    style={{ height: `${incHeight}%` }}
                  />
                  <div
                    className="w-3.5 rounded-t-md bg-secondary-container transition-all duration-300 sm:w-4"
                    style={{ height: `${expHeight}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-on-surface-variant">
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
