import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { type AuthRole, useAuthStore } from '../store/auth';

export function homeForRole(role: AuthRole) {
  return role === 'user' ? '/app' : '/app/admin';
}

export function loginDestination(role: AuthRole, from: unknown) {
  if (typeof from === 'string') {
    const pathname = from.split(/[?#]/, 1)[0];
    const allowed = role === 'user'
      ? ['/app', '/app/profile', '/app/history']
      : ['/app/admin', '/app/admin/manage'];
    if (allowed.includes(pathname)) return from;
  }
  return homeForRole(role);
}

function SessionQueries() {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
  }));
  return <QueryClientProvider client={client}><Outlet /></QueryClientProvider>;
}

export function RequireSession({ audience }: { audience: 'user' | 'admin' }) {
  const token = useAuthStore((state) => state.token);
  const role = useAuthStore((state) => state.role);
  const sessionEnd = useAuthStore((state) => state.sessionEnd);
  const { pathname, search, hash } = useLocation();

  if (!token || role === 'guest') {
    const from = !sessionEnd || sessionEnd.expired ? pathname + search + hash : undefined;
    return <Navigate to="/login" replace state={{ from, notice: sessionEnd?.notice, expired: sessionEnd?.expired }} />;
  }

  if ((audience === 'user') !== (role === 'user')) {
    return <Navigate to={homeForRole(role)} replace />;
  }

  return <SessionQueries key={token} />;
}
