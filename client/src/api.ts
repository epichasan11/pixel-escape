// Thin client for the PIXEL ESCAPE API (Express, Cloudflare Worker, or the device-local store in the iOS app).
import type { AuthUser, EscapeEntry, SaveData } from './types';
import { ApiError } from './api-error';
import { isOfflineMode, localApi } from './local-api';

export { ApiError };
export { isOfflineMode };

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'include',
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
    });
  } catch {
    throw new ApiError('network', 'Server nicht erreichbar. Bitte prüfe deine Verbindung.', 0);
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* non-json */ }
  if (!res.ok) {
    throw new ApiError(data?.error || 'server_error', data?.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.', res.status);
  }
  return data as T;
}

export const api = {
  me: () => (isOfflineMode() ? localApi.me() : request<{ user: AuthUser | null }>('/api/auth/me')),
  register: (username: string, password: string) =>
    (isOfflineMode()
      ? localApi.register(username, password)
      : request<{ user: AuthUser }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) })),
  login: (username: string, password: string) =>
    (isOfflineMode()
      ? localApi.login(username, password)
      : request<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })),
  logout: () => (isOfflineMode() ? localApi.logout() : request<{ ok: true }>('/api/auth/logout', { method: 'POST' })),
  getSave: () => (isOfflineMode() ? localApi.getSave() : request<{ save: SaveData | null; updatedAt: number | null }>('/api/save')),
  putSave: (save: SaveData) =>
    (isOfflineMode() ? localApi.putSave(save) : request<{ ok: true; updatedAt: number }>('/api/save', { method: 'PUT', body: JSON.stringify({ save }) })),
  postEscape: (mapId: string, routeId: string, seconds: number) =>
    (isOfflineMode()
      ? localApi.postEscape(mapId, routeId, seconds)
      : request<{ ok: true }>('/api/escapes', { method: 'POST', body: JSON.stringify({ mapId, routeId, seconds }) })),
  getEscapes: (mapId?: string) =>
    (isOfflineMode()
      ? localApi.getEscapes(mapId)
      : request<{ entries: EscapeEntry[] }>(`/api/escapes${mapId ? `?map=${encodeURIComponent(mapId)}` : ''}`)),
};
