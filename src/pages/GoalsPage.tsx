import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Edit3, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { ApiClientError, api } from '../lib/api';
import { GOAL_STATUS_LABELS, formatDateId, formatRupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useAppShell } from '../components/layout/AppShell';
import type { Account, Goal, GoalStatus } from '../types/api';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

const STATUS_BADGE_CLASS: Record<GoalStatus, string> = {
  IN_PROGRESS: 'bg-secondary-container text-on-secondary-container',
  COMPLETED: 'bg-success-container text-on-success-container',
  CANCELLED: 'bg-surface-container text-on-surface-variant',
};

export function GoalsPage() {
  const { showToast } = useToast();
  const { search } = useAppShell();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickDepositingId, setQuickDepositingId] = useState<string | null>(null);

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

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive),
    [accounts],
  );

  const filteredGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return goals;
    return goals.filter((g) => g.name.toLowerCase().includes(q));
  }, [goals, search]);

  const summaryStats = useMemo(() => {
    const totalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
    const totalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);
    const inProgressCount = goals.filter((g) => g.status === 'IN_PROGRESS').length;
    const avgProgress = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
    return { totalSaved, totalTarget, inProgressCount, avgProgress };
  }, [goals]);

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
    setSourceAccountId(g.linkedAccountId || activeAccounts[0]?.id || '');
    setContribAmount('');
    setContribNote('');
    setContribError(null);
  };

  const handleQuickDeposit = async (g: Goal, amount: number) => {
    const defaultSource = g.linkedAccountId || activeAccounts[0]?.id;
    if (!defaultSource) {
      showToast('Tambahkan rekening aktif terlebih dahulu untuk menyetor dana.', 'error');
      return;
    }

    setQuickDepositingId(g.id);
    try {
      await api.goals.contribute(g.id, {
        sourceAccountId: defaultSource,
        amount,
        note: `Setoran cepat ${formatRupiah(amount)}`,
      });
      showToast(`Setoran ${formatRupiah(amount)} ke "${g.name}" berhasil`, 'success');
      fetchData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
      } else {
        showToast('Gagal melakukan setoran cepat', 'error');
      }
    } finally {
      setQuickDepositingId(null);
    }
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
        setContribError('Gagal memproses setoran tabungan.');
      }
    } finally {
      setContribSubmitting(false);
    }
  };

  const handleDelete = async (g: Goal) => {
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

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="h-56 animate-pulse rounded-2xl bg-surface-container" />
          <div className="h-32 animate-pulse rounded-xl bg-surface-container" />
        </div>
        <div className="lg:col-span-8 space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-xl bg-surface-container" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="animate-surface-enter grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Sticky Goals Summary Rail */}
        <aside className="lg:col-span-4 lg:sticky lg:top-32 flex flex-col gap-5 sm:gap-6">
          <section className="rounded-2xl bg-primary-container text-on-primary-container p-5 sm:p-6 border border-primary">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-primary-container/90 block mb-1">
              Total Dana Terkumpul
            </span>
            <p className="font-display text-[28px] sm:text-[34px] lg:text-[38px] leading-tight font-bold tabular-nums text-on-primary-container mb-1 break-words">
              {formatRupiah(summaryStats.totalSaved)}
            </p>
            <p className="text-xs text-on-primary-container/80 mb-6">
              Dari total target {formatRupiah(summaryStats.totalTarget)}
            </p>

            <div className="border-t border-outline/60 pt-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-on-primary-container/80">Target Berjalan</span>
                <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                  {summaryStats.inProgressCount} Target
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-on-primary-container/80">Rata-rata Progres</span>
                <span className="text-[15px] font-semibold tabular-nums text-on-primary-container">
                  {summaryStats.avgProgress}%
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-on-surface">Setoran Cepat</h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Gunakan tombol +500rb atau +1jt pada setiap target untuk mencatat setoran tabungan secara instan.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="transition-state mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Target Baru</span>
            </button>
          </section>
        </aside>

        {/* Right Savings Goals Column */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="border-b border-outline-variant pb-4">
            <h1 className="font-display text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-on-surface">
              Target Tabungan
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Wujudkan rencana finansial Anda secara bertahap dan terukur.
            </p>
          </div>

          {filteredGoals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-lowest p-10 text-center">
              <p className="text-sm text-on-surface-variant mb-4">
                {search.trim()
                  ? 'Tidak ada target tabungan yang cocok dengan pencarian.'
                  : 'Belum ada target tabungan. Mulai buat target pertama Anda.'}
              </p>
              {!search.trim() && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  <span>Buat Target Pertama</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {filteredGoals.map((goal) => {
                const pct = Math.min(100, Math.round(goal.progressPercent));
                const isDepositing = quickDepositingId === goal.id;
                const isActiveGoal = goal.status === 'IN_PROGRESS';

                return (
                  <article
                    key={goal.id}
                    className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 sm:p-6 flex flex-col gap-4"
                  >
                    <header className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-semibold text-on-surface">{goal.name}</h2>
                        <p className="font-mono-code text-xs text-on-surface-variant">
                          Tenggat: {goal.deadline ? formatDateId(goal.deadline) : 'Fleksibel'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          STATUS_BADGE_CLASS[goal.status]
                        }`}
                      >
                        {GOAL_STATUS_LABELS[goal.status]}
                      </span>
                    </header>

                    <div>
                      <div className="flex items-baseline justify-between mb-1.5">
                        <p className="font-display text-xl font-semibold tabular-nums text-on-surface">
                          {formatRupiah(goal.currentAmount)}
                        </p>
                        <span className="font-mono-code text-xs tabular-nums text-secondary">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded bg-surface-container overflow-hidden mb-1.5">
                        <div
                          className="h-full bg-secondary transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs tabular-nums text-on-surface-variant">
                          Target: {formatRupiah(goal.targetAmount)}
                        </span>
                        <span className="text-xs tabular-nums text-on-surface-variant">
                          Kurang: {formatRupiah(Math.max(0, goal.remainingAmount))}
                        </span>
                      </div>
                    </div>

                    <footer className="pt-3 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {isActiveGoal && (
                          <>
                            <button
                              type="button"
                              disabled={isDepositing}
                              onClick={() => handleQuickDeposit(goal, 500_000)}
                              className="transition-state px-2.5 py-1 rounded border border-outline-variant bg-surface-container-low font-mono-code text-xs text-on-surface hover:border-primary disabled:opacity-50"
                            >
                              +500rb
                            </button>
                            <button
                              type="button"
                              disabled={isDepositing}
                              onClick={() => handleQuickDeposit(goal, 1_000_000)}
                              className="transition-state px-2.5 py-1 rounded bg-primary text-on-primary font-mono-code text-xs hover:opacity-90 disabled:opacity-50"
                            >
                              +1jt
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(goal)}
                          title="Edit target"
                          aria-label={`Edit ${goal.name}`}
                          className="transition-state rounded p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(goal)}
                          title="Hapus target"
                          aria-label={`Hapus ${goal.name}`}
                          className="transition-state rounded p-1.5 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isActiveGoal && (
                        <button
                          type="button"
                          onClick={() => openContribute(goal)}
                          className="transition-state inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant text-on-surface text-xs font-semibold hover:bg-surface-container-low"
                        >
                          <PiggyBank className="h-4 w-4" aria-hidden="true" />
                          <span>Setor Dana</span>
                        </button>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-error/30 bg-error-container px-4 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Nama Target
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Dana Darurat 6 Bulan"
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Target Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={targetAmount}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '');
                setTargetAmount(raw ? Number(raw).toLocaleString('id-ID') : '');
              }}
              placeholder="50.000.000"
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm font-semibold tabular-nums text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          {!editingGoal && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Rekening Tertaut (opsional)
              </label>
              <select
                value={linkedAccountId}
                onChange={(e) => setLinkedAccountId(e.target.value)}
                className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">Tidak ada</option>
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Tenggat Waktu (opsional)
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface focus:border-primary focus:outline-none"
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
                className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="IN_PROGRESS">Berjalan</option>
                <option value="COMPLETED">Tercapai</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setGoalModalOpen(false)}>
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
        title={`Setor ke ${contributeGoal?.name ?? ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          {contribError && (
            <div className="rounded-xl border border-error/30 bg-error-container px-4 py-2.5 text-xs font-medium text-on-error-container">
              {contribError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Rekening Sumber
            </label>
            <select
              required
              value={sourceAccountId}
              onChange={(e) => setSourceAccountId(e.target.value)}
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="">Pilih rekening sumber</option>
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
                const raw = e.target.value.replace(/\D/g, '');
                setContribAmount(raw ? Number(raw).toLocaleString('id-ID') : '');
              }}
              placeholder="1.000.000"
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm font-semibold tabular-nums text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
              Catatan (opsional)
            </label>
            <input
              type="text"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
              placeholder="Contoh: Sisihan gaji bulan ini"
              className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setContributeGoal(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={contribSubmitting}>
              {contribSubmitting ? 'Memproses...' : 'Konfirmasi Setoran'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
