import { createBrowserRouter, isRouteErrorResponse, Link, Outlet, useRouteError } from 'react-router-dom';

import { RequireSession } from './guards';
import { AppShell } from '../layouts/AppShell';
import { AuthGatewayPage } from '../pages/auth/AuthGatewayPage';

function RouteLoading() {
  return <p role="status" className="card mx-auto mt-6 max-w-xl p-6 text-slate-700">Đang tải trang…</p>;
}

function PageUnavailable() {
  const error = useRouteError();
  const missing = !error || (isRouteErrorResponse(error) && error.status === 404);
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <section className="card space-y-4 p-6">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {missing ? 'Không tìm thấy trang' : 'Không thể mở trang'}
        </h1>
        <p className="text-slate-700">
          {missing ? 'Kiểm tra lại địa chỉ hoặc quay về trang chủ.' : 'Tải lại trang để thử kết nối lại.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className="ghost-btn" to="/">Về trang chủ</Link>
          {!missing && (
            <button type="button" className="primary-btn" onClick={() => window.location.reload()}>
              Tải lại trang
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

export const router = createBrowserRouter([
  {
    element: <Outlet />,
    errorElement: <PageUnavailable />,
    hydrateFallbackElement: <RouteLoading />,
    children: [
      { index: true, element: <AuthGatewayPage /> },
      { path: '/login', lazy: async () => ({ Component: (await import('../pages/auth/LoginPage')).LoginPage }) },
      { path: '/register', lazy: async () => ({ Component: (await import('../pages/auth/RegisterPage')).RegisterPage }) },
      {
        element: <RequireSession audience="user" />,
        children: [
          {
            path: '/app',
            element: <AppShell />,
            children: [
              { index: true, lazy: async () => ({ Component: (await import('../pages/user/DashboardPage')).DashboardPage }) },
              { path: 'profile', lazy: async () => ({ Component: (await import('../pages/user/ProfilePage')).ProfilePage }) },
              { path: 'history', lazy: async () => ({ Component: (await import('../pages/user/HistoryPage')).HistoryPage }) },
            ],
          },
        ],
      },
      {
        element: <RequireSession audience="admin" />,
        children: [
          {
            path: '/app/admin',
            element: <AppShell />,
            children: [
              { index: true, lazy: async () => ({ Component: (await import('../pages/admin/AdminDashboardPage')).AdminDashboardPage }) },
              { path: 'manage', lazy: async () => ({ Component: (await import('../pages/admin/AdminManagementPage')).AdminManagementPage }) },
            ],
          },
        ],
      },
      { path: '*', element: <PageUnavailable /> },
    ],
  },
]);
