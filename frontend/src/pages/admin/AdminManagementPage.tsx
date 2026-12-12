import { type FormEvent, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Building2,
  ChevronRight,
  FileClock,
  Gauge,
  MailOpen,
  Settings2,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';

import { apiClient } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { EventTable, type EventTableColumn } from '../../components/EventTable';
import { cx, toneChip, type UiTone } from '../../components/ui';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatEventTime } from '../../utils/eventDate';
import { useAsyncAction } from '../../utils/useAsyncAction';
import { validPhone } from '../../utils/userValidation';

const tabOptions = [
  { key: 'users', label: 'Người dùng', hint: 'Tài khoản và quyền', icon: UsersRound },
  { key: 'settings', label: 'Cấu hình AI', hint: 'Ngưỡng và SOS', icon: Gauge },
  { key: 'agencies', label: 'Cơ quan', hint: 'Cơ quan tiếp nhận', icon: Building2 },
  { key: 'emails', label: 'Email', hint: 'Nhật ký gửi mail', icon: MailOpen },
  { key: 'logs', label: 'Nhật ký', hint: 'Audit và system', icon: FileClock },
] as const;

type AdminTab = (typeof tabOptions)[number]['key'];

interface AdminUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  vehicle_info: string | null;
  cccd_masked: string;
  is_admin: boolean;
  is_active: boolean;
}

interface UserDraft {
  full_name: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  vehicle_info: string;
  is_admin: boolean;
  is_active: boolean;
}

interface AgencyRecord {
  id: number;
  region_code: string;
  region_name: string;
  agency_name: string;
  email: string;
  phone: string;
  lat_min: number | null;
  lat_max: number | null;
  lon_min: number | null;
  lon_max: number | null;
  is_default: boolean;
  is_active: boolean;
}

interface AgencyDraft {
  region_code: string;
  address: string;
  agency_name: string;
  email: string;
  phone: string;
  latitude: string;
  longitude: string;
  is_default: boolean;
  is_active: boolean;
}

interface SettingsRecord {
  ear_threshold: number;
  mar_threshold: number;
  head_pose_threshold: number;
  eye_closed_frames_threshold: number;
  yawn_frames_threshold: number;
  head_nod_frames_threshold: number;
  sos_hold_seconds: number;
  sound_enabled: boolean;
  auto_send_enabled: boolean;
  email_retry_limit: number;
}

interface EmailLogRecord {
  id: number;
  recipient_email: string;
  subject: string;
  status: string;
  created_at: string;
  sent_at?: string | null;
  retry_count: number;
  error_message?: string | null;
  body_preview?: string;
}

interface DrowsinessLogRecord {
  id: number;
  event_time: string;
  drowsiness_level: number;
}

interface SosLogRecord {
  id: number;
  event_time: string;
  status: string;
  trigger_type: string;
  address?: string | null;
}

interface AuditLogRecord {
  id: number;
  created_at: string;
  action: string;
  entity_type: string;
  entity_id: string | number;
}

interface SystemLogRecord {
  id: number;
  service_name: string;
  log_level: string;
  message: string;
  created_at?: string;
}

const emptyRows: never[] = [];

const emptyAgencyForm: AgencyDraft = {
  region_code: '',
  address: '',
  agency_name: '',
  email: '',
  phone: '',
  latitude: '',
  longitude: '',
  is_default: false,
  is_active: true,
};

const sliderFields: Array<{
  key: keyof Pick<
    SettingsRecord,
    | 'ear_threshold'
    | 'mar_threshold'
    | 'head_pose_threshold'
    | 'eye_closed_frames_threshold'
    | 'yawn_frames_threshold'
    | 'head_nod_frames_threshold'
    | 'sos_hold_seconds'
    | 'email_retry_limit'
  >;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
}> = [
  {
    key: 'ear_threshold',
    label: 'EAR',
    description: 'Ngưỡng phát hiện nhắm mắt kéo dài.',
    min: 0.1,
    max: 0.4,
    step: 0.01,
  },
  {
    key: 'mar_threshold',
    label: 'MAR',
    description: 'Ngưỡng nhận diện ngáp hoặc mở miệng bất thường.',
    min: 0.3,
    max: 1,
    step: 0.01,
  },
  {
    key: 'head_pose_threshold',
    label: 'Tư thế đầu',
    description: 'Độ lệch đầu tính theo độ.',
    min: 5,
    max: 35,
    step: 1,
  },
  {
    key: 'eye_closed_frames_threshold',
    label: 'Số khung nhắm mắt',
    description: 'Số frame liên tục để xác nhận nhắm mắt kéo dài.',
    min: 3,
    max: 30,
    step: 1,
  },
  {
    key: 'yawn_frames_threshold',
    label: 'Số khung ngáp',
    description: 'Số frame đủ để xác nhận một chu kỳ ngáp.',
    min: 2,
    max: 20,
    step: 1,
  },
  {
    key: 'head_nod_frames_threshold',
    label: 'Số khung gật đầu',
    description: 'Số frame liên tục để cảnh báo gật gù.',
    min: 2,
    max: 20,
    step: 1,
  },
  {
    key: 'sos_hold_seconds',
    label: 'Số giây giữ SOS',
    description: 'Thời gian duy trì tín hiệu tay để kích hoạt SOS.',
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: 'email_retry_limit',
    label: 'Retry email',
    description: 'Số lần gửi lại email khi thất bại.',
    min: 0,
    max: 10,
    step: 1,
  },
];

function statusToneFromBool(isActive: boolean): UiTone {
  return isActive ? 'success' : 'danger';
}

function toneForEmailStatus(status: string): UiTone {
  switch (status) {
    case 'sent':
    case 'captured':
      return 'success';
    case 'failed':
      return 'danger';
    case 'pending':
      return 'warning';
    default:
      return 'info';
  }
}

function displayDeliveryStatus(status: string) {
  return status === 'captured' ? 'Đã lưu email demo' : status;
}

function toneForSystemLevel(level: string): UiTone {
  switch (level.toUpperCase()) {
    case 'ERROR':
    case 'CRITICAL':
      return 'danger';
    case 'WARNING':
      return 'warning';
    case 'INFO':
      return 'info';
    default:
      return 'neutral';
  }
}

function toAgencyDraft(agency: AgencyRecord): AgencyDraft {
  const latitude = agency.lat_min ?? agency.lat_max;
  const longitude = agency.lon_min ?? agency.lon_max;
  return {
    region_code: agency.region_code,
    address: agency.region_name,
    agency_name: agency.agency_name,
    email: agency.email,
    phone: agency.phone,
    latitude: latitude === null ? '' : String(latitude),
    longitude: longitude === null ? '' : String(longitude),
    is_default: agency.is_default,
    is_active: agency.is_active,
  };
}

function coordinates(draft: AgencyDraft, existing?: AgencyRecord) {
  const saved = existing && toAgencyDraft(existing);
  if (saved?.latitude === draft.latitude && saved.longitude === draft.longitude) return {};

  const lat = draft.latitude.trim();
  const lon = draft.longitude.trim();
  const latitude = lat ? Number(lat) : null;
  const longitude = lon ? Number(lon) : null;
  if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || Math.abs(longitude) > 180))) {
    throw new Error('Nhập cả vĩ độ (−90 đến 90) và kinh độ (−180 đến 180), hoặc để trống cả hai.');
  }

  return {
    ...(saved?.latitude !== draft.latitude ? { lat_min: latitude, lat_max: latitude } : {}),
    ...(saved?.longitude !== draft.longitude ? { lon_min: longitude, lon_max: longitude } : {}),
  };
}

function agencyFields(draft: AgencyDraft) {
  const region_name = draft.address.trim();
  const agency_name = draft.agency_name.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim();
  if (!region_name || !agency_name || !email || !phone) {
    throw new Error('Vui lòng nhập khu vực, tên cơ quan, email và số điện thoại.');
  }
  return { region_name, agency_name, email, phone, is_default: draft.is_default, is_active: draft.is_active };
}

function toUserDraft(user: AdminUser): UserDraft {
  const { full_name, phone, emergency_contact_name, emergency_contact_phone, vehicle_info, is_admin, is_active } = user;
  return { full_name, phone, emergency_contact_name, emergency_contact_phone, vehicle_info: vehicle_info ?? '', is_admin, is_active };
}

function LogGroup({
  title,
  subtitle,
  empty,
  children,
}: {
  title: string;
  subtitle: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <section className="card p-5">
      <div>
        <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      <div className="mt-5 space-y-3">{empty ? <p className="text-sm text-slate-500">Chưa có bản ghi.</p> : children}</div>
    </section>
  );
}

export function AdminManagementPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = tabOptions.find(({ key }) => key === searchParams.get('tab'))?.key ?? 'users';
  const action = useAsyncAction();

  function setActiveTab(tab: AdminTab) {
    const params = new URLSearchParams(searchParams);
    if (tab === 'users') params.delete('tab');
    else params.set('tab', tab);
    setSearchParams(params);
    setMessage(null);
  }
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedAgencyId, setSelectedAgencyId] = useState<number | null>(null);
  const [selectedEmailId, setSelectedEmailId] = useState<number | null>(null);
  const [agencyForm, setAgencyForm] = useState<AgencyDraft>(emptyAgencyForm);
  const [userDrafts, setUserDrafts] = useState<Record<number, UserDraft>>({});
  const [agencyDrafts, setAgencyDrafts] = useState<Record<number, AgencyDraft>>({});
  const [settingsEdits, setSettingsDraft] = useState<SettingsRecord | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: async ({ signal }) => (await apiClient.get<AdminUser[]>('/admin/users', { signal })).data,
    enabled: activeTab === 'users',
  });
  const agenciesQuery = useQuery({
    queryKey: ['admin-agencies'],
    queryFn: async ({ signal }) => (await apiClient.get<AgencyRecord[]>('/admin/agencies', { signal })).data,
    enabled: activeTab === 'agencies',
  });
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async ({ signal }) => (await apiClient.get<SettingsRecord>('/admin/settings', { signal })).data,
    enabled: activeTab === 'settings',
  });
  const emailLogsQuery = useQuery({
    queryKey: ['admin-email-logs'],
    queryFn: async ({ signal }) => (await apiClient.get<EmailLogRecord[]>('/admin/email-logs', { signal })).data,
    enabled: activeTab === 'emails',
  });
  const drowsinessLogsQuery = useQuery({
    queryKey: ['admin-drowsiness-events'],
    queryFn: async ({ signal }) => (await apiClient.get<DrowsinessLogRecord[]>('/admin/drowsiness-events', { signal })).data,
    enabled: activeTab === 'logs',
  });
  const sosLogsQuery = useQuery({
    queryKey: ['admin-sos-events'],
    queryFn: async ({ signal }) => (await apiClient.get<SosLogRecord[]>('/admin/sos-events', { signal })).data,
    enabled: activeTab === 'logs',
  });
  const auditLogsQuery = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async ({ signal }) => (await apiClient.get<AuditLogRecord[]>('/admin/audit-logs', { signal })).data,
    enabled: activeTab === 'logs',
  });
  const systemLogsQuery = useQuery({
    queryKey: ['admin-system-logs'],
    queryFn: async ({ signal }) => (await apiClient.get<SystemLogRecord[]>('/admin/system-logs', { signal })).data,
    enabled: activeTab === 'logs',
  });

  const users = usersQuery.data ?? emptyRows;
  const agencies = agenciesQuery.data ?? emptyRows;
  const emailLogs = emailLogsQuery.data ?? emptyRows;
  const drowsinessLogs = drowsinessLogsQuery.data ?? emptyRows;
  const sosLogs = sosLogsQuery.data ?? emptyRows;
  const auditLogs = auditLogsQuery.data ?? emptyRows;
  const systemLogs = systemLogsQuery.data ?? emptyRows;

  const settingsDraft = settingsEdits ?? settingsQuery.data;
  const selectedUser = users.find((user) => user.id === selectedUserId) ?? users[0];
  const selectedAgency = agencies.find((agency) => agency.id === selectedAgencyId) ?? agencies[0];
  const selectedEmail = emailLogs.find((log) => log.id === selectedEmailId) ?? emailLogs[0];
  const userDraft = selectedUser && (userDrafts[selectedUser.id] ?? toUserDraft(selectedUser));
  const agencyDraft = selectedAgency && (agencyDrafts[selectedAgency.id] ?? toAgencyDraft(selectedAgency));

  function setSuccess(messageText: string) {
    setMessageType('success');
    setMessage(messageText);
  }

  function setError(error: unknown, fallback: string) {
    setMessageType('error');
    setMessage(getApiErrorMessage(error, fallback));
  }

  function updateUserDraft<K extends keyof UserDraft>(userId: number, key: K, value: UserDraft[K]) {
    if (!userDraft) return;
    setUserDrafts((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] ?? userDraft),
        [key]: value,
      },
    }));
  }

  function updateAgencyDraft<K extends keyof AgencyDraft>(
    agencyId: number,
    key: K,
    value: AgencyDraft[K],
  ) {
    if (!agencyDraft) return;
    setAgencyDrafts((prev) => ({
      ...prev,
      [agencyId]: {
        ...(prev[agencyId] ?? agencyDraft),
        [key]: value,
      },
    }));
  }

  function mutate(run: () => Promise<void>, fallback: string) {
    void action.run(async () => {
      setMessage(null);
      try {
        await run();
        void queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      } catch (error: unknown) {
        setError(error, error instanceof Error && error.name === 'Error' ? error.message : fallback);
      }
    });
  }

  function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUser || !userDraft) return;
    const userId = selectedUser.id;
    mutate(async () => {
      const full_name = userDraft.full_name.trim();
      const emergency_contact_name = userDraft.emergency_contact_name.trim();
      if (!full_name || !emergency_contact_name || !validPhone(userDraft.phone) || !validPhone(userDraft.emergency_contact_phone)) {
        throw new Error('Vui lòng nhập họ tên, người liên hệ khẩn cấp và số điện thoại hợp lệ.');
      }
      const { data } = await apiClient.put<AdminUser>(`/admin/users/${userId}`, { ...userDraft, full_name, emergency_contact_name });
      await queryClient.cancelQueries({ queryKey: ['admin-users'] });
      queryClient.setQueryData<AdminUser[]>(['admin-users'], (rows) => rows?.map((row) => row.id === userId ? data : row));
      setUserDrafts((drafts) => {
        const next = { ...drafts };
        delete next[userId];
        return next;
      });
      setSuccess('Đã lưu thông tin người dùng.');
    }, 'Không lưu được thông tin người dùng.');
  }

  function toggleUserStatus(user: AdminUser) {
    const is_active = !user.is_active;
    mutate(async () => {
      await apiClient.patch(`/admin/users/${user.id}/status`, undefined, { params: { is_active } });
      await queryClient.cancelQueries({ queryKey: ['admin-users'] });
      queryClient.setQueryData<AdminUser[]>(['admin-users'], (rows) =>
        rows?.map((row) => row.id === user.id ? { ...row, is_active } : row));
      setUserDrafts((prev) => prev[user.id] ? { ...prev, [user.id]: { ...prev[user.id], is_active } } : prev);
      void queryClient.invalidateQueries({ queryKey: ['admin-summary'] });
      setSuccess('Đã cập nhật trạng thái người dùng.');
    }, 'Không cập nhật được trạng thái người dùng.');
  }

  function saveSettings() {
    if (!settingsDraft) return;
    mutate(async () => {
      const payload: SettingsRecord = {
        ear_threshold: settingsDraft.ear_threshold,
        mar_threshold: settingsDraft.mar_threshold,
        head_pose_threshold: settingsDraft.head_pose_threshold,
        eye_closed_frames_threshold: settingsDraft.eye_closed_frames_threshold,
        yawn_frames_threshold: settingsDraft.yawn_frames_threshold,
        head_nod_frames_threshold: settingsDraft.head_nod_frames_threshold,
        sos_hold_seconds: settingsDraft.sos_hold_seconds,
        sound_enabled: settingsDraft.sound_enabled,
        auto_send_enabled: settingsDraft.auto_send_enabled,
        email_retry_limit: settingsDraft.email_retry_limit,
      };
      for (const field of sliderFields) {
        const value = payload[field.key];
        if (!Number.isFinite(value) || value < field.min || value > field.max ||
            (field.step === 1 && !Number.isInteger(value))) {
          throw new Error(`${field.label} phải nằm trong khoảng ${field.min}–${field.max}, bước ${field.step}.`);
        }
      }
      const { data } = await apiClient.put<SettingsRecord>('/admin/settings', payload);
      await queryClient.cancelQueries({ queryKey: ['admin-settings'] });
      queryClient.setQueryData(['admin-settings'], data);
      setSettingsDraft(null);
      setSuccess('Đã cập nhật cấu hình hệ thống.');
    }, 'Không lưu được cấu hình AI.');
  }

  function submitAgency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutate(async () => {
      const region_code = agencyForm.region_code.trim();
      if (!region_code) throw new Error('Vui lòng nhập mã khu vực.');
      await apiClient.post('/admin/agencies', { region_code, ...agencyFields(agencyForm), ...coordinates(agencyForm) });
      setAgencyForm(emptyAgencyForm);
      await queryClient.invalidateQueries({ queryKey: ['admin-agencies'] });
      setSuccess('Đã tạo cơ quan tiếp nhận mới.');
    }, 'Không tạo được cơ quan tiếp nhận.');
  }

  function saveAgency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAgency || !agencyDraft) return;
    const agencyId = selectedAgency.id;
    mutate(async () => {
      await apiClient.put(`/admin/agencies/${agencyId}`, { ...agencyFields(agencyDraft), ...coordinates(agencyDraft, selectedAgency) });
      await queryClient.invalidateQueries({ queryKey: ['admin-agencies'] });
      setAgencyDrafts((drafts) => {
        const next = { ...drafts };
        delete next[agencyId];
        return next;
      });
      setSuccess('Đã cập nhật cơ quan tiếp nhận.');
    }, 'Không lưu được cơ quan tiếp nhận.');
  }

  function removeAgency(agency: AgencyRecord) {
    if (!window.confirm(`Xóa cơ quan “${agency.agency_name}”?`)) return;
    mutate(async () => {
      await apiClient.delete(`/admin/agencies/${agency.id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-agencies'] });
      setSelectedAgencyId((current) => current === agency.id ? null : current);
      setSuccess('Đã xóa cơ quan tiếp nhận.');
    }, 'Không xóa được cơ quan tiếp nhận.');
  }

  function retryEmail(logId: number) {
    mutate(async () => {
      const { data } = await apiClient.post<EmailLogRecord>(`/admin/email-logs/${logId}/retry`);
      await queryClient.invalidateQueries({ queryKey: ['admin-email-logs'] });
      setSelectedEmailId(data.id);
      if (data.status === 'failed') {
        setError(new Error(data.error_message ?? 'Gửi lại email thất bại.'), 'Gửi lại email thất bại.');
      } else {
        setSuccess(data.status === 'captured' ? 'Đã lưu bản gửi lại vào hộp thư demo.' : 'Đã gửi lại email.');
      }
    }, 'Không gửi lại được email.');
  }

  const userColumns: Array<EventTableColumn<AdminUser>> = [
    {
      key: 'user',
      header: 'Người dùng',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.full_name}</div>
          <div className="mt-1 text-xs text-slate-500">{row.email}</div>
        </div>
      ),
    },
    {
      key: 'cccd',
      header: 'CCCD',
      render: (row) => row.cccd_masked,
    },
    {
      key: 'role',
      header: 'Quyền',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[row.is_admin ? 'info' : 'neutral'])}>
            {row.is_admin ? 'Admin' : 'User'}
          </span>
          <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[statusToneFromBool(row.is_active)])}>
            {row.is_active ? 'Hoạt động' : 'Bị khóa'}
          </span>
        </div>
      ),
    },
  ];

  const agencyColumns: Array<EventTableColumn<AgencyRecord>> = [
    {
      key: 'agency',
      header: 'Cơ quan',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.agency_name}</div>
          <div className="mt-1 text-xs text-slate-500">{row.region_name}</div>
        </div>
      ),
    },
    { key: 'contact', header: 'Liên hệ', render: (row) => `${row.email} | ${row.phone}` },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[row.is_default ? 'warning' : 'neutral'])}>
            {row.is_default ? 'Mặc định' : row.region_code}
          </span>
          <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[statusToneFromBool(row.is_active)])}>
            {row.is_active ? 'Đang hoạt động' : 'Tạm khóa'}
          </span>
        </div>
      ),
    },
  ];

  const emailColumns: Array<EventTableColumn<EmailLogRecord>> = [
    {
      key: 'recipient',
      header: 'Người nhận',
      render: (row) => (
        <div>
          <div className="font-semibold text-ink">{row.recipient_email}</div>
          <div className="mt-1 text-xs text-slate-500">
            {formatEventTime(row.created_at)}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Loại email',
      render: (row) => row.subject,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => (
        <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[toneForEmailStatus(row.status)])}>
          {displayDeliveryStatus(row.status)}
        </span>
      ),
    },
  ];

  const logQueries = [drowsinessLogsQuery, sosLogsQuery, auditLogsQuery, systemLogsQuery];
  const failedLogs = logQueries.filter((query) => query.isError);

  return (
    <div className="space-y-6">
      {message ? (
        <AlertBanner
          level={messageType === 'error' ? 'danger' : 'success'}
          title={messageType === 'error' ? 'Thao tác chưa thành công' : 'Đã cập nhật dữ liệu'}
          description={message}
        />
      ) : null}
      <section className="card p-4">
        <nav aria-label="Mục quản trị" className="flex flex-wrap gap-3">
          {tabOptions.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={cx(
                  'min-w-0 flex-[1_1_10rem] rounded-[24px] border px-4 py-4 text-left transition',
                  isActive
                    ? 'border-ink bg-ink text-white shadow-panel'
                    : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white',
                )}
              >
                <div className="flex items-center gap-3">
                  <tab.icon size={18} />
                  <div>
                    <div className="text-sm font-semibold">{tab.label}</div>
                    <div className={cx('mt-1 text-xs', isActive ? 'text-slate-200' : 'text-slate-500')}>
                      {tab.hint}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </nav>
      </section>

      {activeTab === 'users' ? (
        <div className="grid gap-6 xl:grid-cols-[1.12fr_0.88fr]">
          <EventTable
            title="Danh sách người dùng"
            subtitle="Bảng tài khoản giúp quản trị nhanh vai trò, trạng thái và thông tin liên hệ."
            rows={users}
            query={usersQuery}
            columns={userColumns}
            rowKey={(row) => row.id}
            renderAction={(row) => (
              <button
                type="button"
                onClick={() => setSelectedUserId(row.id)}
                className="ghost-btn rounded-2xl px-4 py-2 text-sm"
              >
                Chỉnh sửa
              </button>
            )}
          />

          <section className="card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                <UsersRound size={20} />
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">Chi tiết người dùng</h2>
                <p className="text-sm text-slate-500">Chỉnh hồ sơ, cấp quyền admin và khóa/mở khóa nhanh.</p>
              </div>
            </div>

            {selectedUser && userDraft ? (
              <form onSubmit={saveUser} className="mt-6 space-y-5">
                <fieldset disabled={action.pending} className="min-w-0 space-y-5">
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-lg font-semibold text-ink">{selectedUser.full_name}</div>
                  <div className="mt-1 text-sm text-slate-500">
                    {selectedUser.email} | CCCD {selectedUser.cccd_masked}
                  </div>
                </div>

                <div className="grid gap-4">
                  <div>
                    <label className="label-shell" htmlFor="admin-user-full-name">Họ tên</label>
                    <input id="admin-user-full-name" required name="admin-user-full-name" className="input-shell" value={userDraft.full_name} onChange={(e) => updateUserDraft(selectedUser.id, 'full_name', e.target.value)} />
                  </div>
                  <div>
                    <label className="label-shell" htmlFor="admin-user-phone">Số điện thoại</label>
                    <input id="admin-user-phone" type="tel" maxLength={20} required name="admin-user-phone" className="input-shell" value={userDraft.phone} onChange={(e) => updateUserDraft(selectedUser.id, 'phone', e.target.value)} />
                  </div>
                  <div>
                    <label className="label-shell" htmlFor="admin-user-contact-name">Liên hệ khẩn cấp</label>
                    <input id="admin-user-contact-name" required name="admin-user-contact-name" className="input-shell" value={userDraft.emergency_contact_name} onChange={(e) => updateUserDraft(selectedUser.id, 'emergency_contact_name', e.target.value)} />
                  </div>
                  <div>
                    <label className="label-shell" htmlFor="admin-user-contact-phone">Số điện thoại khẩn cấp</label>
                    <input id="admin-user-contact-phone" type="tel" maxLength={20} required name="admin-user-contact-phone" className="input-shell" value={userDraft.emergency_contact_phone} onChange={(e) => updateUserDraft(selectedUser.id, 'emergency_contact_phone', e.target.value)} />
                  </div>
                  <div>
                    <label className="label-shell" htmlFor="admin-user-vehicle">Thông tin xe</label>
                    <input id="admin-user-vehicle" name="admin-user-vehicle" className="input-shell" value={userDraft.vehicle_info} onChange={(e) => updateUserDraft(selectedUser.id, 'vehicle_info', e.target.value)} />
                  </div>
                </div>

                <div className="grid gap-3 rounded-[24px] border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                  <label className="flex items-center gap-3">
                    <input type="checkbox" checked={userDraft.is_admin} onChange={(e) => updateUserDraft(selectedUser.id, 'is_admin', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                    Cấp quyền quản trị viên
                  </label>
                  <label className="flex items-center gap-3">
                    <input type="checkbox" checked={userDraft.is_active} onChange={(e) => updateUserDraft(selectedUser.id, 'is_active', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                    Tài khoản đang hoạt động
                  </label>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button type="submit" className="primary-btn flex-1 rounded-[24px] py-3">
                    {action.pending ? 'Đang lưu…' : 'Lưu người dùng'}
                  </button>
                  <button type="button" onClick={() => void toggleUserStatus(selectedUser)} className="ghost-btn flex-1 rounded-[24px] py-3">
                    {selectedUser.is_active ? 'Khóa nhanh' : 'Mở khóa nhanh'}
                  </button>
                </div>
              </fieldset>
              </form>
            ) : (
              <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/70 p-6 text-sm text-slate-500">
                Chọn một người dùng từ bảng để bắt đầu chỉnh sửa.
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === 'settings' ? (
        <section className="space-y-6">
          <div className="card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                <Settings2 size={20} />
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">Cấu hình AI</h2>
                <p className="text-sm text-slate-500">
                  Điều chỉnh ngưỡng phát hiện, cảnh báo âm thanh và thời gian giữ SOS.
                </p>
              </div>
            </div>

            {settingsQuery.isPending && <p role="status" className="mt-4 text-sm text-slate-600">Đang tải cấu hình AI…</p>}
            {settingsQuery.isError && (
              <div className="mt-4 space-y-3">
                <AlertBanner level="warning" title="Không tải được cấu hình AI" description={getApiErrorMessage(settingsQuery.error)} />
                <button type="button" className="ghost-btn" onClick={() => void settingsQuery.refetch()}>Thử lại</button>
              </div>
            )}
            {settingsDraft ? (
              <fieldset disabled={action.pending} className="mt-6 grid min-w-0 gap-4 xl:grid-cols-2">
                {sliderFields.map((field) => (
                  <div key={field.key} className="rounded-[24px] border border-slate-200 bg-white/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="font-semibold text-ink">{field.label}</div>
                        <div className="mt-1 text-sm text-slate-500">{field.description}</div>
                      </div>
                      <input
                        type="number"
                        className="input-shell w-28"
                        value={Number.isNaN(settingsDraft[field.key]) ? '' : settingsDraft[field.key]}
                        aria-label={field.label}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, [field.key]: e.target.valueAsNumber })}
                      />
                    </div>
                    <input
                      type="range"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={Number.isNaN(settingsDraft[field.key]) ? field.min : settingsDraft[field.key]}
                        aria-label={`Điều chỉnh ${field.label}`}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, [field.key]: e.target.valueAsNumber })}
                      className="mt-4 h-2 w-full cursor-pointer accent-slate-900"
                    />
                    <div className="mt-3 flex justify-between text-xs text-slate-500">
                      <span>{field.min}</span>
                      <span>{field.max}</span>
                    </div>
                  </div>
                ))}
              </fieldset>
            ) : null}
          </div>

          {settingsDraft ? (
            <fieldset disabled={action.pending} className="grid min-w-0 gap-6 xl:grid-cols-[1fr_auto]">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="rounded-[24px] border border-slate-200 bg-white/70 p-4 text-sm text-slate-700">
                  <div className="font-semibold text-ink">Âm thanh cảnh báo</div>
                  <div className="mt-1 text-slate-500">Phát giọng nói cảnh báo trực tiếp trên trình duyệt.</div>
                  <div className="mt-4">
                    <input type="checkbox" checked={settingsDraft.sound_enabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, sound_enabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
                  </div>
                </label>
                <label className="rounded-[24px] border border-slate-200 bg-white/70 p-4 text-sm text-slate-700">
                  <div className="font-semibold text-ink">Tự động gửi SOS</div>
                  <div className="mt-1 text-slate-500">Cho phép tự động gửi sau thời gian chờ xác nhận nếu tài xế đã bật tùy chọn này.</div>
                  <div className="mt-4">
                    <input type="checkbox" checked={settingsDraft.auto_send_enabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, auto_send_enabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
                  </div>
                </label>
              </div>
              <button type="button" onClick={() => void saveSettings()} className="primary-btn rounded-[24px] px-8 py-4">
                Lưu cấu hình
              </button>
            </fieldset>
          ) : null}
        </section>
      ) : null}

      {activeTab === 'agencies' ? (
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                <Building2 size={20} />
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">Thêm cơ quan tiếp nhận</h2>
                <p className="text-sm text-slate-500">
                  Tạo đầu mối SOS mới với địa chỉ/khu vực, email và tọa độ trọng tâm.
                </p>
              </div>
            </div>

            <form onSubmit={submitAgency}>
            <fieldset disabled={action.pending} className="mt-6 grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <input aria-label="Mã khu vực" className="input-shell" placeholder="Mã khu vực" value={agencyForm.region_code} onChange={(e) => setAgencyForm((prev) => ({ ...prev, region_code: e.target.value }))} required />
              <input aria-label="Địa chỉ / khu vực" className="input-shell" placeholder="Địa chỉ / khu vực" value={agencyForm.address} onChange={(e) => setAgencyForm((prev) => ({ ...prev, address: e.target.value }))} required />
              <input aria-label="Tên cơ quan" className="input-shell" placeholder="Tên cơ quan" value={agencyForm.agency_name} onChange={(e) => setAgencyForm((prev) => ({ ...prev, agency_name: e.target.value }))} required />
              <input aria-label="Email" className="input-shell" placeholder="Email" type="email" value={agencyForm.email} onChange={(e) => setAgencyForm((prev) => ({ ...prev, email: e.target.value }))} required />
              <input aria-label="Số điện thoại" className="input-shell" placeholder="Số điện thoại" value={agencyForm.phone} onChange={(e) => setAgencyForm((prev) => ({ ...prev, phone: e.target.value }))} required />
              <input aria-label="Vĩ độ" className="input-shell" placeholder="Lat" value={agencyForm.latitude} onChange={(e) => setAgencyForm((prev) => ({ ...prev, latitude: e.target.value }))} />
              <input aria-label="Kinh độ" className="input-shell" placeholder="Lon" value={agencyForm.longitude} onChange={(e) => setAgencyForm((prev) => ({ ...prev, longitude: e.target.value }))} />
              <div className="flex flex-wrap items-center gap-4 rounded-[24px] border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={agencyForm.is_default} onChange={(e) => setAgencyForm((prev) => ({ ...prev, is_default: e.target.checked }))} className="h-4 w-4 rounded border-slate-300" />
                  Mặc định
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={agencyForm.is_active} onChange={(e) => setAgencyForm((prev) => ({ ...prev, is_active: e.target.checked }))} className="h-4 w-4 rounded border-slate-300" />
                  Đang hoạt động
                </label>
              </div>
              <div className="md:col-span-2 xl:col-span-4">
                <button type="submit" className="primary-btn rounded-[24px] px-8 py-4">
                  Tạo cơ quan
                </button>
              </div>
            </fieldset>
            </form>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.12fr_0.88fr]">
            <EventTable
              title="Danh sách cơ quan tiếp nhận"
              subtitle="Theo dõi đầu mối hỗ trợ khẩn cấp và chuyển tiếp chỉnh sửa sang panel chi tiết."
              rows={agencies}
            query={agenciesQuery}
              columns={agencyColumns}
              rowKey={(row) => row.id}
              renderAction={(row) => (
                <button
                  type="button"
                  onClick={() => setSelectedAgencyId(row.id)}
                  className="ghost-btn rounded-2xl px-4 py-2 text-sm"
                >
                  Chỉnh sửa
                </button>
              )}
            />

            <section className="card p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">Chi tiết cơ quan</h2>
                  <p className="text-sm text-slate-500">Sửa nhanh thông tin liên hệ và trạng thái hoạt động.</p>
                </div>
              </div>

              {selectedAgency && agencyDraft ? (
                <form onSubmit={saveAgency} className="mt-6">
                  <fieldset disabled={action.pending} className="min-w-0 space-y-4">
                  <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                    <div className="text-lg font-semibold text-ink">{selectedAgency.agency_name}</div>
                    <div className="mt-1 text-sm text-slate-500">{selectedAgency.region_code}</div>
                  </div>
                  <input aria-label="Mã khu vực" className="input-shell" value={agencyDraft.region_code} readOnly />
                  <input aria-label="Địa chỉ / khu vực" className="input-shell" value={agencyDraft.address} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'address', e.target.value)} placeholder="Địa chỉ / khu vực" />
                  <input aria-label="Tên cơ quan" className="input-shell" value={agencyDraft.agency_name} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'agency_name', e.target.value)} placeholder="Tên cơ quan" />
                  <input aria-label="Email" className="input-shell" value={agencyDraft.email} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'email', e.target.value)} placeholder="Email" />
                  <input aria-label="Số điện thoại" className="input-shell" value={agencyDraft.phone} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'phone', e.target.value)} placeholder="Số điện thoại" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <input aria-label="Vĩ độ" className="input-shell" value={agencyDraft.latitude} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'latitude', e.target.value)} placeholder="Lat" />
                    <input aria-label="Kinh độ" className="input-shell" value={agencyDraft.longitude} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'longitude', e.target.value)} placeholder="Lon" />
                  </div>
                  <div className="grid gap-3 rounded-[24px] border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                    <label className="flex items-center gap-3">
                      <input type="checkbox" checked={agencyDraft.is_default} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'is_default', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                      Cơ quan mặc định
                    </label>
                    <label className="flex items-center gap-3">
                      <input type="checkbox" checked={agencyDraft.is_active} onChange={(e) => updateAgencyDraft(selectedAgency.id, 'is_active', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                      Đang hoạt động
                    </label>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button type="submit" className="primary-btn flex-1 rounded-[24px] py-3">
                      Lưu cơ quan
                    </button>
                    <button type="button" onClick={() => void removeAgency(selectedAgency)} className="ghost-btn flex-1 rounded-[24px] py-3 text-red-600">
                      Xóa
                    </button>
                  </div>
                </fieldset>
                  </form>
              ) : (
                <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/70 p-6 text-sm text-slate-500">
                  Chọn một cơ quan từ bảng để chỉnh sửa.
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {activeTab === 'emails' ? (
        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <EventTable
            title="Nhật ký email SOS"
            subtitle="Theo dõi trạng thái gửi email, retry và chọn một bản ghi để xem chi tiết."
            rows={emailLogs}
            query={emailLogsQuery}
            columns={emailColumns}
            rowKey={(row) => row.id}
            renderAction={(row) => (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedEmailId(row.id)}
                  className="ghost-btn rounded-2xl px-4 py-2 text-sm"
                >
                  Chi tiết
                </button>
                <button
                  type="button"
                  onClick={() => retryEmail(row.id)}
                    disabled={action.pending}
                  className="primary-btn rounded-2xl px-4 py-2 text-sm"
                >
                  Gửi lại
                </button>
              </>
            )}
          />

          <section className="card p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                <BellRing size={20} />
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">Chi tiết email</h2>
                <p className="text-sm text-slate-500">Preview nội dung và thông tin retry của bản ghi đang chọn.</p>
              </div>
            </div>

            {selectedEmail ? (
              <div className="mt-6 space-y-4">
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Người nhận</div>
                  <div className="mt-2 font-semibold text-ink">{selectedEmail.recipient_email}</div>
                </div>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Tiêu đề</div>
                  <div className="mt-2 font-semibold text-ink">{selectedEmail.subject}</div>
                </div>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Trạng thái</div>
                  <div className="mt-2">
                    <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[toneForEmailStatus(selectedEmail.status)])}>
                      {displayDeliveryStatus(selectedEmail.status)}
                    </span>
                  </div>
                </div>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Retry</div>
                  <div className="mt-2 text-sm text-slate-700">{selectedEmail.retry_count} lần</div>
                </div>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Preview nội dung</div>
                  <pre className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {selectedEmail.body_preview ?? selectedEmail.error_message ?? 'Không có preview.'}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/70 p-6 text-sm text-slate-500">
                Chọn một bản ghi email để xem chi tiết.
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === 'logs' && failedLogs.length > 0 && (
        <div className="space-y-3">
          <AlertBanner level="warning" title="Không tải được một phần nhật ký" description="Kiểm tra kết nối rồi thử lại." />
          <button type="button" className="ghost-btn" onClick={() => failedLogs.forEach((query) => void query.refetch())}>Thử lại</button>
        </div>
      )}
      {activeTab === 'logs' && logQueries.some((query) => query.isPending) &&
        <p role="status" className="card p-5 text-slate-600">Đang tải nhật ký…</p>}
      {activeTab === 'logs' ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <LogGroup
            title="Buồn ngủ"
            subtitle="Nhóm log sự kiện drowsiness gần đây theo mức độ cảnh báo."
            empty={drowsinessLogsQuery.isSuccess && !drowsinessLogs.length}
          >
            {drowsinessLogs.slice(0, 5).map((item) => {
              const tone: UiTone =
                item.drowsiness_level >= 3
                  ? 'danger'
                  : item.drowsiness_level >= 1
                    ? 'warning'
                    : 'success';
              return (
                <div key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-ink">Sự kiện #{item.id}</div>
                      <div className="mt-1 text-sm text-slate-500">
                        {formatEventTime(item.event_time)}
                      </div>
                    </div>
                    <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[tone])}>
                      Mức {item.drowsiness_level}
                    </span>
                  </div>
                </div>
              );
            })}
          </LogGroup>

          <LogGroup
            title="SOS"
            subtitle="Luồng sự kiện SOS gần nhất với trạng thái xử lý."
            empty={sosLogsQuery.isSuccess && !sosLogs.length}
          >
            {sosLogs.slice(0, 5).map((item) => (
              <div key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                <div className="font-semibold text-ink">
                  {item.trigger_type === 'hand_gesture' ? 'SOS tay' : 'SOS nút bấm'}
                </div>
                <div className="mt-2 flex items-center justify-between gap-4">
                  <div className="text-sm text-slate-500">{item.address ?? 'Không có địa chỉ'}</div>
                  <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[toneForEmailStatus(item.status)])}>
                    {displayDeliveryStatus(item.status)}
                  </span>
                </div>
              </div>
            ))}
          </LogGroup>

          <LogGroup
            title="Audit"
            subtitle="Nhật ký thao tác quản trị dùng cho kiểm tra và truy vết."
            empty={auditLogsQuery.isSuccess && !auditLogs.length}
          >
            {auditLogs.slice(0, 5).map((item) => (
              <div key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold uppercase text-ink">{item.action}</div>
                    <div className="mt-1 text-sm text-slate-500">
                      {item.entity_type} #{item.entity_id}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-slate-400" />
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  {formatEventTime(item.created_at)}
                </div>
              </div>
            ))}
          </LogGroup>

          <LogGroup
            title="Nhật ký hệ thống"
            subtitle="Theo dõi backend, AI engine và các lỗi vận hành mới nhất."
            empty={systemLogsQuery.isSuccess && !systemLogs.length}
          >
            {systemLogs.slice(0, 5).map((item) => (
              <div key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-ink">{item.service_name}</div>
                    <div className="mt-1 text-sm text-slate-500">{item.message}</div>
                  </div>
                  <span className={cx('inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1', toneChip[toneForSystemLevel(item.log_level)])}>
                    {item.log_level}
                  </span>
                </div>
              </div>
            ))}
          </LogGroup>
        </div>
      ) : null}
    </div>
  );
}
