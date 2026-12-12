import { isAxiosError } from 'axios';

import { API_BASE_URL } from '../api/client';

export function getApiErrorMessage(error: unknown, fallback = 'Có lỗi xảy ra.') {
  if (!isAxiosError<{ detail?: unknown }>(error)) return fallback;
  const detail = error.response?.data?.detail;

  if (typeof detail === 'string') {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail.flatMap((entry: unknown) => {
      if (!entry || typeof entry !== 'object' || !('msg' in entry) || typeof entry.msg !== 'string') return [];
      const lastField: unknown = 'loc' in entry && Array.isArray(entry.loc) ? entry.loc[entry.loc.length - 1] : undefined;
      return [typeof lastField === 'string' ? `${lastField}: ${entry.msg}` : entry.msg];
    });
    if (messages.length) return messages.join(' · ');
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return 'Máy chủ phản hồi quá chậm. Vui lòng kiểm tra kết nối và thử lại.';
  }

  if (error.code === 'ERR_NETWORK') {
    return `Không kết nối được tới backend tại ${API_BASE_URL}. Hãy kiểm tra FastAPI đang chạy, địa chỉ API đúng, và frontend origin đã được cho phép trong CORS.`;
  }

  return fallback;
}
