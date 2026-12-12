import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Mail,
  ShieldCheck,
} from 'lucide-react';

import { apiClient } from '../../api/client';
import { loginDestination } from '../../app/guards';
import { AlertBanner } from '../../components/AlertBanner';
import { isAuthRole, useAuthStore } from '../../store/auth';
import { getApiErrorMessage } from '../../utils/apiError';
import { useAsyncAction } from '../../utils/useAsyncAction';

const REMEMBER_LOGIN_KEY = 'remember_login';
const REMEMBER_EMAIL_KEY = 'remember_email';
const REMEMBER_ROLE_KEY = 'remember_role';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const login = useAsyncAction();
  const requestRef = useRef<AbortController | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [rememberLogin, setRememberLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notice = location.state?.notice;

  useEffect(() => {
    try {
      if (localStorage.getItem(REMEMBER_LOGIN_KEY) === 'true') {
        setRememberLogin(true);
        setEmail(localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '');
        const returnPath = location.state?.from;
        setIsAdmin(typeof returnPath === 'string'
          ? returnPath.startsWith('/app/admin')
          : localStorage.getItem(REMEMBER_ROLE_KEY) === 'admin');
        return;
      }
    } catch {
      // Remembering the login is optional when storage is unavailable.
    }
    if (typeof location.state?.from === 'string') {
      setIsAdmin(location.state.from.startsWith('/app/admin'));
    }
  }, [location.state]);

  useEffect(() => () => requestRef.current?.abort(), []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void login.run(async () => {
      setError(null);
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || password.length < 8) {
        setError('Vui lòng nhập email và mật khẩu có ít nhất 8 ký tự.');
        return;
      }

      const request = new AbortController();
      requestRef.current = request;
      try {
        const endpoint = isAdmin ? '/admin/auth/login' : '/auth/login';
        const { data } = await apiClient.post<{ access_token: string; role: unknown }>(
          endpoint, { email: normalizedEmail, password }, { signal: request.signal },
        );
        if (request.signal.aborted) return;
        if (!data.access_token || !isAuthRole(data.role)) {
          setError('Máy chủ trả về phiên đăng nhập không hợp lệ.');
          return;
        }

        try {
          if (rememberLogin) {
            localStorage.setItem(REMEMBER_LOGIN_KEY, 'true');
            localStorage.setItem(REMEMBER_EMAIL_KEY, normalizedEmail);
            localStorage.setItem(REMEMBER_ROLE_KEY, isAdmin ? 'admin' : 'user');
          } else {
            localStorage.removeItem(REMEMBER_LOGIN_KEY);
            localStorage.removeItem(REMEMBER_EMAIL_KEY);
            localStorage.removeItem(REMEMBER_ROLE_KEY);
          }
        } catch {
          // Continue signing in without remembering the login.
        }

        setAuth(data.access_token, data.role);
        navigate(loginDestination(data.role, location.state?.from), { replace: true });
      } catch (err: unknown) {
        if (!request.signal.aborted) {
          setError(getApiErrorMessage(err, 'Đăng nhập thất bại. Kiểm tra lại thông tin.'));
        }
      }
    });
  }

  const errorLevel =
    error && error.includes('Không kết nối được tới backend') ? 'warning' : 'danger';

  return (
    <div className="px-4 py-8 md:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <section className="hidden lg:block">
          <div className="card relative overflow-hidden p-8">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.84),rgba(255,255,255,0.72))]" />
            <div className="relative space-y-8">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/6 px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-900/8">
                  <ShieldCheck size={16} />
                  Bảo mật đăng nhập
                </span>
                <h1 className="mt-6 font-display text-5xl font-semibold leading-tight text-ink">
                  Truy cập hệ thống giám sát an toàn lái xe bằng AI.
                </h1>
                <p className="mt-4 max-w-xl text-lg leading-8 text-slate-600">
                  Theo dõi buồn ngủ theo thời gian thực, nhận cảnh báo sớm và quản lý SOS trên cùng một giao diện hiện đại.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  {
                    title: 'Camera monitoring',
                    detail: 'Webcam realtime kết hợp phân tích EAR, MAR và tư thế đầu.',
                  },
                  {
                    title: 'Role-aware access',
                    detail: 'Người dùng và quản trị viên dùng chung điểm truy cập.',
                  },
                  {
                    title: 'SOS workflow',
                    detail: 'Kích hoạt khẩn cấp, lấy vị trí và lưu lịch sử ngay tức thì.',
                  },
                  {
                    title: 'Audit-ready',
                    detail: 'Lịch sử cảnh báo, email và nhật ký hệ thống được tập trung hóa.',
                  },
                ].map((item) => (
                  <article key={item.title} className="rounded-[28px] border border-white/70 bg-white/70 p-5 shadow-panel backdrop-blur">
                    <h2 className="text-lg font-semibold text-ink">{item.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.detail}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <main className="flex min-w-0 justify-center">
          <form onSubmit={onSubmit} className="card w-full max-w-xl overflow-hidden p-6 md:p-8">
            <div className="rounded-[28px] border border-white/10 bg-[linear-gradient(145deg,#07111f_0%,#10213f_100%)] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-slate-300">TRUY CẬP HỆ THỐNG</p>
                  <h1 className="mt-3 font-display text-3xl font-semibold">Đăng nhập</h1>
                  <p className="mt-2 text-sm text-slate-300">
                    Sử dụng tài khoản người lái hoặc bật chế độ quản trị viên nếu cần.
                  </p>
                </div>
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-white/10">
                  <Fingerprint size={28} />
                </div>
              </div>
            </div>

            <fieldset className="mt-6 min-w-0 space-y-5" disabled={login.pending} aria-busy={login.pending}>
              {location.state?.expired && !error ? (
                <AlertBanner level="warning" title="Phiên đăng nhập đã hết hiệu lực"
                  description="Đăng nhập lại để tiếp tục." />
              ) : null}
              {typeof notice === 'string' && !error ? (
                <AlertBanner level="success" title="Đăng nhập" description={notice} />
              ) : null}
              {error ? (
                <AlertBanner
                  level={errorLevel}
                  title="Đăng nhập chưa thành công"
                  description={error}
                />
              ) : null}

              <div>
                <label className="label-shell" htmlFor="login-email">Email</label>
                <div className="flex items-center rounded-2xl border border-slate-200 bg-white/80 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-500/10">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center text-slate-400">
                    <Mail size={18} />
                  </span>
                  <input
                    className="min-w-0 flex-1 rounded-xl bg-transparent py-3 text-slate-700 placeholder:text-slate-500"
                    type="email"
                    id="login-email"
                    name="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="driver@example.com"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label className="label-shell" htmlFor="login-password">Mật khẩu</label>
                <div className="flex items-center rounded-2xl border border-slate-200 bg-white/80 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-500/10">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center text-slate-400">
                    <KeyRound size={18} />
                  </span>
                  <input
                    className="min-w-0 flex-1 rounded-xl bg-transparent py-3 text-slate-700 placeholder:text-slate-500"
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
                    name="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 rounded-[28px] border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isAdmin}
                    onChange={(e) => setIsAdmin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-ink"
                  />
                  Đăng nhập quản trị viên
                </label>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={rememberLogin}
                    onChange={(e) => setRememberLogin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-ink"
                  />
                  Ghi nhớ email và loại đăng nhập
                </label>
                <p className="text-xs leading-5 text-slate-500">
                  Hệ thống chỉ ghi nhớ email và vai trò, không lưu mật khẩu trên trình duyệt.
                </p>
              </div>

              <button type="submit" className="primary-btn w-full rounded-[24px] py-4 text-base">
                {login.pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
              </button>

              {!isAdmin ? (
                <p className="text-center text-sm text-slate-600">
                  Chưa có tài khoản?{' '}
                  <Link to="/register" className="font-semibold text-ink underline-offset-4 hover:underline">
                    Đăng ký ngay
                  </Link>
                </p>
              ) : null}
            </fieldset>
          </form>
        </main>
      </div>
    </div>
  );
}
