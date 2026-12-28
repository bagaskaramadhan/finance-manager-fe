import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import {
  DEFAULT_CATEGORIES,
  formatDateId,
  formatRupiah,
  maskAccountId,
} from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAppShell } from '../components/layout/AppShell';
import { CashflowChart } from '../components/charts/CashflowChart';
import type {
  Account,
  AccountsSummary,
  Goal,
  Transaction,
  TransactionType,
} from '../types/api';

const QUICK_MODES: Array<{ type: TransactionType; label: string }> = [
  { type: 'EXPENSE', label: 'Keluar' },
  { type: 'INCOME', label: 'Masuk' },
  { type: 'TRANSFER', label: 'Transfer' },
  { type: 'SAVING', label: 'Tabung' },
];

const QUICK_PRESETS = [
  { label: '+25rb', amount: 25_000 },
  { label: '+50rb', amount: 50_000 },
  { label: '+100rb', amount: 100_000 },
];

function getTxAmountColor(type: TransactionType): string {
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

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { search, registerQuickAction } = useAppShell();
  const location = useLocation();

  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Log state
  const [quickType, setQuickType] = useState<TransactionType>('EXPENSE');
  const [quickAmount, setQuickAmount] = useState('48000');
  const [quickNote, setQuickNote] = useState('');
  const [quickCategory, setQuickCategory] = useState(DEFAULT_CATEGORIES.EXPENSE[0]);
  const [quickAccountId, setQuickAccountId] = useState('');
  const [quickDestAccountId, setQuickDestAccountId] = useState('');
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  const quickAmountRef = useRef<HTMLInputElement>(null);

  const focusQuickLog = useCallback(() => {
    quickAmountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      quickAmountRef.current?.focus();
      quickAmountRef.current?.select();
    }, 100);
  }, []);

  useEffect(() => {
    registerQuickAction(focusQuickLog);
    return () => registerQuickAction(null);
  }, [registerQuickAction, focusQuickLog]);

  useEffect(() => {
    if (location.hash === '#quick-log-panel' && !loading) {
      focusQuickLog();
    }
  }, [location.hash, loading, focusQuickLog]);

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

      const active = accRes.data.filter((a) => a.isActive);
      setQuickAccountId((prev) => prev || active[0]?.id || '');
      setQuickDestAccountId((prev) => prev || active[1]?.id || '');
    } catch {
      showToast('Gagal memuat ringkasan keuangan', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive),
    [accounts],
  );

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
    return list.slice(0, 6);
  }, [transactions, search, accountMap]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'IN_PROGRESS').slice(0, 3),
    [goals],
  );

  const handleModeChange = (nextType: TransactionType) => {
    setQuickType(nextType);
    setQuickCategory(DEFAULT_CATEGORIES[nextType][0] ?? 'Lainnya');
  };

  const handlePresetClick = (add: number) => {
    const current = Number(quickAmount.replace(/\D/g, '')) || 0;
    setQuickAmount(String(current + add));
  };

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(quickAmount.replace(/\D/g, ''));
    if (!quickAccountId) {
      showToast('Buat atau pilih rekening aktif terlebih dahulu.', 'error');
      return;
    }
    if (!amount || amount <= 0) {
      showToast('Nominal harus lebih dari Rp 0.', 'error');
      return;
    }
    if (quickType === 'TRANSFER') {
      if (!quickDestAccountId) {
        showToast('Pilih rekening tujuan transfer.', 'error');
        return;
      }
      if (quickDestAccountId === quickAccountId) {
        showToast('Rekening tujuan harus berbeda dengan rekening asal.', 'error');
        return;
      }
    }

    setQuickSubmitting(true);
    try {
      await api.transactions.create({
        accountId: quickAccountId,
        ...(quickType === 'TRANSFER' ? { destinationAccountId: quickDestAccountId } : {}),
        type: quickType,
        amount,
        category: quickCategory,
        ...(quickNote.trim() ? { description: quickNote.trim() } : {}),
        occurredAt: new Date().toISOString(),
      });
      showToast('Transaksi berhasil dicatat', 'success');
      setQuickNote('');
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal menyimpan transaksi cepat', 'error');
      }
    } finally {
      setQuickSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="h-64 animate-pulse rounded-2xl bg-surface-container" />
          <div className="h-96 animate-pulse rounded-xl bg-surface-container" />
        </div>
        <div className="lg:col-span-8 space-y-8">
          <div className="h-16 animate-pulse rounded-xl bg-surface-container" />
          <div className="h-64 animate-pulse rounded-xl bg-surface-container" />
          <div className="h-56 animate-pulse rounded-xl bg-surface-container" />
        </div>
      </div>
    );
  }

  const totalBalance = summary?.totalBalance ?? 0;
  const totalIncome = summary?.cashflow.totalIncome ?? 0;
  const totalExpense = summary?.cashflow.totalExpense ?? 0;
  const totalSaving = summary?.cashflow.totalSaving ?? 0;
  const netCashflow = summary?.cashflow.netCashflow ?? totalIncome - totalExpense;
  const savingsRate = Math.round(summary?.cashflow.savingsRatePercent ?? 0);
  const primaryAccount = activeAccounts[0] ?? accounts[0];

  return (
    <div className="animate-surface-enter grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Left Sticky Summary & Quick-Log Rail */}
      <aside className="lg:col-span-4 lg:sticky lg:top-32 flex flex-col gap-5 sm:gap-6">
        {/* Editorial Balance Card */}
        <section className="rounded-2xl bg-primary-container text-on-primary-container p-5 sm:p-6 border border-primary">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-primary-container/90">
              Total Saldo Aktif
            </span>
            <span className="font-mono-code text-xs px-2 py-0.5 rounded border border-outline text-on-primary-container">
              {primaryAccount ? maskAccountId(primaryAccount.id) : '•••• 0000'}
            </span>
          </div>

          <p
            id="hero-balance"
            className="font-display text-[28px] sm:text-[34px] lg:text-[38px] leading-tight font-bold tabular-nums text-on-primary-container mb-1 break-words"
          >
            {formatRupiah(totalBalance)}
          </p>
          <p className="text-xs text-on-primary-container/80 mb-6">
            Tersebar di {summary?.activeAccountsCount ?? activeAccounts.length} rekening aktif
          </p>

          <div className="border-t border-outline/60 pt-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">Total Pemasukan</span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                +{formatRupiah(totalIncome)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">Total Pengeluaran</span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                -{formatRupiah(totalExpense)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-primary-container/80">
                Rasio Tabungan ({savingsRate}%)
              </span>
              <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                {formatRupiah(totalSaving)}
              </span>
            </div>
          </div>
        </section>

        {/* Catat Cepat (Quick Log) Paper Panel */}
        <section
          id="quick-log-panel"
          className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-1.5">
              <Zap className="h-5 w-5 text-secondary" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-on-surface">
                Catat Cepat
              </h2>
            </div>
            <span className="text-xs text-on-surface-variant">1-klik simpan</span>
          </div>

          {/* Mode Selector */}
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-surface-container-low mb-4"
            role="group"
            aria-label="Jenis transaksi"
          >
            {QUICK_MODES.map((m) => {
              const active = quickType === m.type;
              return (
                <button
                  key={m.type}
                  type="button"
                  onClick={() => handleModeChange(m.type)}
                  className={`transition-state py-1.5 rounded text-xs font-semibold ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {activeAccounts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-4 text-center">
              <p className="text-xs text-on-surface-variant mb-3">
                Tambahkan rekening terlebih dahulu untuk mulai mencatat transaksi.
              </p>
              <Link
                to="/accounts"
                className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90"
              >
                Buat Rekening
              </Link>
            </div>
          ) : (
            <form onSubmit={handleQuickSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium text-on-surface-variant">
                  Nominal (Rp)
                </span>
                <input
                  ref={quickAmountRef}
                  id="quick-amount"
                  type="number"
                  min={1}
                  step={1}
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2 text-[15px] font-semibold tabular-nums text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </label>

              <div className="flex items-center gap-1.5">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p.amount}
                    type="button"
                    onClick={() => handlePresetClick(p.amount)}
                    className="transition-state px-2.5 py-1 rounded border border-outline-variant bg-surface-container-low font-mono-code text-xs text-on-surface hover:border-primary"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium text-on-surface-variant">
                  Catatan Singkat
                </span>
                <input
                  id="quick-note"
                  type="text"
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  placeholder="Contoh: Kopi & Makan Siang"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-on-surface-variant">
                    Kategori
                  </span>
                  <select
                    id="quick-category"
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {DEFAULT_CATEGORIES[quickType].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-on-surface-variant">
                    {quickType === 'TRANSFER' ? 'Dari Rekening' : 'Rekening'}
                  </span>
                  <select
                    id="quick-account"
                    value={quickAccountId}
                    onChange={(e) => setQuickAccountId(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {quickType === 'TRANSFER' && (
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-on-surface-variant">
                    Rekening Tujuan
                  </span>
                  <select
                    value={quickDestAccountId}
                    onChange={(e) => setQuickDestAccountId(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="">Pilih rekening tujuan</option>
                    {activeAccounts
                      .filter((acc) => acc.id !== quickAccountId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}

              <button
                type="submit"
                disabled={quickSubmitting}
                className="transition-state w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {quickSubmitting ? 'Menyimpan...' : 'Simpan Cepat'}
              </button>
            </form>
          )}
        </section>
      </aside>

      {/* Right Scrolling Ledger & Analytics Column */}
      <div className="lg:col-span-8 flex flex-col gap-6 sm:gap-8">
        {/* Page Title & Subtitle */}
        <div className="border-b border-outline-variant pb-4">
          <h1 className="font-display text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-on-surface">
            Ringkasan Keuangan
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Halo, {user?.name ?? 'Sahabat Privault Money'}. Pantau arus kas bersih dan catat mutasi harian dalam satu tampilan.
          </p>
        </div>

        {/* Arus Kas 6 Bulan */}
        <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-semibold text-on-surface">Arus Kas 6 Bulan</h2>
              <p className="text-xs text-on-surface-variant">
                Perbandingan pemasukan dan pengeluaran bulanan
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-[13px] font-medium tabular-nums">
              Bersih: {netCashflow > 0 ? `+${formatRupiah(netCashflow)}` : formatRupiah(netCashflow)}
            </span>
          </div>

          <CashflowChart transactions={transactions} />
        </section>

        {/* Target Tabungan Ringkas */}
        <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-on-surface">Target Tabungan</h2>
              <p className="text-xs text-on-surface-variant">
                Progres dana yang sedang berjalan
              </p>
            </div>
            <Link
              to="/goals"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Semua Target
            </Link>
          </div>

          {activeGoals.length === 0 ? (
            <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 p-5 text-center">
              <p className="text-xs text-on-surface-variant mb-2">
                Belum ada target tabungan aktif.
              </p>
              <Link to="/goals" className="text-xs font-semibold text-primary hover:underline">
                Buat Target Pertama →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {activeGoals.map((goal) => {
                const pct = Math.min(100, Math.round(goal.progressPercent));
                return (
                  <div key={goal.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[15px] font-semibold text-on-surface">
                        {goal.name}
                      </span>
                      <span className="font-mono-code text-xs tabular-nums text-secondary">
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded bg-surface-container overflow-hidden mb-1.5">
                      <div
                        className="h-full bg-secondary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs tabular-nums text-on-surface-variant">
                        {formatRupiah(goal.currentAmount)} / {formatRupiah(goal.targetAmount)}
                      </span>
                      <span className="font-mono-code text-xs text-on-surface-variant">
                        {goal.deadline ? formatDateId(goal.deadline) : 'Tanpa tenggat'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Transaksi Terbaru */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-on-surface">Transaksi Terbaru</h2>
              <p className="text-xs text-on-surface-variant">
                Aktivitas pemasukan, pengeluaran, dan transfer terkini
              </p>
            </div>
            <Link
              to="/transactions"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Lihat Semua
            </Link>
          </div>

          <div className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden">
            {filteredRecentTx.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-on-surface-variant">
                  {search.trim()
                    ? 'Tidak ada transaksi yang cocok dengan pencarian.'
                    : 'Belum ada transaksi tercatat.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-outline-variant md:hidden">
                  {filteredRecentTx.map((tx) => {
                    const accName = accountMap.get(tx.accountId)?.name ?? 'Rekening';
                    const destName = tx.destinationAccountId
                      ? accountMap.get(tx.destinationAccountId)?.name
                      : null;
                    return (
                      <div key={tx.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface truncate">
                            {tx.description || tx.category}
                          </p>
                          <p className="text-xs text-on-surface-variant mt-0.5 truncate">
                            {tx.category} · {destName ? `${accName} → ${destName}` : accName}
                          </p>
                          <span className="font-mono-code text-[11px] text-on-surface-variant">
                            {formatDateId(tx.occurredAt)}
                          </span>
                        </div>
                        <span
                          className={`text-sm font-semibold tabular-nums shrink-0 ${getTxAmountColor(
                            tx.type,
                          )}`}
                        >
                          {getTxPrefix(tx.type)}
                          {formatRupiah(tx.amount)}
                        </span>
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
                          Transaksi
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                        >
                          Kategori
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
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {filteredRecentTx.map((tx) => {
                        const accName = accountMap.get(tx.accountId)?.name ?? 'Rekening';
                        const destName = tx.destinationAccountId
                          ? accountMap.get(tx.destinationAccountId)?.name
                          : null;
                        return (
                          <tr
                            key={tx.id}
                            className="transition-state hover:bg-surface-container-low"
                          >
                            <td className="px-4 py-3.5">
                              <span className="text-[15px] font-semibold text-on-surface block">
                                {tx.description || tx.category}
                              </span>
                              <span className="font-mono-code text-xs text-on-surface-variant">
                                {formatDateId(tx.occurredAt)}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="text-sm text-on-surface-variant">
                                {tx.category}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="text-sm text-on-surface-variant">
                                {destName ? `${accName} → ${destName}` : accName}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <span
                                className={`text-[15px] font-semibold tabular-nums ${getTxAmountColor(
                                  tx.type,
                                )}`}
                              >
                                {getTxPrefix(tx.type)}
                                {formatRupiah(tx.amount)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
