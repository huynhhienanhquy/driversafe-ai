import { queryOptions } from '@tanstack/react-query';

import { apiClient } from './client';

export function apiQuery<Data>(path: string) {
  return queryOptions({
    queryKey: [path] as const,
    queryFn: async ({ signal }) => (await apiClient.get<Data>(path, { signal })).data,
  });
}

interface DrowsinessEvent {
  id: number;
  event_time: string;
  drowsiness_level: number;
  alert_triggered: boolean;
  ear_value: number;
  mar_value: number;
  head_value: number;
  meta_json: string | null;
}

export interface SosEvent {
  id: number;
  event_time: string;
  status: string;
  trigger_type: string;
  address: string | null;
}

export interface EmailLog {
  id: number;
  recipient_email: string;
  subject: string;
  status: string;
  created_at: string;
  sent_at: string | null;
  retry_count: number;
  error_message: string | null;
  body_preview: string;
}

interface AuditLog {
  id: number;
  created_at: string;
  action: string;
  entity_type: string;
  entity_id: string | number;
}

interface AdminSummary {
  total_users: number;
  total_admins: number;
  total_drowsiness_events: number;
  total_sos_events: number;
  email_success_rate: number;
  system_error_count: number;
}

export interface AiSettings {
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

export interface UserSettings extends AiSettings {
  profile_auto_send_enabled: boolean;
}

export const drowsinessEvents = apiQuery<DrowsinessEvent[]>('/drowsiness/events');
export const sosHistory = apiQuery<SosEvent[]>('/sos/history');
export const emailHistory = apiQuery<EmailLog[]>('/sos/email-history');
export const userSettings = apiQuery<UserSettings>('/profile/settings');
export const adminSummary = apiQuery<AdminSummary>('/admin/dashboard/summary');
export const adminDrowsinessEvents = apiQuery<DrowsinessEvent[]>('/admin/drowsiness-events');
export const adminSosEvents = apiQuery<SosEvent[]>('/admin/sos-events');
export const adminAuditLogs = apiQuery<AuditLog[]>('/admin/audit-logs');
export const adminEmailLogs = apiQuery<EmailLog[]>('/admin/email-logs');
export const adminSettings = apiQuery<AiSettings>('/admin/settings');
