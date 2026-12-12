import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CarFront,
  CircleUserRound,
  ContactRound,
  FileBadge2,
  Mail,
  Phone,
  ShieldPlus,
} from 'lucide-react';

import { apiClient } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { getApiErrorMessage } from '../../utils/apiError';
import { useAsyncAction } from '../../utils/useAsyncAction';
import { validatePasswordStrength, validPhone } from '../../utils/userValidation';

interface RegisterForm {
  full_name: string;
  email: string;
  password: string;
  cccd: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  vehicle_info: string;
  auto_send_enabled: boolean;
}

const initialForm: RegisterForm = {
  full_name: '',
  email: '',
  password: '',
  cccd: '',
  phone: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  vehicle_info: '',
  auto_send_enabled: false,
};

function validateRegisterForm(form: RegisterForm) {
  if (!form.full_name || !form.emergency_contact_name) {
    return 'Vui lòng nhập họ tên và tên người liên hệ khẩn cấp.';
  }
  const passwordError = validatePasswordStrength(form.password);
  if (passwordError) return passwordError;
  if (!/^[0-9+]{9,20}$/.test(form.cccd)) {
    return 'CCCD phải có từ 9 đến 20 ký tự, chỉ gồm chữ số hoặc dấu +.';
  }
  if (!validPhone(form.phone)) {
    return 'Số điện thoại chỉ được chứa chữ số hoặc dấu +, độ dài từ 6 đến 20 ký tự.';
  }
  if (!validPhone(form.emergency_contact_phone)) {
    return 'Số điện thoại khẩn cấp chỉ được chứa chữ số hoặc dấu +, độ dài từ 6 đến 20 ký tự.';
  }
  return null;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<RegisterForm>(initialForm);
  const [error, setError] = useState<string | null>(null);
  const registration = useAsyncAction();
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  function updateField<K extends keyof RegisterForm>(key: K, value: RegisterForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void registration.run(async () => {
      setError(null);
      const normalizedForm: RegisterForm = {
        ...form,
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        cccd: form.cccd.trim(),
        phone: form.phone.trim(),
        emergency_contact_name: form.emergency_contact_name.trim(),
        emergency_contact_phone: form.emergency_contact_phone.trim(),
        vehicle_info: form.vehicle_info.trim(),
      };

      const validationError = validateRegisterForm(normalizedForm);
      if (validationError) {
        setError(validationError);
        return;
      }

      const request = new AbortController();
      requestRef.current = request;
      try {
        await apiClient.post('/auth/register', normalizedForm, { signal: request.signal });
        if (!request.signal.aborted) {
          navigate('/login', { replace: true, state: { notice: 'Đăng ký thành công. Bạn có thể đăng nhập ngay.' } });
        }
      } catch (err: unknown) {
        if (!request.signal.aborted) {
          setError(getApiErrorMessage(err, 'Đăng ký thất bại. Kiểm tra lại thông tin.'));
        }
      }
    });
  }

  return (
    <div className="px-4 py-8 md:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
        <section className="order-2 space-y-6 lg:order-none">
          <div className="card overflow-hidden p-6 md:p-8">
            <div className="rounded-[28px] border border-white/10 bg-[linear-gradient(145deg,#07111f_0%,#10213f_100%)] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-slate-300">TẠO TÀI KHOẢN NGƯỜI LÁI</p>
                  <h1 className="mt-3 font-display text-4xl font-semibold">Khởi tạo hồ sơ tài xế</h1>
                  <p className="mt-3 max-w-lg text-sm leading-7 text-slate-300">
                    Hoàn thiện thông tin cơ bản để hệ thống có thể theo dõi buồn ngủ, ghi nhận vị trí và gửi SOS khi cần thiết.
                  </p>
                </div>
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-white/10">
                  <ShieldPlus size={28} />
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4">
              {[
                {
                  icon: CircleUserRound,
                  title: 'Thông tin nhận diện',
                  detail: 'Họ tên, CCCD, số điện thoại và email được dùng để xác định tài xế.',
                },
                {
                  icon: ContactRound,
                  title: 'Liên hệ khẩn cấp',
                  detail: 'Hệ thống ưu tiên gửi cảnh báo tới số liên hệ khẩn cấp khi có sự cố.',
                },
                {
                  icon: CarFront,
                  title: 'Thông tin phương tiện',
                  detail: 'Giúp đội vận hành và người nhận SOS xác định đúng phương tiện đang gặp vấn đề.',
                },
              ].map((item) => (
                <article key={item.title} className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white">
                    <item.icon size={22} />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-ink">{item.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <main className="min-w-0">
          <form onSubmit={onSubmit} className="card overflow-hidden p-6 md:p-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-display text-3xl font-semibold text-ink">Đăng ký tài khoản</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Biểu mẫu tối ưu cho desktop và mobile, các trường được chia gọn để nhập nhanh.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/6 px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-900/8">
                <FileBadge2 size={16} />
                Hồ sơ người lái
              </span>
            </div>

            <div className="mt-6 space-y-4">
              {error ? (
                <AlertBanner level="danger" title="Không thể tạo tài khoản" description={error} />
              ) : null}
            </div>

            <fieldset disabled={registration.pending} aria-busy={registration.pending} className="min-w-0">
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div>
                <label className="label-shell" htmlFor="register-full-name">Họ tên</label>
                <div className="relative">
                  <CircleUserRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="register-full-name" name="register-full-name" className="input-shell pl-11" placeholder="Nguyễn Văn A" autoComplete="name" value={form.full_name} onChange={(e) => updateField('full_name', e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="label-shell" htmlFor="register-email">Email</label>
                <div className="relative">
                  <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="register-email" name="register-email" className="input-shell pl-11" placeholder="driver@example.com" type="email" autoComplete="email" value={form.email} onChange={(e) => updateField('email', e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="label-shell" htmlFor="register-password">Mật khẩu</label>
                <input id="register-password" name="register-password" className="input-shell" placeholder="Tối thiểu 8 ký tự" type="password" autoComplete="new-password" maxLength={128} value={form.password} onChange={(e) => updateField('password', e.target.value)} minLength={8} required />
                <p className="mt-2 text-xs text-slate-500">Cần có chữ hoa, chữ thường, số và ký tự đặc biệt.</p>
              </div>
              <div>
                <label className="label-shell" htmlFor="register-cccd">CCCD</label>
                <input id="register-cccd" name="register-cccd" minLength={9} maxLength={20} className="input-shell" placeholder="Nhập số CCCD" value={form.cccd} onChange={(e) => updateField('cccd', e.target.value)} inputMode="numeric" required />
              </div>
              <div>
                <label className="label-shell" htmlFor="register-phone">Số điện thoại</label>
                <div className="relative">
                  <Phone size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="register-phone" name="register-phone" type="tel" maxLength={20} className="input-shell pl-11" placeholder="09xxxxxxxx" value={form.phone} onChange={(e) => updateField('phone', e.target.value)} inputMode="numeric" required />
                </div>
              </div>
              <div>
                <label className="label-shell" htmlFor="register-vehicle">Thông tin xe</label>
                <div className="relative">
                  <CarFront size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="register-vehicle" name="register-vehicle" className="input-shell pl-11" placeholder="Biển số, loại xe..." value={form.vehicle_info} onChange={(e) => updateField('vehicle_info', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label-shell" htmlFor="register-contact-name">Người liên hệ khẩn cấp</label>
                <input id="register-contact-name" name="register-contact-name" className="input-shell" placeholder="Họ tên người liên hệ" value={form.emergency_contact_name} onChange={(e) => updateField('emergency_contact_name', e.target.value)} required />
              </div>
              <div>
                <label className="label-shell" htmlFor="register-contact-phone">Số điện thoại khẩn cấp</label>
                <input id="register-contact-phone" name="register-contact-phone" type="tel" maxLength={20} className="input-shell" placeholder="09xxxxxxxx" value={form.emergency_contact_phone} onChange={(e) => updateField('emergency_contact_phone', e.target.value)} inputMode="numeric" required />
              </div>
            </div>

            <label className="mt-5 flex items-center gap-3 rounded-[24px] border border-slate-200 bg-slate-50/70 px-4 py-4 text-sm text-slate-700">
              <input type="checkbox" checked={form.auto_send_enabled} onChange={(e) => updateField('auto_send_enabled', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-ink" />
              Tự động gửi SOS khi hệ thống xác nhận tình huống khẩn cấp.
            </label>

            <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <Link to="/login" className="text-sm font-semibold text-slate-600 underline-offset-4 hover:underline">
                Quay lại đăng nhập
              </Link>
              <button type="submit" className="primary-btn rounded-[24px] px-7 py-4 text-base">
                {registration.pending ? 'Đang xử lý…' : 'Tạo tài khoản'}
              </button>
            </div>
            </fieldset>
          </form>
        </main>
      </div>
    </div>
  );
}
