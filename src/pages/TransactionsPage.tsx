import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import {
  DEFAULT_CATEGORIES,
  TRANSACTION_TYPE_LABELS,
  formatDateId,
  formatRupiah,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useAppShell } from '../components/layout/AppShell';
import type { Account, Pagination, Transaction, TransactionType } from '../types/api';

const TYPE_FILTERS: Array<{ value: '' | TransactionType; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'INCOME', label: 'Pemasukan' },
  { value: 'EXPENSE', label: 'Pengeluaran' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'SAVING', label: 'Tabungan' },
];

const INLINE_TYPES: TransactionType[] = ['EXPENSE', 'INCOME', 'TRANSFER', 'SAVING'];

function getTxColor(type: TransactionType): string {
  switch (type) {
    case 'INCOME':
      return 'text-income';
    case 'EXPENSE':
      return 'text-expense';
    case 'TRANSFER':
      return 'text-transfer';
    case 'SAVING':
      return 'text-savings';
  }
}

function getTxPrefix(type: TransactionType): string {
  if (type === 'INCOME') return '+';
  if (type === 'EXPENSE') return '-';
  return '';
}

export function TransactionsPage() {
  const { showToast } = useToast();
  const { search, setSearch, registerQuickAction } = useAppShell();
  const [searchParams, setSearchParams] = useSearchParams();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 15,
    totalItems: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<'' | TransactionType>('');
  const [accountFilter, setAccountFilter] = useState(() => searchParams.get('accountId') ?? '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  // Inline Quick-Entry state
  const [inlineType, setInlineType] = useState<TransactionType>('EXPENSE');
  const [inlineAmount, setInlineAmount] = useState('75000');
  const [inlineNote, setInlineNote] = useState('');
  const [inlineAccountId, setInlineAccountId] = useState('');
  const [inlineDestAccountId, setInlineDestAccountId] = useState('');
  const [inlineSubmitting, setInlineSubmitting] = useState(false);

  const inlineAmountRef = useRef<HTMLInputElement>(null);

  const focusInlineEntry = useCallback(() => {
    inlineAmountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      inlineAmountRef.current?.focus();
      inlineAmountRef.current?.select();
    }, 100);
  }, []);

  useEffect(() => {
    registerQuickAction(focusInlineEntry);
    return () => registerQuickAction(null);
  }, [registerQuickAction, focusInlineEntry]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const startIso = startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined;
      const endIso = endDate ? new Date(`${endDate}T23:59:59.999`).toISOString() : undefined;

      const [accRes, txRes] = await Promise.all([
        api.accounts.list(),
        api.transactions.list({
          page,
          limit: 15,
          ...(typeFilter ? { type: typeFilter } : {}),
          ...(accountFilter ? { accountId: accountFilter } : {}),
          ...(startIso ? { startDate: startIso } : {}),
          ...(endIso ? { endDate: endIso } : {}),
        }),
      ]);
      setAccounts(accRes.data);
      setTransactions(txRes.data);
      setPagination(txRes.pagination);

      const active = accRes.data.filter((a) => a.isActive);
      setInlineAccountId((prev) => prev || active[0]?.id || '');
      setInlineDestAccountId((prev) => prev || active[1]?.id || '');
    } catch {
      showToast('Gagal memuat daftar transaksi', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, accountFilter, startDate, endDate, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive),
    [accounts],
  );

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const visibleTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (tx) =>
        tx.category.toLowerCase().includes(q) ||
        (tx.description ?? '').toLowerCase().includes(q) ||
        (accountMap.get(tx.accountId)?.name ?? '').toLowerCase().includes(q),
    );
  }, [transactions, search, accountMap]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transferSaving = 0;
    for (const tx of visibleTransactions) {
      if (tx.type === 'INCOME') income += tx.amount;
      else if (tx.type === 'EXPENSE') expense += tx.amount;
      else transferSaving += tx.amount;
    }
    return { income, expense, transferSaving };
  }, [visibleTransactions]);

  const handleResetFilters = () => {
    setTypeFilter('');
    setAccountFilter('');
    setStartDate('');
    setEndDate('');
    setSearch('');
    setPage(1);
    setSearchParams({});
  };

  const handleInlineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(inlineAmount.replace(/\D/g, ''));
    if (!inlineAccountId) {
      showToast('Pilih rekening terlebih dahulu.', 'error');
      return;
    }
    if (!amount || amount <= 0) {
      showToast('Nominal transaksi harus lebih dari Rp 0.', 'error');
      return;
    }
    if (inlineType === 'TRANSFER') {
      if (!inlineDestAccountId) {
        showToast('Pilih rekening tujuan transfer.', 'error');
        return;
      }
      if (inlineDestAccountId === inlineAccountId) {
        showToast('Rekening tujuan harus berbeda dengan rekening asal.', 'error');
        return;
      }
    }

    setInlineSubmitting(true);
    try {
      await api.transactions.create({
        accountId: inlineAccountId,
        ...(inlineType === 'TRANSFER' ? { destinationAccountId: inlineDestAccountId } : {}),
        type: inlineType,
        amount,
        category: DEFAULT_CATEGORIES[inlineType][0] ?? 'Lainnya',
        ...(inlineNote.trim() ? { description: inlineNote.trim() } : {}),
        occurredAt: new Date().toISOString(),
      });
      showToast('Transaksi berhasil disimpan', 'success');
      setInlineNote('');
      fetchAll();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal menyimpan transaksi', 'error');
      }
    } finally {
      setInlineSubmitting(false);
    }
  };

  const handleDelete = async (tx: Transaction) => {
    if (
      !window.confirm(
        `Hapus transaksi "${tx.description || tx.category}" sebesar ${formatRupiah(tx.amount)}? Saldo rekening terkait akan disesuaikan kembali.`,
      )
    ) {
      return;
    }

    try {
      await api.transactions.remove(tx.id);
      showToast('Transaksi dihapus dan saldo disesuaikan', 'success');
      fetchAll();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal menghapus transaksi', 'error');
      }
    }
  };

  return (
    <div className="animate-surface-enter grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Left Sticky Filter & Summary Rail */}
      <aside className="lg:col-span-4 lg:sticky lg:top-32 flex flex-col gap-5 sm:gap-6">
        <section className="rounded-2xl bg-primary-container text-on-primary-container p-5 sm:p-6 border border-primary">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-primary-container/90 block mb-1">
            Ringkasan Buku Kas
          </span>
          <p className="font-display text-[28px] sm:text-[34px] lg:text-[38px] leading-tight font-bold tabular-nums text-on-primary-container mb-4">
            {visibleTransactions.length} Mutasi
          </p>

          <div className="border-t border-outline/60 pt-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">Total Pemasukan</span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                +{formatRupiah(totals.income)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">Total Pengeluaran</span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                -{formatRupiah(totals.expense)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">Transfer & Tabungan</span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                {formatRupiah(totals.transferSaving)}
              </span>
            </div>
          </div>
        </section>

        {/* Filter Panel */}
        <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-on-surface">Filter Mutasi</h2>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-on-surface-variant">
              Jenis Transaksi
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TYPE_FILTERS.map((f) => {
                const active = typeFilter === f.value;
                return (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => {
                      setTypeFilter(f.value);
                      setPage(1);
                    }}
                    className={`transition-state px-3 py-1 rounded-full text-xs font-semibold ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface-container-low text-on-surface hover:border-primary'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-on-surface-variant">Rekening</span>
            <select
              value={accountFilter}
              onChange={(e) => {
                const next = e.target.value;
                setAccountFilter(next);
                setPage(1);
                if (next) {
                  setSearchParams({ accountId: next });
                } else {
                  setSearchParams({});
                }
              }}
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="">Semua Rekening</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-on-surface-variant">Dari Tanggal</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-xs text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-on-surface-variant">Sampai</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-xs text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
          </div>
        </section>
      </aside>

      {/* Right Scrolling Ledger Column */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        <div className="border-b border-outline-variant pb-4">
          <h1 className="font-display text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-on-surface">
            Riwayat Transaksi
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Pantau setiap pemasukan, pengeluaran, transfer, dan setoran tabungan.
          </p>
        </div>

        {/* Inline Quick-Entry Strip */}
        <form
          onSubmit={handleInlineSubmit}
          className="rounded-xl bg-surface-container-low border border-outline-variant p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
        >
          <label className="lg:col-span-3 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">Jenis</span>
            <select
              value={inlineType}
              onChange={(e) => setInlineType(e.target.value as TransactionType)}
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {INLINE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TRANSACTION_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label className="lg:col-span-2 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">Nominal (Rp)</span>
            <input
              ref={inlineAmountRef}
              id="inline-amount"
              type="number"
              min={1}
              step={1}
              value={inlineAmount}
              onChange={(e) => setInlineAmount(e.target.value)}
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm tabular-nums text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>

          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">Catatan</span>
            <input
              type="text"
              value={inlineNote}
              onChange={(e) => setInlineNote(e.target.value)}
              placeholder="Contoh: Makan siang"
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>

          <label className="lg:col-span-2 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">
              {inlineType === 'TRANSFER' ? 'Dari' : 'Rekening'}
            </span>
            <select
              value={inlineAccountId}
              onChange={(e) => setInlineAccountId(e.target.value)}
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {activeAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-2 lg:col-span-2">
            <button
              type="submit"
              disabled={inlineSubmitting || activeAccounts.length === 0}
              className="transition-state w-full inline-flex items-center justify-center px-3 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {inlineSubmitting ? '...' : 'Simpan'}
            </button>
          </div>

          {inlineType === 'TRANSFER' && (
            <label className="sm:col-span-2 lg:col-span-12 flex flex-col gap-1 pt-1">
              <span className="text-xs font-semibold text-on-surface-variant">
                Rekening Tujuan Transfer
              </span>
              <select
                value={inlineDestAccountId}
                onChange={(e) => setInlineDestAccountId(e.target.value)}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="">Pilih rekening tujuan</option>
                {activeAccounts
                  .filter((acc) => acc.id !== inlineAccountId)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </form>

        {/* Filterable Ledger Table */}
        <div className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded-lg bg-surface-container" />
              ))}
            </div>
          ) : visibleTransactions.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-on-surface-variant">
                Tidak ada transaksi yang sesuai dengan filter saat ini.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="divide-y divide-outline-variant md:hidden">
                {visibleTransactions.map((tx) => {
                  const accName = accountMap.get(tx.accountId)?.name ?? 'Rekening';
                  const destName = tx.destinationAccountId
                    ? accountMap.get(tx.destinationAccountId)?.name
                    : null;
                  const colorClass = getTxColor(tx.type);

                  return (
                    <div key={tx.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded bg-surface-container-low text-[11px] font-semibold ${colorClass}`}
                          >
                            {TRANSACTION_TYPE_LABELS[tx.type]}
                          </span>
                          <span className="font-mono-code text-[11px] text-on-surface-variant">
                            {formatDateId(tx.occurredAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-on-surface truncate">
                          {tx.description || tx.category}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {tx.category} · {destName ? `${accName} → ${destName}` : accName}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-sm font-semibold tabular-nums ${colorClass}`}>
                          {getTxPrefix(tx.type)}
                          {formatRupiah(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(tx)}
                          title="Hapus transaksi"
                          aria-label={`Hapus ${tx.description || tx.category}`}
                          className="transition-state rounded p-1.5 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        Tanggal
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        Catatan & Kategori
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        Jenis
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        Rekening
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant text-right"
                      >
                        Nominal
                      </th>
                      <th scope="col" className="px-3 py-2.5 w-10">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {visibleTransactions.map((tx) => {
                      const accName = accountMap.get(tx.accountId)?.name ?? 'Rekening';
                      const destName = tx.destinationAccountId
                        ? accountMap.get(tx.destinationAccountId)?.name
                        : null;
                      const colorClass = getTxColor(tx.type);

                      return (
                        <tr
                          key={tx.id}
                          className="transition-state hover:bg-surface-container-low"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="font-mono-code text-xs text-on-surface-variant">
                              {formatDateId(tx.occurredAt)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-[15px] font-semibold text-on-surface block">
                              {tx.description || tx.category}
                            </span>
                            <span className="text-xs text-on-surface-variant">
                              {tx.category}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded bg-surface-container-low text-xs font-semibold ${colorClass}`}
                            >
                              {TRANSACTION_TYPE_LABELS[tx.type]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="text-sm text-on-surface-variant">
                              {destName ? `${accName} → ${destName}` : accName}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <span
                              className={`text-[15px] font-semibold tabular-nums ${colorClass}`}
                            >
                              {getTxPrefix(tx.type)}
                              {formatRupiah(tx.amount)}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete(tx)}
                              title="Hapus transaksi"
                              aria-label={`Hapus ${tx.description || tx.category}`}
                              className="transition-state rounded p-1.5 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-outline-variant bg-surface-container-low px-4 py-3">
              <span className="text-xs text-on-surface-variant">
                Halaman {pagination.page} dari {pagination.totalPages} ({pagination.totalItems} total)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="transition-state inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="transition-state inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
