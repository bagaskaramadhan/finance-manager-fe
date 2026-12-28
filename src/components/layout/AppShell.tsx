import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Download,
  LayoutDashboard,
  LogOut,
  Moon,
  PiggyBank,
  Plus,
  ReceiptText,
  Search,
  Sun,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { usePwaInstall } from '../../lib/pwa';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', shortLabel: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transaksi', shortLabel: 'Transaksi', icon: ReceiptText, end: false },
  { to: '/accounts', label: 'Rekening', shortLabel: 'Rekening', icon: Wallet, end: false },
  { to: '/goals', label: 'Target Tabungan', shortLabel: 'Target', icon: PiggyBank, end: false },
];

interface AppShellContextValue {
  search: string;
  setSearch: (value: string) => void;
  registerQuickAction: (handler: (() => void) | null) => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error('useAppShell must be used within AppShell');
  }
  return ctx;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = usePwaInstall();
  const location = useLocation();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const quickActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setSearch('');
  }, [location.pathname]);

  const registerQuickAction = useCallback((handler: (() => void) | null) => {
    quickActionRef.current = handler;
  }, []);

  const handlePrimaryAction = () => {
    if (quickActionRef.current) {
      quickActionRef.current();
    } else {
      navigate('/#quick-log-panel');
    }
  };

  const initials = (user?.name ?? 'KT')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const searchPlaceholder =
    location.pathname.startsWith('/accounts')
      ? 'Cari rekening...'
      : location.pathname.startsWith('/goals')
        ? 'Cari target...'
        : 'Cari transaksi...';

  const contextValue = useMemo(
    () => ({ search, setSearch, registerQuickAction }),
    [search, registerQuickAction],
  );

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="min-h-screen flex flex-col bg-surface text-on-surface antialiased">
        {/* Top Dual-Row Sticky Header */}
        <header className="sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            {/* Row 1: Utility Bar */}
            <div className="py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
              <NavLink to="/" className="flex items-center gap-2.5 shrink-0">
                <div
                  className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center font-display text-lg font-bold leading-none"
                  aria-hidden="true"
                >
                  K
                </div>
                <div>
                  <span className="font-display text-base sm:text-lg font-semibold text-on-surface block leading-tight">
                    KasTeduh
                  </span>
                  <span className="text-[11px] sm:text-xs text-on-surface-variant block">
                    Keuangan Pribadi
                  </span>
                </div>
              </NavLink>

              {/* Searchbar: full-width second row on mobile, inline on sm+ */}
              <label className="relative flex items-center order-last w-full sm:order-none sm:w-52 md:w-64 lg:ml-auto">
                <span className="sr-only">{searchPlaceholder}</span>
                <Search
                  className="h-4 w-4 absolute left-3 text-on-surface-variant pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="global-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </label>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                {canInstall && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    title="Install aplikasi KasTeduh"
                    aria-label="Install aplikasi KasTeduh"
                    className="transition-state inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-primary/40 bg-primary-container/20 text-primary text-xs font-semibold hover:bg-primary-container/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">Install</span>
                  </button>
                )}

                <button
                  id="theme-toggle"
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                  title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
                  className="transition-state inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={logout}
                  title="Keluar"
                  aria-label="Keluar dari akun"
                  className="md:hidden transition-state inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>

                <div className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-low">
                  <span
                    className="w-6 h-6 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center text-xs font-semibold"
                    aria-hidden="true"
                  >
                    {initials}
                  </span>
                  <span className="text-[13px] font-medium text-on-surface max-w-[120px] truncate">
                    {user?.name ?? 'Pengguna'}
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    title="Keluar"
                    aria-label="Keluar dari akun"
                    className="transition-state ml-0.5 rounded p-1 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="transition-state inline-flex items-center justify-center gap-1.5 h-9 px-3 sm:px-4 rounded-lg bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden xs:inline sm:inline">Catat</span>
                  <span className="hidden sm:inline">Transaksi</span>
                </button>
              </div>
            </div>

            {/* Row 2: Tab Subnav (Tablet & Desktop) */}
            <nav
              aria-label="Navigasi utama"
              className="hidden sm:flex items-center gap-6 border-t border-outline-variant overflow-x-auto no-scrollbar"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `transition-state inline-flex items-center gap-1.5 py-2.5 border-b-2 whitespace-nowrap text-sm ${
                        isActive
                          ? 'border-primary text-primary font-semibold'
                          : 'border-transparent text-on-surface-variant hover:text-on-surface font-medium'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Split Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 sm:py-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi bawah"
          className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-outline-variant bg-surface-container-lowest/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-4 h-16">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `transition-state flex flex-col items-center justify-center gap-1 text-[11px] ${
                      isActive
                        ? 'text-primary font-semibold'
                        : 'text-on-surface-variant font-medium'
                    }`
                  }
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{item.shortLabel}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </AppShellContext.Provider>
  );
}
