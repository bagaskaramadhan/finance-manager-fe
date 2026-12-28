import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  Edit3,
  Landmark,
  PiggyBank,
  PlusCircle,
  Smartphone,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import { ACCOUNT_TYPE_LABELS, formatRupiah, maskAccountId } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useAppShell } from '../components/layout/AppShell';
import type { Account, AccountsSummary, AccountType } from '../types/api';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

const ACCOUNT_TYPES: AccountType[] = ['BANK', 'E_WALLET', 'CASH', 'SAVINGS', 'INVESTMENT'];

const TYPE_ICONS: Record<AccountType, typeof Landmark> = {
  BANK: Landmark,
  E_WALLET: Smartphone,
  CASH: Banknote,
  INVESTMENT: TrendingUp,
  SAVINGS: PiggyBank,
};

function getIconColor(type: AccountType): string {
  switch (type) {
    case 'BANK':
    case 'CASH':
      return 'text-primary';
    case 'SAVINGS':
    case 'INVESTMENT':
      return 'text-secondary';
    case 'E_WALLET':
      return 'text-transfer';
  }
}

export function AccountsPage() {
  const { showToast } = useToast();
  const { search } = useAppShell();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('BANK');
  const [initialBalance, setInitialBalance] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [accRes, sumRes] = await Promise.all([
        api.accounts.list(),
        api.accounts.summary(),
      ]);
      setAccounts(accRes.data);
      setSummary(sumRes.data);
    } catch {
      showToast('Gagal memuat daftar rekening', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (acc) =>
        acc.name.toLowerCase().includes(q) ||
        ACCOUNT_TYPE_LABELS[acc.type].toLowerCase().includes(q),
    );
  }, [accounts, search]);

  const allocation = useMemo(() => {
    let liquid = 0;
    let investment = 0;
    for (const acc of accounts) {
      if (!acc.isActive) continue;
      if (acc.type === 'INVESTMENT') investment += Math.max(0, acc.balance);
      else liquid += Math.max(0, acc.balance);
    }
    const total = liquid + investment;
    const liquidPct = total > 0 ? Math.round((liquid / total) * 100) : 100;
    const investPct = total > 0 ? 100 - liquidPct : 0;
    return { liquid, investment, liquidPct, investPct };
  }, [accounts]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType('BANK');
    setInitialBalance('');
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setIsActive(acc.isActive);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Nama rekening minimal 2 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        await api.accounts.update(editing.id, {
          name: name.trim(),
          type,
          isActive,
        });
        showToast('Rekening berhasil diperbarui', 'success');
      } else {
        const parsedBalance = initialBalance
          ? Number(initialBalance.replace(/\D/g, ''))
          : 0;
        await api.accounts.create({
          name: name.trim(),
          type,
          currency: 'IDR',
          initialBalance: parsedBalance,
        });
        showToast('Rekening baru berhasil ditambahkan', 'success');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Gagal menyimpan data rekening.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (acc: Account) => {
    if (!window.confirm(`Hapus rekening "${acc.name}"?`)) return;
    try {
      await api.accounts.remove(acc.id);
      showToast('Rekening berhasil dihapus', 'success');
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal menghapus rekening', 'error');
      }
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="h-44 animate-pulse rounded-2xl bg-surface-container" />
          <div className="h-44 animate-pulse rounded-xl bg-surface-container" />
        </div>
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl bg-surface-container" />
          ))}
        </div>
      </div>
    );
  }

  const totalBalance = summary?.totalBalance ?? 0;
  const activeCount = summary?.activeAccountsCount ?? accounts.filter((a) => a.isActive).length;

  return (
    <>
      <div className="animate-surface-enter grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Sticky Summary Rail */}
        <aside className="lg:col-span-4 lg:sticky lg:top-32 flex flex-col gap-5 sm:gap-6">
          <section className="rounded-2xl bg-primary-container text-on-primary-container p-5 sm:p-6 border border-primary">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-primary-container/90 block mb-1">
              Total Saldo Aktif
            </span>
            <p className="font-display text-[28px] sm:text-[34px] lg:text-[38px] leading-tight font-bold tabular-nums text-on-primary-container mb-1 break-words">
              {formatRupiah(totalBalance)}
            </p>
            <p className="text-xs text-on-primary-container/80">
              Diperbarui otomatis setiap transaksi dari {activeCount} akun aktif
            </p>
          </section>

          <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-on-surface">Alokasi Aset</h2>
              <span className="font-mono-code text-xs tabular-nums text-primary">
                {allocation.liquidPct}% / {allocation.investPct}%
              </span>
            </div>

            <div className="w-full h-3 rounded bg-surface-container overflow-hidden flex">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${allocation.liquidPct}%` }}
              />
              <div
                className="h-full bg-secondary transition-all duration-300"
                style={{ width: `${allocation.investPct}%` }}
              />
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-primary" aria-hidden="true" />
                  <span className="text-xs text-on-surface-variant">Kas & Bank Likuid</span>
                </div>
                <span className="text-[15px] font-semibold tabular-nums text-on-surface">
                  {formatRupiah(allocation.liquid)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-secondary" aria-hidden="true" />
                  <span className="text-xs text-on-surface-variant">Instrumen Investasi</span>
                </div>
                <span className="text-[15px] font-semibold tabular-nums text-on-surface">
                  {formatRupiah(allocation.investment)}
                </span>
              </div>
            </div>
          </section>
        </aside>

        {/* Right Account Grid Column */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="border-b border-outline-variant pb-4">
            <h1 className="font-display text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-on-surface">
              Rekening & Dompet
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Kelola rekening bank, dompet digital, tunai, dan instrumen investasi Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {filteredAccounts.map((acc) => {
              const Icon = TYPE_ICONS[acc.type];
              return (
                <article
                  key={acc.id}
                  className={`h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                    acc.isActive ? '' : 'opacity-65'
                  }`}
                >
                  <header className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center shrink-0 ${getIconColor(
                          acc.type,
                        )}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold text-on-surface truncate">
                          {acc.name}
                        </h2>
                        <span className="font-mono-code text-xs text-on-surface-variant">
                          {maskAccountId(acc.id)}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-surface-container-low text-xs font-semibold text-on-surface-variant shrink-0">
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </span>
                  </header>

                  <div>
                    <p className="font-display text-xl font-semibold tabular-nums text-on-surface">
                      {formatRupiah(acc.balance, acc.currency)}
                    </p>
                  </div>

                  <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-on-surface-variant mr-1">
                        {acc.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(acc)}
                        title="Edit rekening"
                        aria-label={`Edit ${acc.name}`}
                        className="transition-state rounded p-1 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(acc)}
                        title="Hapus rekening"
                        aria-label={`Hapus ${acc.name}`}
                        className="transition-state rounded p-1 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/transactions?accountId=${acc.id}`}
                        className="transition-state px-2.5 py-1 rounded bg-surface-container-low text-on-surface-variant text-xs font-semibold hover:bg-surface-container hover:text-on-surface"
                      >
                        Mutasi
                      </Link>
                      <Link
                        to="/#quick-log-panel"
                        className="transition-state px-2.5 py-1 rounded bg-surface-container-low text-primary text-xs font-semibold hover:bg-surface-container"
                      >
                        + Catat
                      </Link>
                    </div>
                  </footer>
                </article>
              );
            })}

            {/* Add New Account Card */}
            <button
              type="button"
              onClick={openCreate}
              className="transition-state h-full min-h-44 rounded-xl border border-dashed border-outline bg-surface-container-low p-6 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary"
            >
              <PlusCircle className="h-6 w-6 text-primary" aria-hidden="true" />
              <span className="text-[15px] font-semibold text-on-surface">
                Tambah Rekening Baru
              </span>
              <span className="text-xs text-on-surface-variant">
                Bank, e-wallet, atau investasi
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Rekening' : 'Tambah Rekening Baru'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-error/30 bg-error-container px-4 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nama Rekening
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Bank BCA Utama"
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Jenis Rekening
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface focus:border-primary focus:outline-none"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          {!editing && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Saldo Awal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={initialBalance}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, '');
                  setInitialBalance(raw ? Number(raw).toLocaleString('id-ID') : '');
                }}
                placeholder="0"
                className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm font-semibold tabular-nums text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
              />
            </div>
          )}

          {editing && (
            <label className="flex items-center gap-2.5 text-sm text-on-surface">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <span>Rekening aktif digunakan</span>
            </label>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Buat Rekening'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
