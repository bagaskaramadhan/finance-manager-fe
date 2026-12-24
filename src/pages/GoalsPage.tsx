import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Edit3, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import { GOAL_STATUS_LABELS, formatDateId, formatRupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Account, Goal, GoalStatus } from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';

export function GoalsPage() {
  const { showToast } = useToast();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  // Create/Edit Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<GoalStatus>('IN_PROGRESS');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Contribute Modal
  const [contributeGoal, setContributeGoal] = useState<Goal | null>(null);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [contribSubmitting, setContribSubmitting] = useState(false);
  const [contribError, setContribError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [goalRes, accRes] = await Promise.all([api.goals.list(), api.accounts.list()]);
      setGoals(goalRes.data);
      setAccounts(accRes.data);
    } catch {
      showToast('Gagal memuat daftar target tabungan', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeAccounts = accounts.filter((a) => a.isActive);

  const openCreate = () => {
    setEditingGoal(null);
    setName('');
    setTargetAmount('');
    setLinkedAccountId('');
    setDeadline('');
    setStatus('IN_PROGRESS');
    setError(null);
    setGoalModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditingGoal(g);
    setName(g.name);
    setTargetAmount(g.targetAmount.toLocaleString('id-ID'));
    setLinkedAccountId(g.linkedAccountId ?? '');
    setDeadline(g.deadline ? g.deadline.slice(0, 10) : '');
    setStatus(g.status);
    setError(null);
    setGoalModalOpen(true);
  };

  const openContribute = (g: Goal) => {
    setContributeGoal(g);
    setSourceAccountId(activeAccounts[0]?.id ?? '');
    setContribAmount('');
    setContribNote('');
    setContribError(null);
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedTarget = Number(targetAmount.replace(/\D/g, ''));
    if (name.trim().length < 2) {
      setError('Nama target minimal 2 karakter.');
      return;
    }
    if (!parsedTarget || parsedTarget <= 0) {
      setError('Target nominal harus lebih dari Rp 0.');
      return;
    }

    const isoDeadline = deadline ? new Date(`${deadline}T23:59:59`).toISOString() : undefined;

    setSubmitting(true);
    try {
      if (editingGoal) {
        await api.goals.update(editingGoal.id, {
          name: name.trim(),
          targetAmount: parsedTarget,
          deadline: deadline ? isoDeadline ?? null : null,
          status,
        });
        showToast('Target tabungan diperbarui', 'success');
      } else {
        await api.goals.create({
          name: name.trim(),
          targetAmount: parsedTarget,
          ...(linkedAccountId ? { linkedAccountId } : {}),
          ...(isoDeadline ? { deadline: isoDeadline } : {}),
        });
        showToast('Target tabungan baru dibuat', 'success');
      }
      setGoalModalOpen(false);
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Gagal menyimpan target tabungan.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleContribute = async (e: FormEvent) => {
    e.preventDefault();
    if (!contributeGoal) return;
    setContribError(null);

    const parsed = Number(contribAmount.replace(/\D/g, ''));
    if (!sourceAccountId) {
      setContribError('Pilih rekening sumber dana.');
      return;
    }
    if (!parsed || parsed <= 0) {
      setContribError('Nominal setoran harus lebih dari Rp 0.');
      return;
    }

    setContribSubmitting(true);
    try {
      await api.goals.contribute(contributeGoal.id, {
        sourceAccountId,
        amount: parsed,
        ...(contribNote.trim() ? { note: contribNote.trim() } : {}),
      });
      showToast('Setoran tabungan berhasil dicatat', 'success');
      setContributeGoal(null);
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setContribError(err.message);
      } else {
        setContribError('Gagal melakukan setoran ke target.');
      }
    } finally {
      setContribSubmitting(false);
    }
  };

  const handleDeleteGoal = async (g: Goal) => {
    if (!window.confirm(`Hapus target tabungan "${g.name}"?`)) return;
    try {
      await api.goals.remove(g.id);
      showToast('Target tabungan dihapus', 'success');
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal menghapus target tabungan', 'error');
      }
    }
  };

  return (
    <div className="animate-surface-enter space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl text-on-surface sm:text-[28px]">
            Target Tabungan
          </h1>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Wujudkan rencana finansial Anda secara bertahap dan terukur.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Tambah Target</span>
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl bg-surface-container" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <Card padding="lg" className="border-dashed text-center">
          <PiggyBank className="mx-auto mb-3 h-8 w-8 text-outline" />
          <p className="text-sm font-medium text-on-surface">Belum ada target tabungan</p>
          <p className="mt-1 text-xs text-on-surface-variant">
            Buat target dana darurat, liburan, atau pembelian aset impian Anda.
          </p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Tambah Target</span>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const badgeVariant =
              g.status === 'COMPLETED'
                ? 'success'
                : g.status === 'CANCELLED'
                  ? 'neutral'
                  : 'mint';

            return (
              <Card key={g.id} padding="lg" className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl text-on-surface">{g.name}</h3>
                      {g.deadline && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>Tenggat: {formatDateId(g.deadline)}</span>
                        </p>
                      )}
                    </div>
                    <Badge variant={badgeVariant} dot>
                      {GOAL_STATUS_LABELS[g.status]}
                    </Badge>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="font-display tabular-nums text-2xl text-on-surface">
                        {formatRupiah(g.currentAmount)}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-primary">
                        {g.progressPercent}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${g.progressPercent}%` }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-on-surface-variant">
                      <span className="tabular-nums">
                        Target: {formatRupiah(g.targetAmount)}
                      </span>
                      <span className="tabular-nums">
                        Kurang: {formatRupiah(g.remainingAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-outline-variant pt-4">
                  {g.status === 'IN_PROGRESS' ? (
                    <Button size="sm" onClick={() => openContribute(g)}>
                      <PiggyBank className="h-3.5 w-3.5" />
                      <span>Setor Dana</span>
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" />
                      {g.status === 'COMPLETED' ? 'Target telah tercapai' : 'Target dibatalkan'}
                    </span>
                  )}

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(g)}
                      aria-label={`Ubah target ${g.name}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteGoal(g)}
                      aria-label={`Hapus target ${g.name}`}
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

      {/* Create/Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Ubah Target Tabungan' : 'Tambah Target Tabungan'}
        subtitle="Tetapkan nominal tujuan dan tenggat waktu yang nyaman untuk Anda."
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nama Target
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Misal: Dana Darurat 6 Bulan"
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nominal Target (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={targetAmount}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setTargetAmount(digits ? Number(digits).toLocaleString('id-ID') : '');
              }}
              placeholder="Contoh: 25.000.000"
              className="tabular-nums h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm font-semibold text-on-surface placeholder:font-normal placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          {!editingGoal && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Rekening Penampung (Opsional)
              </label>
              <select
                value={linkedAccountId}
                onChange={(e) => setLinkedAccountId(e.target.value)}
                className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">Tidak ditautkan ke rekening tertentu</option>
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatRupiah(acc.balance, acc.currency)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Tenggat Waktu (Opsional)
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            {editingGoal && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as GoalStatus)}
                  className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="IN_PROGRESS">Berjalan</option>
                  <option value="COMPLETED">Tercapai</option>
                  <option value="CANCELLED">Dibatalkan</option>
                </select>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setGoalModalOpen(false)} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : editingGoal ? 'Simpan Perubahan' : 'Buat Target'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(contributeGoal)}
        onClose={() => setContributeGoal(null)}
        title={`Setor ke "${contributeGoal?.name ?? ''}"`}
        subtitle="Dana akan dipotong dari rekening sumber dan otomatis tercatat sebagai transaksi tabungan."
      >
        {activeAccounts.length === 0 ? (
          <div className="rounded-xl bg-warning-container p-4 text-sm text-on-warning-container">
            Anda belum memiliki rekening aktif sebagai sumber dana.
          </div>
        ) : (
          <form onSubmit={handleContribute} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Rekening Sumber
              </label>
              <select
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(e.target.value)}
                className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatRupiah(acc.balance, acc.currency)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Nominal Setoran (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={contribAmount}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setContribAmount(digits ? Number(digits).toLocaleString('id-ID') : '');
                }}
                placeholder="Contoh: 1.000.000"
                className="tabular-nums h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-base font-semibold text-on-surface placeholder:font-normal placeholder:text-outline focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={contribNote}
                onChange={(e) => setContribNote(e.target.value)}
                placeholder="Misal: Sisihan gaji bulan ini"
                className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
              />
            </div>

            {contribError && (
              <div className="rounded-xl bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
                {contribError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setContributeGoal(null)}
                disabled={contribSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={contribSubmitting}>
                {contribSubmitting ? 'Menyetor...' : 'Setor Sekarang'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
