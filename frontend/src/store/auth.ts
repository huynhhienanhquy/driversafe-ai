import { create } from 'zustand';

export type AuthRole = 'user' | 'admin' | 'super_admin';
type Role = 'guest' | AuthRole;

const TOKEN_KEY = 'token';
const ROLE_KEY = 'role';

export function isAuthRole(role: unknown): role is AuthRole {
  return role === 'user' || role === 'admin' || role === 'super_admin';
}

function readSession(): Pick<AuthState, 'token' | 'role'> {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const role = sessionStorage.getItem(ROLE_KEY);
    if (token && isAuthRole(role)) return { token, role };
  } catch {
    // Keep the app usable when the browser blocks storage.
  }
  return { token: null, role: 'guest' };
}

interface AuthState {
  token: string | null;
  role: Role;
  sessionEnd: { expired: boolean; notice?: string } | null;
  setAuth: (token: string, role: AuthRole) => void;
  logout: (options?: { expired?: boolean; notice?: string }) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  ...readSession(),
  sessionEnd: null,
  setAuth: (token, role) => {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(ROLE_KEY, role);
    } catch {
      // The in-memory session remains available for the current visit.
    }
    removeLegacySession();
    set({ token, role, sessionEnd: null });
  },
  logout: (options) => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(ROLE_KEY);
    } catch {
      // The in-memory session still ends.
    }
    removeLegacySession();
    set({ token: null, role: 'guest', sessionEnd: { expired: options?.expired ?? false, notice: options?.notice } });
  },
}));

function removeLegacySession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
  } catch {
    // Some browser privacy settings disable local storage.
  }
}
