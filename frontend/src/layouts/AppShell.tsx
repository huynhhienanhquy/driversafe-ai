import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings2,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';

import { cx } from '../components/ui';
import { useAuthStore } from '../store/auth';

const userLinks = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/profile', label: 'Hồ sơ', icon: UserRound },
  { to: '/app/history', label: 'Lịch sử', icon: History },
];

const adminLinks = [
  { to: '/app/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/app/admin/manage', label: 'Quản trị dữ liệu', icon: Settings2 },
];

const navigationStyles = {
  desktop: {
    menu: 'flex flex-wrap items-center gap-2',
    link: 'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition',
    active: 'border-white/30 bg-white/16 text-white',
    inactive: 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10',
    logout: 'inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-slate-100',
    iconSize: 16,
  },
  mobile: {
    menu: 'grid gap-2',
    link: 'inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition',
    active: 'bg-white/16 text-white',
    inactive: 'text-slate-200 hover:bg-white/10',
    logout: 'mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink',
    iconSize: 18,
  },
};

function ShellNavigation({ links, variant, onNavigate, onLogout }: {
  links: typeof userLinks;
  variant: keyof typeof navigationStyles;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const styles = navigationStyles[variant];
  return (
    <>
      <nav aria-label="Điều hướng chính" className={styles.menu}>
        {links.map(({ to, label, icon: Icon }, index) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            end={index === 0}
            className={({ isActive }) => cx(styles.link, isActive ? styles.active : styles.inactive)}
          >
            <Icon size={styles.iconSize} />
            {label}
          </NavLink>
        ))}
      </nav>
      <button type="button" onClick={() => onLogout()} className={styles.logout}>
        <LogOut size={16} />
        Đăng xuất
      </button>
    </>
  );
}

export function AppShell() {
  const location = useLocation();
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const isAdmin = role === 'admin' || role === 'super_admin';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const links = isAdmin ? adminLinks : userLinks;

  function handleMobileNavigate() {
    setMobileOpen(false);
    document.getElementById('main-content')?.focus();
  }

  return (
    <div className="min-h-screen px-4 py-5 md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <a className="sr-only focus:not-sr-only focus:inline-block focus:p-3 focus:text-ink" href="#main-content">
          Chuyển đến nội dung
        </a>
        <header
          className="card relative overflow-hidden p-4 md:p-5"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && mobileOpen) {
              setMobileOpen(false);
              menuButton.current?.focus();
            }
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.18),transparent_26%),linear-gradient(135deg,#07111f_0%,#10213f_100%)]" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                <Link aria-label="Trang tổng quan DriverSafe AI" to={links[0].to} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[20px] border border-white/10 bg-white/10 text-white shadow-innerGlass backdrop-blur sm:h-14 sm:w-14">
                  <ShieldCheck size={28} />
                </Link>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.34em] text-slate-300">
                    DriverSafe AI
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold text-white sm:text-2xl md:text-3xl">
                    {isAdmin ? 'Trung tâm quản trị hệ thống' : 'Trung tâm giám sát người lái'}
                  </p>
                </div>
              </div>

              <div className="hidden items-center gap-3 lg:flex">
                <ShellNavigation links={links} variant="desktop" onLogout={logout} />
              </div>

              <button
                ref={menuButton}
                type="button"
                onClick={() => setMobileOpen((value) => !value)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white lg:hidden"
                aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation"
              >
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span className="rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5">
                Vai trò: {isAdmin ? 'Quản trị viên' : 'Tài xế'}
              </span>
            </div>

            <div id="mobile-navigation" hidden={!mobileOpen} className="mt-5 rounded-[28px] border border-white/10 bg-white/[0.08] p-4 text-white backdrop-blur lg:hidden">
              <ShellNavigation links={links} variant="mobile" onNavigate={handleMobileNavigate} onLogout={logout} />
            </div>
          </div>
        </header>

        {import.meta.env.VITE_DEMO_MODE === 'true' ? (
          <p className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900">
            Chế độ demo · Vị trí mẫu · Email SOS được lưu trên máy.
          </p>
        ) : null}

        <main id="main-content" tabIndex={-1} className="mt-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
