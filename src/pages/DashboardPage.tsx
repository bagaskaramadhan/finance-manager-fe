import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ACCOUNT_TYPE_LABELS,
  TRANSACTION_TYPE_LABELS,
  formatDateId,
  formatRupiah,
  maskAccountId,
} from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Account,
  AccountsSummary,
  Goal,
  Transaction,
  TransactionType,
} from '../types/api';
import { CashflowChart } from '../components/charts/CashflowChart';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Searchbar } from '../components/ui/Searchbar';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('EXPENSE');

  const fetchData = useCallback(async () => {
    try {
      const [sumRes, accRes, txRes, goalRes] = await Promise.all([
        api.accounts.summary(),
        api.accounts.list(),
        api.transactions.list({ page: 1, limit: 50 }),
        api.goals.list(),
      ]);
      setSummary(sumRes.data);
      setAccounts(accRes.data);
      setTransactions(txRes.data);
      setGoals(goalRes.data);
    } catch {
      showToast('Gagal memuat ringkasan keuangan', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const filteredRecentTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? transactions.filter(
          (tx) =>
            tx.category.toLowerCase().includes(q) ||
            (tx.description ?? '').toLowerCase().includes(q) ||
            (accountMap.get(tx.accountId)?.name ?? '').toLowerCase().includes(q),
        )
      : transactions;
    return list.slice(0, 7);
  }, [transactions, search, accountMap]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'IN_PROGRESS').slice(0, 3),
    [goals],
  );

  const openQuickTx = (type: TransactionType) => {
    setTxDefaultType(type);
    setTxModalOpen(true);
  };

  const primaryAccount = accounts.find((a) => a.isActive) ?? accounts[0];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-surface-container" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-[20px] bg-surface-container lg:col-span-5" />
          <div className="h-64 animate-pulse rounded-[20px] bg-surface-container lg:col-span-7" />
        </div>
        <div className="h-72 animate-pulse rounded-[20px] bg-surface-container" />
      </div>
    );
  }

  const totalBalance = summary?.totalBalance ?? 0;
  const totalIncome = summary?.cashflow.totalIncome ?? 0;
  const totalExpense = summary?.cashflow.totalExpense ?? 0;
  const totalSaving = summary?.cashflow.totalSaving ?? 0;
  const savingsRate = summary?.cashflow.savingsRatePercent ?? 0;

  return (
    <div className="animate-surface-enter space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl text-on-surface sm:text-[28px]">
            Ringkasan Keuangan
          </h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Halo, {user?.name ?? 'Sahabat KasTeduh'}. Pantau arus kas dan target tabungan Anda dengan tenang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Searchbar
            value={search}
            onChange={setSearch}
            placeholder="Cari transaksi terbaru..."
            className="w-full sm:w-64"
          />
          <Button onClick={() => openQuickTx('EXPENSE')}>
            <Plus className="h-4 w-4" />
            <span>Catat Transaksi</span>
          </Button>
        </div>
      </div>

      {/* Top Bento Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Virtual Balance Card */}
        <div className="flex flex-col justify-between rounded-[20px] bg-primary p-6 text-on-primary lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-on-primary/75">
                Total Saldo Aktif
              </span>
              <span className="font-mono-code rounded-full bg-primary-container px-2.5 py-1 text-xs text-on-primary-container">
                {primaryAccount ? maskAccountId(primaryAccount.id) : '•••• 0000'}
              </span>
            </div>

            <p className="font-display tabular-nums mt-3 text-3xl tracking-tight sm:text-4xl">
              {formatRupiah(totalBalance)}
            </p>
            <p className="mt-1.5 text-xs text-on-primary/80">
              Tersebar di {summary?.activeAccountsCount ?? 0} rekening aktif dari {summary?.totalAccountsCount ?? 0} total rekening
            </p>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2">
            {[
              { type: 'INCOME' as const, label: 'Masuk', icon: ArrowDownLeft },
              { type: 'EXPENSE' as const, label: 'Keluar', icon: ArrowUpRight },
              { type: 'TRANSFER' as const, label: 'Transfer', icon: ArrowLeftRight },
              { type: 'SAVING' as const, label: 'Tabung', icon: PiggyBank },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.type}
                  type="button"
                  onClick={() => openQuickTx(action.type)}
                  className="transition-state flex cursor-pointer flex-col items-center gap-1.5 rounded-xl bg-primary-container/90 px-2 py-3 text-xs font-medium text-on-primary hover:bg-secondary-container hover:text-on-secondary-container"
                >
                  <Icon className="h-4 w-4" />
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* KPI Cards & Account Breakdown */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-on-surface-variant">Pemasukan</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-success-container text-on-success-container">
                  <ArrowDownLeft className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display tabular-nums mt-3 text-xl text-on-surface">
                {formatRupiah(totalIncome)}
              </p>
              <p className="mt-1 text-xs text-success">Total dana masuk</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-on-surface-variant">Pengeluaran</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display tabular-nums mt-3 text-xl text-on-surface">
                {formatRupiah(totalExpense)}
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">Total dana keluar</p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-on-surface-variant">Tabungan</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sage-tint text-on-sage-tint">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display tabular-nums mt-3 text-xl text-on-surface">
                {formatRupiah(totalSaving)}
              </p>
              <p className="tabular-nums mt-1 text-xs text-on-surface-variant">
                Rasio hemat: <strong className="text-on-surface">{savingsRate}%</strong>
              </p>
            </Card>
          </div>

          <Card padding="md">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold text-on-surface">Komposisi Rekening</h2>
              </div>
              <Link
                to="/accounts"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Kelola <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {summary && summary.breakdownByType.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {summary.breakdownByType.map((item) => {
                  const pct =
                    totalBalance > 0
                      ? Math.min(100, Math.round((item.total / totalBalance) * 100))
                      : 0;
                  return (
                    <div key={item.type} className="space-y-1.5 rounded-xl bg-surface-container-low p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-on-surface">
                          {ACCOUNT_TYPE_LABELS[item.type]} ({item.count})
                        </span>
                        <span className="tabular-nums font-semibold text-on-surface">
                          {formatRupiah(item.total)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-highest">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-surface-container-low px-4 py-3 text-xs text-on-surface-variant">
                <span>Belum ada rekening aktif. Tambahkan rekening untuk melihat komposisi saldo.</span>
                <Link to="/accounts" className="font-semibold text-primary hover:underline">
                  Tambah Rekening
                </Link>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Middle Bento Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card padding="lg" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg text-on-surface">Arus Kas</h2>
              <p className="text-xs text-on-surface-variant">
                Perbandingan pemasukan dan pengeluaran 6 bulan terakhir
              </p>
            </div>
            <Badge variant="sage" dot>
              Arus Kas Bersih: {formatRupiah(summary?.cashflow.netCashflow ?? 0)}
            </Badge>
          </div>
          <CashflowChart transactions={transactions} />
        </Card>

        <Card padding="lg" className="flex flex-col justify-between lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg text-on-surface">Target Tabungan</h2>
                <p className="text-xs text-on-surface-variant">
                  Progres target dana yang sedang berjalan
                </p>
              </div>
              <Link
                to="/goals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Semua Target <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activeGoals.length === 0 ? (
              <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container-low/50 p-4 text-center">
                <PiggyBank className="mb-2 h-6 w-6 text-outline" />
                <p className="text-xs text-on-surface-variant">
                  Belum ada target tabungan aktif.
                </p>
                <Link
                  to="/goals"
                  className="mt-2 text-xs font-semibold text-primary hover:underline"
                >
                  Buat Target Pertama
                </Link>
              </div>
            ) : (
              <div className="space-y-3.5">
                {activeGoals.map((goal) => (
                  <div
                    key={goal.id}
                    className="rounded-xl border border-outline-variant bg-surface-container-low/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-on-surface">
                        {goal.name}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-primary">
                        {goal.progressPercent}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${goal.progressPercent}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-on-surface-variant">
                      <span className="tabular-nums">
                        {formatRupiah(goal.currentAmount)} / {formatRupiah(goal.targetAmount)}
                      </span>
                      {goal.deadline && (
                        <span className="tabular-nums">
                          Target {formatDateId(goal.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Bottom Bento Row: Recent Transactions */}
      <Card padding="lg">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg text-on-surface">Transaksi Terbaru</h2>
            <p className="text-xs text-on-surface-variant">
              Catatan aktivitas pemasukan, pengeluaran, dan transfer terbaru
            </p>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {filteredRecentTx.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/40 py-10 text-center text-sm text-on-surface-variant">
            {search
              ? 'Tidak ada transaksi yang cocok dengan pencarian Anda.'
              : 'Belum ada transaksi tercatat. Klik "Catat Transaksi" untuk memulai.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant text-xs font-semibold text-on-surface-variant">
                  <th className="pb-3 pr-4">Kategori & Catatan</th>
                  <th className="pb-3 pr-4">Rekening</th>
                  <th className="pb-3 pr-4">Tanggal</th>
                  <th className="pb-3 pr-4">Jenis</th>
                  <th className="pb-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {filteredRecentTx.map((tx) => {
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

                  const sign = tx.type === 'INCOME' ? '+' : tx.type === 'EXPENSE' ? '-' : '';

                  return (
                    <tr
                      key={tx.id}
                      className="transition-state hover:bg-surface-container-low/60"
                    >
                      <td className="py-3 pr-4">
                        <p className="font-medium text-on-surface">{tx.category}</p>
                        {tx.description && (
                          <p className="text-xs text-on-surface-variant">{tx.description}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-on-surface-variant">
                        {destName ? `${sourceName} → ${destName}` : sourceName}
                      </td>
                      <td className="tabular-nums py-3 pr-4 text-xs text-on-surface-variant">
                        {formatDateId(tx.occurredAt)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={badgeVariant} dot>
                          {TRANSACTION_TYPE_LABELS[tx.type]}
                        </Badge>
                      </td>
                      <td
                        className={`tabular-nums py-3 text-right font-semibold ${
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        accounts={accounts}
        defaultType={txDefaultType}
        onSuccess={fetchData}
      />
    </div>
  );
}
