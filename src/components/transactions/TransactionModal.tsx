import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, api } from '../../lib/api';
import {
  DEFAULT_CATEGORIES,
  TRANSACTION_TYPE_LABELS,
  formatDateTimeInput,
  formatRupiah,
} from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import type { Account, TransactionType } from '../../types/api';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  defaultType?: TransactionType;
  onSuccess: () => void;
}

const TX_TYPES: TransactionType[] = ['EXPENSE', 'INCOME', 'TRANSFER', 'SAVING'];

export function TransactionModal({
  open,
  onClose,
  accounts,
  defaultType = 'EXPENSE',
  onSuccess,
}: TransactionModalProps) {
  const { showToast } = useToast();
  const activeAccounts = accounts.filter((a) => a.isActive);

  const [type, setType] = useState<TransactionType>(defaultType);
  const [accountId, setAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => formatDateTimeInput());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setAccountId(activeAccounts[0]?.id ?? '');
    setDestinationAccountId(activeAccounts[1]?.id ?? '');
    setAmount('');
    setCategory(DEFAULT_CATEGORIES[defaultType][0] ?? '');
    setDescription('');
    setOccurredAt(formatDateTimeInput());
    setError(null);
  }, [open, defaultType]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(DEFAULT_CATEGORIES[nextType][0] ?? '');
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount.replace(/\D/g, ''));
    if (!accountId) {
      setError('Pilih rekening terlebih dahulu.');
      return;
    }
    if (!parsedAmount || parsedAmount <= 0) {
      setError('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }
    if (type === 'TRANSFER') {
      if (!destinationAccountId) {
        setError('Pilih rekening tujuan transfer.');
        return;
      }
      if (destinationAccountId === accountId) {
        setError('Rekening tujuan harus berbeda dengan rekening asal.');
        return;
      }
    }
    if (!category.trim()) {
      setError('Kategori wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await api.transactions.create({
        accountId,
        ...(type === 'TRANSFER' ? { destinationAccountId } : {}),
        type,
        amount: parsedAmount,
        category: category.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        occurredAt: occurredAt ? new Date(occurredAt).toISOString() : undefined,
      });
      showToast('Transaksi berhasil dicatat', 'success');
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Terjadi kesalahan saat menyimpan transaksi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Transaksi"
      subtitle="Saldo rekening akan diperbarui otomatis sesuai jenis transaksi."
    >
      {activeAccounts.length === 0 ? (
        <div className="rounded-xl bg-warning-container p-4 text-sm text-on-warning-container">
          Anda belum memiliki rekening aktif. Buat rekening terlebih dahulu di halaman Rekening.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-surface-container-low p-1">
            {TX_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`transition-state rounded-lg py-2 text-xs font-semibold ${
                  type === t
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {TRANSACTION_TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                {type === 'TRANSFER' ? 'Rekening Asal' : 'Rekening'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatRupiah(acc.balance, acc.currency)})
                  </option>
                ))}
              </select>
            </div>

            {type === 'TRANSFER' ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                  Rekening Tujuan
                </label>
                <select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">Pilih rekening tujuan</option>
                  {activeAccounts
                    .filter((acc) => acc.id !== accountId)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatRupiah(acc.balance, acc.currency)})
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                  Waktu Transaksi
                </label>
                <input
                  type="datetime-local"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setAmount(digits ? Number(digits).toLocaleString('id-ID') : '');
              }}
              placeholder="Contoh: 150.000"
              className="tabular-nums h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-base font-semibold text-on-surface placeholder:font-normal placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Kategori
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {DEFAULT_CATEGORIES[type].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`transition-state rounded-full px-2.5 py-1 text-xs font-medium ${
                    category === cat
                      ? 'bg-secondary-container text-on-secondary-container font-semibold'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={60}
              placeholder="Atau ketik kategori khusus..."
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Misal: Belanja mingguan keluarga"
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Catat Transaksi'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
