import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import {
  TRANSACTION_TYPE_LABELS,
  formatDateId,
  formatRupiah,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Account, Pagination, Transaction, TransactionType } from '../types/api';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Searchbar } from '../components/ui/Searchbar';

const TYPE_FILTERS: Array<{ value: '' | TransactionType; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'INCOME', label: 'Pemasukan' },
  { value: 'EXPENSE', label: 'Pengeluaran' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'SAVING', label: 'Tabungan' },
];

export function TransactionsPage() {
  const { showToast } = useToast();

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
  const [accountFilter, setAccountFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, txRes] = await Promise.all([
        api.accounts.list(),
        api.transactions.list({
          page,
          limit: 15,
          ...(typeFilter ? { type: typeFilter } : {}),
          ...(accountFilter ? { accountId: accountFilter } : {}),
        }),
      ]);
      setAccounts(accRes.data);
      setTransactions(txRes.data);
      setPagination(txRes.pagination);
    } catch {
      showToast('Gagal memuat daftar transaksi', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, accountFilter, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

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

  const handleDelete = async (tx: Transaction) => {
    if (
      !window.confirm(
        `Hapus transaksi "${tx.category}" sebesar ${formatRupiah(tx.amount)}? Saldo rekening terkait akan disesuaikan kembali.`,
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
    <div className="animate-surface-enter space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl text-on-surface sm:text-[28px]">
            Riwayat Transaksi
          </h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Pantau setiap pemasukan, pengeluaran, transfer, dan setoran tabungan.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Catat Transaksi</span>
        </Button>
      </div>

      {/* Filters */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={() => {
                  setTypeFilter(f.value);
                  setPage(1);
                }}
                className={`transition-state rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  typeFilter === f.value
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={accountFilter}
              onChange={(e) => {
                setAccountFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-full border border-outline-variant bg-surface-container-lowest px-4 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="">Semua Rekening</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>

            <Searchbar
              value={search}
              onChange={setSearch}
              placeholder="Cari kategori atau catatan..."
              className="w-full sm:w-64"
            />
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card padding="lg">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-container" />
            ))}
          </div>
        ) : visibleTransactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/40 py-12 text-center text-sm text-on-surface-variant">
            Tidak ada transaksi ditemukan untuk filter ini.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-outline-variant text-xs font-semibold text-on-surface-variant">
                    <th className="pb-3 pr-4">Kategori & Catatan</th>
                    <th className="pb-3 pr-4">Rekening</th>
                    <th className="pb-3 pr-4">Tanggal</th>
                    <th className="pb-3 pr-4">Jenis</th>
                    <th className="pb-3 pr-4 text-right">Nominal</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {visibleTransactions.map((tx) => {
                    const sourceName = accountMap.get(tx.accountId)?.name ?? 'Rekening';
                    const destName = tx.destinationAccountId
                      ? accountMap.get(tx.destinationAccountId)?.name
                      : null;

                    const badgeVariant =
                      tx.type === 'INCOME'
                        ? 'success'
                        : tx.type === 'EXPENSE'
                          ? 'error'
                          : tx.type === 'SAVING'
                            ? 'mint'
                            : 'sage';

                    const sign =
                      tx.type === 'INCOME' ? '+' : tx.type === 'EXPENSE' ? '-' : '';

                    return (
                      <tr
                        key={tx.id}
                        className="transition-state hover:bg-surface-container-low/60"
                      >
                        <td className="py-3.5 pr-4">
                          <p className="font-medium text-on-surface">{tx.category}</p>
                          {tx.description && (
                            <p className="text-xs text-on-surface-variant">{tx.description}</p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-on-surface-variant">
                          {destName ? `${sourceName} → ${destName}` : sourceName}
                        </td>
                        <td className="tabular-nums py-3.5 pr-4 text-xs text-on-surface-variant">
                          {formatDateId(tx.occurredAt)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <Badge variant={badgeVariant} dot>
                            {TRANSACTION_TYPE_LABELS[tx.type]}
                          </Badge>
                        </td>
                        <td
                          className={`tabular-nums py-3.5 pr-4 text-right font-semibold ${
                            tx.type === 'INCOME'
                              ? 'text-success'
                              : tx.type === 'EXPENSE'
                                ? 'text-error'
                                : 'text-on-surface'
                          }`}
                        >
                          {sign}
                          {formatRupiah(tx.amount)}
                        </td>
                        <td className="py-3.5 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(tx)}
                            aria-label={`Hapus transaksi ${tx.category}`}
                            className="hover:bg-error-container hover:text-on-error-container"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-5 flex items-center justify-between border-t border-outline-variant pt-4 text-xs text-on-surface-variant">
                <span className="tabular-nums">
                  Halaman {pagination.page} dari {pagination.totalPages} ({pagination.totalItems} transaksi)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        accounts={accounts}
        onSuccess={fetchAll}
      />
    </div>
  );
}
