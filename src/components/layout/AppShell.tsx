import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transaksi', icon: ArrowLeftRight, end: false },
  { to: '/accounts', label: 'Rekening', icon: Wallet, end: false },
  { to: '/goals', label: 'Target Tabungan', icon: PiggyBank, end: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.name ?? 'KT')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div>
        <div className="mb-8 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary">
              <span className="font-display text-lg leading-none">K</span>
            </div>
            <div>
              <span className="font-display block text-xl leading-none tracking-tight text-on-surface">
                KasTeduh
              </span>
              <span className="text-[11px] font-medium text-on-surface-variant">
                Keuangan Pribadi
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `transition-state flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-secondary-container text-on-secondary-container font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-outline-variant pt-4">
        <button
          type="button"
          onClick={toggleTheme}
          className="transition-state flex w-full items-center justify-between rounded-full px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </span>
        </button>

        <div className="flex items-center gap-2.5 rounded-2xl bg-surface-container-lowest p-2.5 border border-outline-variant">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage-tint text-xs font-semibold text-on-sage-tint">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-on-surface">
              {user?.name ?? 'Pengguna'}
            </p>
            <p className="truncate text-[11px] text-on-surface-variant">
              {user?.email ?? ''}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar dari akun"
            className="transition-state rounded-full p-1.5 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface lg:flex">
      {/* Persistent 220px Desktop Sidebar */}
      <aside className="hidden w-[220px] shrink-0 border-r border-outline-variant bg-surface-container-low lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-on-primary">
            <span className="font-display text-base leading-none">K</span>
          </div>
          <span className="font-display text-lg text-on-surface">KasTeduh</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-full p-2 text-on-surface hover:bg-surface-container"
          aria-label="Buka menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[240px] bg-surface-container-low shadow-popover">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 p-5 sm:p-6">
        <div className="mx-auto max-w-[1320px]">{children}</div>
      </main>
    </div>
  );
}
