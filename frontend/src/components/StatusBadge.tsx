import type { ReactNode } from 'react';

import { cx, toneChip, type UiTone } from './ui';

export function StatusBadge({ tone, children }: { tone: UiTone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[tone])}>
      {children}
    </span>
  );
}
