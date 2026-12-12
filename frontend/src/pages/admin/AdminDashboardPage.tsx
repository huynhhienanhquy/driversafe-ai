import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BellRing,
  ShieldAlert,
  UsersRound,
} from 'lucide-react';

import { apiClient } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { EventTable, type EventTableColumn } from '../../components/EventTable';
import { MiniTrendChart } from '../../components/MiniTrendChart';
import { StatCard } from '../../components/StatCard';
import { StatusDonutChart } from '../../components/StatusDonutChart';
import { cx, toneChip, type UiTone } from '../../components/ui';
import { getApiErrorMessage } from '../../utils/apiError';
import { calendarDate, formatEventTime } from '../../utils/eventDate';
import { toneForSosStatus, translateSosStatus } from '../../utils/events';

interface Summary {
  total_users: number;
  total_admins: number;
  total_drowsiness_events: number;
  total_sos_events: number;
  email_success_rate: number;
  system_error_count: number;
}

interface SosLog {
  id: number;
  event_time: string;
  status: string;
  trigger_type: string;
  address?: string | null;
}

interface AuditLog {
  id: number;
  created_at: string;
  action: string;
  entity_type: string;
  entity_id: string | number;
}

interface DrowsinessLog {
  id: number;
  event_time: string;
  drowsiness_level: number;
}

interface TableRow {
  id: number;
  time: string;
  primary: string;
  secondary: string;
  status: string;
  tone: UiTone;
}

const emptyRows: never[] = [];

function buildTrendValues(drowsinessLogs: DrowsinessLog[]) {
  const now = new Date();
  const keys = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - (6 - index));
    return calendarDate(date);
  });
  const counts = new Map(keys.map((key) => [key, 0]));
  for (const log of drowsinessLogs) {
    const key = calendarDate(log.event_time);
    const count = counts.get(key);
    if (count !== undefined) counts.set(key, count + 1);
  }
  const values = Array.from(counts.values());
  const labels = keys.map((key) => key.slice(5));
  return {
    values,
    labels,
  };
}

export function AdminDashboardPage() {
  const summaryQuery = useQuery({
    queryKey: ['admin-summary'],
    queryFn: async ({ signal }) => (await apiClient.get<Summary>('/admin/dashboard/summary', { signal })).data,
  });

  const sosQuery = useQuery({
    queryKey: ['admin-sos-events'],
    queryFn: async ({ signal }) => (await apiClient.get<SosLog[]>('/admin/sos-events', { signal })).data,
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async ({ signal }) => (await apiClient.get<AuditLog[]>('/admin/audit-logs', { signal })).data,
  });

  const drowsinessQuery = useQuery({
    queryKey: ['admin-drowsiness-events'],
    queryFn: async ({ signal }) => (await apiClient.get<DrowsinessLog[]>('/admin/drowsiness-events', { signal })).data,
  });

  const summary = summaryQuery.data;
  const sosRows = sosQuery.data ?? emptyRows;
  const auditRows = auditQuery.data ?? emptyRows;
  const drowsinessRows = drowsinessQuery.data ?? emptyRows;

  const sosTableRows = useMemo<TableRow[]>(
    () =>
      sosRows.slice(0, 6).map((item) => ({
        id: item.id,
        time: formatEventTime(item.event_time),
        primary: item.trigger_type === 'hand_gesture' ? 'SOS tay' : 'SOS nút bấm',
        secondary: item.address ?? 'Không rõ vị trí',
        status: translateSosStatus(item.status),
        tone: toneForSosStatus(item.status),
      })),
    [sosRows],
  );

  const auditTableRows = useMemo<TableRow[]>(
    () =>
      auditRows.slice(0, 6).map((item) => ({
        id: item.id,
        time: formatEventTime(item.created_at),
        primary: item.action,
        secondary: `${item.entity_type} #${item.entity_id}`,
        status: 'Audit log',
        tone: 'info',
      })),
    [auditRows],
  );

  const sosColumns: Array<EventTableColumn<TableRow>> = [
    { key: 'time', header: 'Thời gian', render: (row) => row.time },
    {
      key: 'primary',
      header: 'Sự kiện',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.primary}</div>
          <div className="mt-1 text-xs text-slate-500">{row.secondary}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[row.tone])}>
          {row.status}
        </span>
      ),
    },
  ];

  const auditColumns: Array<EventTableColumn<TableRow>> = [
    { key: 'time', header: 'Thời gian', render: (row) => row.time },
    {
      key: 'primary',
      header: 'Thao tác',
      render: (row) => (
        <div>
          <div className="font-semibold uppercase text-ink">{row.primary}</div>
          <div className="mt-1 text-xs text-slate-500">{row.secondary}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Loại log',
      render: (row) => (
        <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[row.tone])}>
          {row.status}
        </span>
      ),
    },
  ];

  const alertTrend = buildTrendValues(drowsinessRows);
  const sosStatusSegments = useMemo(() => {
    const counters = {
      success: 0,
      warning: 0,
      danger: 0,
      captured: 0,
      cancelled: 0,
    };

    sosRows.forEach((item) => {
      if (item.status === 'captured') {
        counters.captured += 1;
        return;
      }
      if (item.status === 'cancelled') {
        counters.cancelled += 1;
        return;
      }
      const tone = toneForSosStatus(item.status);
      if (tone === 'success') counters.success += 1;
      if (tone === 'warning') counters.warning += 1;
      if (tone === 'danger') counters.danger += 1;
    });

    return [
      { label: 'Đã gửi / xác nhận', value: counters.success, tone: 'success' as const },
      { label: 'Đang xử lý', value: counters.warning, tone: 'warning' as const },
      { label: 'Thất bại', value: counters.danger, tone: 'danger' as const },
      { label: 'Đã hủy', value: counters.cancelled, tone: 'info' as const },
      ...(counters.captured ? [{ label: 'Đã lưu email demo', value: counters.captured, tone: 'success' as const }] : []),
    ];
  }, [sosRows]);

  const overviewQueries = [summaryQuery, drowsinessQuery];
  const failed = overviewQueries.filter((query) => query.isError);

  return (
    <div className="space-y-6">
      {overviewQueries.some((query) => query.isPending) &&
        <p className="card p-5 text-slate-600" role="status">Đang tải dữ liệu tổng quan…</p>}
      {failed.length > 0 && (
        <div className="space-y-3">
          <AlertBanner level="warning" title="Không tải được một phần dữ liệu quản trị"
            description={getApiErrorMessage(failed[0].error, 'Kiểm tra kết nối và thử lại.')} />
          <button type="button" className="ghost-btn" onClick={() => failed.forEach((query) => void query.refetch())}>Thử lại</button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Người dùng"
          value={summary?.total_users ?? '—'}
          hint={`Quản trị viên đang hoạt động: ${summary?.total_admins ?? '—'}`}
          icon={UsersRound}
          tone="info"
          trend="Theo dõi tăng trưởng tài khoản"
        />
        <StatCard
          title="Cảnh báo buồn ngủ"
          value={summary?.total_drowsiness_events ?? '—'}
          hint="Tổng số sự kiện buồn ngủ đã được hệ thống ghi nhận."
          icon={AlertTriangle}
          tone="warning"
          trend="Realtime event tracking"
        />
        <StatCard
          title="Sự kiện SOS"
          value={summary?.total_sos_events ?? '—'}
          hint={summary ? `Tỷ lệ gửi email thật ${summary.email_success_rate.toFixed(1)}%` : 'Tỷ lệ gửi email thật —'}
          icon={BellRing}
          tone="danger"
          trend="Khẩn cấp được ưu tiên xử lý"
        />
        <StatCard
          title="Lỗi hệ thống"
          value={summary?.system_error_count ?? '—'}
          hint="Nhật ký hệ thống mức lỗi hoặc nghiêm trọng cần theo dõi."
          icon={ShieldAlert}
          tone={!summary ? 'neutral' : summary.system_error_count > 0 ? 'warning' : 'success'}
          trend={!summary ? undefined : summary.system_error_count > 0 ? 'Cần rà soát vận hành' : 'Ổn định'}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <EventTable
          title="Sự kiện SOS mới nhất"
          subtitle="Các kích hoạt SOS gần đây để giám sát phản hồi và trạng thái xử lý."
          rows={sosTableRows}
          query={sosQuery}
          columns={sosColumns}
          rowKey={(row) => row.id}
        />
        <EventTable
          title="Nhật ký kiểm tra"
          subtitle="Lưu vết thao tác quản trị, chỉnh cấu hình và các hành động nhạy cảm."
          rows={auditTableRows}
          query={auditQuery}
          columns={auditColumns}
          rowKey={(row) => row.id}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {drowsinessQuery.data && <MiniTrendChart
          title="Cảnh báo buồn ngủ theo ngày"
          subtitle="Thống kê từ tối đa 100 bản ghi cảnh báo mới nhất."
          values={alertTrend.values}
          labels={alertTrend.labels}
          tone="warning"
        />}
        {sosQuery.data && <StatusDonutChart
          title="Trạng thái SOS"
          subtitle="Phân bổ sự kiện SOS theo tình trạng đã gửi, đang xử lý hoặc thất bại."
          segments={sosStatusSegments}
        />}
      </div>
    </div>
  );
}
