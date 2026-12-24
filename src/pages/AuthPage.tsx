import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Leaf, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { ApiClientError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';

export function AuthPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        showToast('Selamat datang kembali di KasTeduh', 'success');
      } else {
        await register(name.trim(), email.trim(), password);
        showToast('Akun KasTeduh berhasil dibuat', 'success');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Tidak dapat terhubung ke server. Pastikan backend aktif.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface lg:grid lg:grid-cols-12">
      {/* Left Calm Editorial Hero */}
      <div className="hidden flex-col justify-between bg-primary p-10 text-on-primary lg:col-span-5 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container">
            <span className="font-display text-xl">K</span>
          </div>
          <div>
            <span className="font-display block text-2xl leading-none">KasTeduh</span>
            <span className="text-xs text-on-primary/75">Personal Finance Workspace</span>
          </div>
        </div>

        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-container px-3.5 py-1.5 text-xs font-medium text-on-primary-container">
            <Leaf className="h-3.5 w-3.5 text-secondary-container" />
            <span>Tenang melihat angka, mantap mengambil keputusan</span>
          </div>
          <h1 className="font-display text-4xl leading-tight tracking-tight">
            Kelola arus kas, rekening, dan target tabungan tanpa rasa cemas.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-on-primary/80">
            KasTeduh menyatukan catatan pemasukan, pengeluaran, transfer antar rekening, dan progres target tabungan Anda dalam satu ruang kerja yang jernih.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-primary-container/90 p-4">
              <TrendingUp className="mb-2 h-5 w-5 text-secondary-container" />
              <p className="text-sm font-semibold">Arus Kas Jernih</p>
              <p className="mt-1 text-xs text-on-primary/75">
                Pantau rasio tabungan dan pergerakan saldo secara real-time.
              </p>
            </div>
            <div className="rounded-2xl bg-primary-container/90 p-4">
              <ShieldCheck className="mb-2 h-5 w-5 text-secondary-container" />
              <p className="text-sm font-semibold">Target Terukur</p>
              <p className="mt-1 text-xs text-on-primary/75">
                Sisihkan dana langsung dari rekening aktif ke target impian.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-on-primary/60">
          KasTeduh • Terintegrasi dengan Finance Manager API
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex min-h-screen items-center justify-center p-6 lg:col-span-7">
        <div className="animate-surface-enter w-full max-w-md rounded-[20px] border border-outline-variant bg-surface-container-lowest p-7 sm:p-8">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary">
              <span className="font-display text-lg">K</span>
            </div>
            <span className="font-display text-xl text-on-surface">KasTeduh</span>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl text-on-surface">
              {mode === 'login' ? 'Masuk ke KasTeduh' : 'Buat Akun KasTeduh'}
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              {mode === 'login'
                ? 'Masukkan email dan kata sandi Anda untuk melanjutkan.'
                : 'Mulai catat keuangan pribadi dengan lebih tenang.'}
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-surface-container-low p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`transition-state rounded-lg py-2 text-xs font-semibold ${
                mode === 'login'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`transition-state rounded-lg py-2 text-xs font-semibold ${
                mode === 'register'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Bagas Ramadhan"
                  className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-on-surface-variant">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-3.5 pr-10 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'register' && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                  <Sparkles className="h-3 w-3 text-secondary" />
                  Minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka.
                </p>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? 'Memproses...'
                : mode === 'login'
                  ? 'Masuk ke Ruang Kerja'
                  : 'Daftar & Mulai Kelola'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
