import { FormEvent, useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  CarFront,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { apiClient } from '../../api/client';
import { apiQuery } from '../../api/queries';
import { AlertBanner } from '../../components/AlertBanner';
import { useAuthStore } from '../../store/auth';
import { getApiErrorMessage } from '../../utils/apiError';
import { useAsyncAction } from '../../utils/useAsyncAction';
import { validatePasswordStrength, validPhone } from '../../utils/userValidation';

interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  cccd: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  vehicle_info: string | null;
}

interface ProfileForm {
  full_name: string;
  cccd: string;
  phone: string;
  email: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  vehicle_info: string;
}

interface PasswordForm {
  current_password: string;
  new_password: string;
  confirm_new_password: string;
}

const emptyForm: ProfileForm = {
  full_name: '',
  cccd: '',
  phone: '',
  email: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  vehicle_info: '',
};

const emptyPasswordForm: PasswordForm = {
  current_password: '',
  new_password: '',
  confirm_new_password: '',
};

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function validatePasswordForm(form: PasswordForm) {
  if (!form.current_password || !form.new_password || !form.confirm_new_password) {
    return 'Vui lòng nhập đầy đủ mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới.';
  }
  const strengthError = validatePasswordStrength(form.new_password);
  if (strengthError) {
    return strengthError;
  }
  if (form.new_password !== form.confirm_new_password) {
    return 'Xác nhận mật khẩu mới không khớp.';
  }
  if (form.current_password === form.new_password) {
    return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  }
  return null;
}

const profileOptions = apiQuery<UserProfile>('/profile/me');

export function ProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ProfileForm | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileMessageType, setProfileMessageType] = useState<'success' | 'error'>('success');
  const [passwordForm, setPasswordForm] = useState<PasswordForm>(emptyPasswordForm);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const updateProfile = useAsyncAction();
  const updatePassword = useAsyncAction();

  const profileQuery = useQuery(profileOptions);

  const profile = profileQuery.data;
  const savedForm = profile ? { ...profile, vehicle_info: profile.vehicle_info ?? '' } : emptyForm;
  const form = draft ?? savedForm;

  function updateField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setDraft((prev) => ({ ...(prev ?? savedForm), [key]: value }));
  }

  function updatePasswordField<K extends keyof PasswordForm>(key: K, value: PasswordForm[K]) {
    setPasswordForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetForm() {
    setDraft(null);
    setProfileMessage(null);
  }

  function resetPasswordForm() {
    setPasswordForm(emptyPasswordForm);
    setPasswordMessage(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    void updateProfile.run(async () => {
      setProfileMessage(null);
      const fullName = form.full_name.trim();
      const contact = form.emergency_contact_name.trim();
      if (!fullName || !contact || !validPhone(form.phone) || !validPhone(form.emergency_contact_phone)) {
        setProfileMessageType('error');
        setProfileMessage('Vui lòng nhập họ tên, người liên hệ khẩn cấp và số điện thoại hợp lệ.');
        return;
      }
      try {
        const response = await apiClient.put<UserProfile>('/profile/me', {
          full_name: fullName,
          phone: form.phone.trim(),
          emergency_contact_name: contact,
          emergency_contact_phone: form.emergency_contact_phone.trim(),
          vehicle_info: form.vehicle_info.trim(),
        });
        await queryClient.cancelQueries({ queryKey: profileOptions.queryKey });
        queryClient.setQueryData(profileOptions.queryKey, response.data);
        setDraft(null);
        setProfileMessageType('success');
        setProfileMessage('Đã lưu thay đổi hồ sơ người lái.');
      } catch (error: unknown) {
        setProfileMessageType('error');
        setProfileMessage(getApiErrorMessage(error, 'Không lưu được hồ sơ.'));
      }
    });
  }

  function onPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void updatePassword.run(async () => {
      setPasswordMessage(null);
      const validationError = validatePasswordForm(passwordForm);
      if (validationError) {
        setPasswordMessage(validationError);
        return;
      }

      const token = useAuthStore.getState().token;
      try {
        const { data } = await apiClient.put<{ message: string }>('/profile/password', passwordForm);
        if (useAuthStore.getState().token !== token) return;
        useAuthStore.getState().logout({ notice: data.message });
        navigate('/login', { replace: true, state: { notice: data.message } });
      } catch (error: unknown) {
        setPasswordMessage(getApiErrorMessage(error, 'Không đổi được mật khẩu.'));
      }
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.78fr_1.22fr]">
      <section className="space-y-6">
        <div className="card overflow-hidden p-6">
          <div className="rounded-[28px] border border-white/10 bg-[linear-gradient(145deg,#07111f_0%,#10213f_100%)] p-6 text-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.26em] text-slate-300">HỒ SƠ NGƯỜI LÁI</p>
                <h1 className="mt-3 font-display text-3xl font-semibold">{form.full_name || 'Tài xế'}</h1>
                <p className="mt-2 text-sm text-slate-300">
                  Cập nhật thông tin cá nhân, liên hệ khẩn cấp và bảo vệ tài khoản để quy trình SOS luôn chính xác.
                </p>
              </div>
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[24px] bg-white/10 text-xl font-semibold">
                {getInitials(form.full_name || 'TX')}
              </div>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100">
              <BadgeCheck size={16} />
              Tài xế
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <article className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white">
                <Mail size={20} />
              </div>
              <div>
                <div className="text-sm font-semibold text-ink">Email đăng nhập</div>
                <div className="text-sm text-slate-500">{form.email || 'Chưa có dữ liệu'}</div>
              </div>
            </div>
          </article>
          <article className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white">
                <CarFront size={20} />
              </div>
              <div>
                <div className="text-sm font-semibold text-ink">Phương tiện</div>
                <div className="text-sm text-slate-500">{form.vehicle_info || 'Chưa khai báo'}</div>
              </div>
            </div>
          </article>
          <article className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white">
                <ShieldCheck size={20} />
              </div>
              <div>
                <div className="text-sm font-semibold text-ink">CCCD</div>
                <div className="text-sm text-slate-500">{form.cccd || 'Chưa có dữ liệu'}</div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <div className="space-y-6">
        <form onSubmit={onSubmit} className="card p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink">Cập nhật hồ sơ</h2>
              <p className="mt-2 text-sm text-slate-500">
                Các trường CCCD và email được khóa để đảm bảo tính nhất quán dữ liệu.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/6 px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-900/8">
              <UserRound size={16} />
              Hồ sơ realtime
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {profileQuery.isPending ? <p role="status" className="text-sm text-slate-600">Đang tải hồ sơ…</p> : null}
            {profileQuery.isError ? (
              <>
              <AlertBanner
                level="danger"
                title="Không tải được hồ sơ"
                description={getApiErrorMessage(profileQuery.error, 'Dữ liệu tài khoản hiện tại chưa truy vấn được từ backend.')}
              />
                <button type="button" className="ghost-btn" onClick={() => void profileQuery.refetch()}>Thử lại</button>
              </>
            ) : null}
            {profileMessage ? (
              <AlertBanner
                level={profileMessageType === 'error' ? 'danger' : 'success'}
                title={profileMessageType === 'error' ? 'Lưu thất bại' : 'Đã lưu thay đổi'}
                description={profileMessage}
              />
            ) : null}
          </div>

          <fieldset disabled={!profile || updateProfile.pending} aria-busy={updateProfile.pending} className="min-w-0">
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div>
              <label className="label-shell" htmlFor="profile-full-name">Họ tên</label>
              <input id="profile-full-name" required name="profile-full-name" className="input-shell" value={form.full_name} onChange={(e) => updateField('full_name', e.target.value)} />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-cccd">CCCD</label>
              <input id="profile-cccd" name="profile-cccd" className="input-shell cursor-not-allowed bg-slate-50 text-slate-500" value={form.cccd} readOnly />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-phone">Số điện thoại</label>
              <div className="relative">
                <Phone size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="profile-phone" type="tel" maxLength={20} required name="profile-phone" className="input-shell pl-11" value={form.phone} onChange={(e) => updateField('phone', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-email">Email</label>
              <input id="profile-email" name="profile-email" className="input-shell cursor-not-allowed bg-slate-50 text-slate-500" value={form.email} readOnly />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-contact-name">Liên hệ khẩn cấp</label>
              <input id="profile-contact-name" required name="profile-contact-name" className="input-shell" value={form.emergency_contact_name} onChange={(e) => updateField('emergency_contact_name', e.target.value)} />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-contact-phone">Số điện thoại khẩn cấp</label>
              <input id="profile-contact-phone" type="tel" maxLength={20} required name="profile-contact-phone" className="input-shell" value={form.emergency_contact_phone} onChange={(e) => updateField('emergency_contact_phone', e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className="label-shell" htmlFor="profile-vehicle">Thông tin xe</label>
              <input id="profile-vehicle" name="profile-vehicle" className="input-shell" value={form.vehicle_info} onChange={(e) => updateField('vehicle_info', e.target.value)} />
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={resetForm} className="ghost-btn rounded-[24px] px-6 py-3">
              Hủy
            </button>
            <button type="submit" className="primary-btn rounded-[24px] px-6 py-3">
              {updateProfile.pending ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </div>
          </fieldset>
        </form>

        <form onSubmit={onPasswordSubmit} className="card p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink">Đổi mật khẩu</h2>
              <p className="mt-2 text-sm text-slate-500">
                Nhập mật khẩu hiện tại để xác nhận. Sau khi đổi thành công, bạn sẽ được yêu cầu đăng nhập lại.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/6 px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-900/8">
              <KeyRound size={16} />
              Bảo mật tài khoản
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {passwordMessage ? (
              <AlertBanner
                level="danger"
                title="Đổi mật khẩu thất bại"
                description={passwordMessage}
              />
            ) : null}
          </div>

          <fieldset disabled={updatePassword.pending} aria-busy={updatePassword.pending} className="min-w-0">
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="label-shell" htmlFor="profile-current-password">Mật khẩu hiện tại</label>
              <input id="profile-current-password" minLength={8} maxLength={128} required name="profile-current-password"
                className="input-shell"
                type="password"
                autoComplete="current-password"
                value={passwordForm.current_password}
                onChange={(e) => updatePasswordField('current_password', e.target.value)}
              />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-new-password">Mật khẩu mới</label>
              <input id="profile-new-password" minLength={8} maxLength={128} required name="profile-new-password"
                className="input-shell"
                type="password"
                autoComplete="new-password"
                value={passwordForm.new_password}
                onChange={(e) => updatePasswordField('new_password', e.target.value)}
              />
            </div>
            <div>
              <label className="label-shell" htmlFor="profile-confirm-password">Xác nhận mật khẩu mới</label>
              <input id="profile-confirm-password" minLength={8} maxLength={128} required name="profile-confirm-password"
                className="input-shell"
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirm_new_password}
                onChange={(e) => updatePasswordField('confirm_new_password', e.target.value)}
              />
            </div>
          </div>

          <p className="mt-4 text-xs leading-6 text-slate-500">
            Mật khẩu mới cần có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={resetPasswordForm} className="ghost-btn rounded-[24px] px-6 py-3">
              Xóa form
            </button>
            <button
              type="submit"
              className="primary-btn rounded-[24px] px-6 py-3 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {updatePassword.pending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
            </button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
