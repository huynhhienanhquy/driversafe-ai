import axios from 'axios';

import { useAuthStore } from '../store/auth';

function resolveApiBaseUrl() {
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configuredBaseUrl) {
    return configuredBaseUrl;
  }

  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const hostname = window.location.hostname || 'localhost';
    return `${protocol}//${hostname}:8000/api/v1`;
  }

  return 'http://localhost:8000/api/v1';
}

export const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token && config.url !== '/auth/login' && config.url !== '/admin/auth/login' && config.url !== '/auth/register') {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, undefined, { synchronous: true });

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const { token, logout } = useAuthStore.getState();
    if (
      token &&
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      error.config?.headers.get('Authorization') === `Bearer ${token}`
    ) {
      logout({ expired: true });
    }
    return Promise.reject(error);
  },
);
