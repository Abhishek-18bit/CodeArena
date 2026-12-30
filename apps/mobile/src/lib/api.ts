import { createApiClient } from '@codearena/api-client';
import { useAuthStore } from '../stores/auth.store';

declare const process: { env?: Record<string, string | undefined> } | undefined;

const API_BASE_URL = process?.env?.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000';

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { refreshToken, updateTokens, clearSession } = useAuthStore.getState();
    if (!refreshToken) {
      await clearSession();
      return null;
    }

    try {
      const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      const body = (await response.json()) as {
        success: boolean;
        data?: { accessToken: string; refreshToken: string };
      };

      if (!response.ok || !body.success || !body.data) {
        await clearSession();
        return null;
      }

      await updateTokens(body.data);
      return body.data.accessToken;
    } catch {
      await clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export const apiClient = createApiClient({
  baseUrl: API_BASE_URL,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onUnauthorized: refreshAccessToken,
});
