import { MoonStar, SunMedium } from 'lucide-react';

import { useTheme } from '../theme/ThemeProvider';

export function ThemeToggle() {
  const { isNight, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isNight}
      aria-label="Chế độ ban đêm"
      title={isNight ? 'Chuyển sang chế độ ban ngày' : 'Chuyển sang chế độ ban đêm'}
      className="theme-toggle fixed z-[70] inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-full border border-white/70 bg-white/82 px-3 py-3 text-sm font-semibold text-ink shadow-lift backdrop-blur-xl transition hover:-translate-y-0.5 sm:px-4"
    >
      {isNight ? <SunMedium size={18} /> : <MoonStar size={18} />}
      <span className="hidden sm:inline" aria-hidden="true">{isNight ? 'Chế độ ngày' : 'Chế độ ban đêm'}</span>
    </button>
  );
}
