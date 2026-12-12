import type { UiTone } from '../components/ui';

export function toneForEmailStatus(status: string): UiTone {
  switch (status) {
    case 'sent':
    case 'captured': return 'success';
    case 'failed': return 'danger';
    case 'pending': return 'warning';
    default: return 'info';
  }
}

export function parseEventMetadata(meta: string | null | undefined): Record<string, unknown> | null {
  if (!meta) return null;
  try {
    const data: unknown = JSON.parse(meta);
    return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export function translateSosStatus(status: string) {
  switch (status) {
    case 'confirmed': return 'Đã xác nhận';
    case 'sent': return 'Đã gửi';
    case 'captured': return 'Đã lưu email demo';
    case 'failed': return 'Thất bại';
    case 'pending':
    case 'pending_confirmation': return 'Đang xử lý';
    case 'cancelled': return 'Đã hủy';
    default: return status;
  }
}

export function toneForSosStatus(status: string): UiTone {
  switch (status) {
    case 'confirmed':
    case 'sent':
    case 'captured': return 'success';
    case 'pending':
    case 'pending_confirmation': return 'warning';
    case 'failed': return 'danger';
    default: return 'info';
  }
}
