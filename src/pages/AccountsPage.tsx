import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Banknote,
  Building2,
  Edit3,
  Landmark,
  PiggyBank,
  Plus,
  Smartphone,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import { ACCOUNT_TYPE_LABELS, formatRupiah, maskAccountId } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Account, AccountsSummary, AccountType } from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';

const ACCOUNT_TYPES: AccountType[] = ['BANK', 'E_WALLET', 'CASH', 'SAVINGS', 'INVESTMENT'];

const TYPE_ICONS: Record<AccountType, typeof Landmark> = {
  BANK: Landmark,
  E_WALLET: Smartphone,
  CASH: Banknote,
  INVESTMENT: TrendingUp,
  SAVINGS: PiggyBank,
};

export function AccountsPage() {
  const { showToast } = useToast();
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

  return (
    <div className="animate-surface-enter space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl text-on-surface sm:text-[28px]">
            Rekening & Dompet
          </h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Kelola seluruh rekening bank, dompet digital, tunai, tabungan, dan investasi Anda.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Rekening</span>
        </Button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="md" className="bg-primary text-on-primary border-transparent">
          <span className="text-xs font-medium text-on-primary/75">Total Saldo Aktif</span>
          <p className="font-display tabular-nums mt-2 text-2xl sm:text-3xl">
            {formatRupiah(summary?.totalBalance ?? 0)}
          </p>
        </Card>
        <Card padding="md">
          <span className="text-xs font-medium text-on-surface-variant">Rekening Aktif</span>
          <p className="font-display tabular-nums mt-2 text-2xl text-on-surface">
            {summary?.activeAccountsCount ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Siap digunakan untuk transaksi
          </p>
        </Card>
        <Card padding="md">
          <span className="text-xs font-medium text-on-surface-variant">Total Terdaftar</span>
          <p className="font-display tabular-nums mt-2 text-2xl text-on-surface">
            {summary?.totalAccountsCount ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Termasuk rekening nonaktif
          </p>
        </Card>
      </div>

      {/* Accounts Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-surface-container" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Card padding="lg" className="border-dashed text-center">
          <Building2 className="mx-auto mb-3 h-8 w-8 text-outline" />
          <p className="text-sm font-medium text-on-surface">Belum ada rekening tercatat</p>
          <p className="mt-1 text-xs text-on-surface-variant">
            Tambahkan rekening bank, dompet digital, atau kas tunai pertama Anda.
          </p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Tambah Rekening</span>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const Icon = TYPE_ICONS[acc.type] ?? Landmark;
            return (
              <Card
                key={acc.id}
                padding="lg"
                className={`flex flex-col justify-between ${
                  !acc.isActive ? 'opacity-70' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-tint text-on-sage-tint">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-on-surface">{acc.name}</h3>
                        <p className="text-xs text-on-surface-variant">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                        </p>
                      </div>
                    </div>
                    <Badge variant={acc.isActive ? 'success' : 'neutral'} dot>
                      {acc.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>

                  <p className="font-display tabular-nums mt-5 text-2xl text-on-surface">
                    {formatRupiah(acc.balance, acc.currency)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-outline-variant pt-3">
                  <span className="font-mono-code text-xs text-outline">
                    {maskAccountId(acc.id)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(acc)}
                      aria-label={`Ubah ${acc.name}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(acc)}
                      aria-label={`Hapus ${acc.name}`}
                      className="hover:bg-error-container hover:text-on-error-container"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Rekening' : 'Tambah Rekening Baru'}
        subtitle={
          editing
            ? 'Perbarui nama, jenis, atau status aktif rekening.'
            : 'Catat sumber dana baru ke dalam ruang kerja KasTeduh.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nama Rekening
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Misal: BCA Utama, GoPay, Dompet Tunai"
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Jenis Rekening
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          {!editing ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Saldo Awal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={initialBalance}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setInitialBalance(digits ? Number(digits).toLocaleString('id-ID') : '');
                }}
                placeholder="0"
                className="tabular-nums h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm font-semibold text-on-surface placeholder:font-normal placeholder:text-outline focus:border-primary focus:outline-none"
              />
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5">
              <span className="text-sm font-medium text-on-surface">Status Rekening Aktif</span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
            </label>
          )}

          {error && (
            <div className="rounded-xl bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Buat Rekening'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
