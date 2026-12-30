import type { AuthResult, AuthTokens, UserProfile } from '@codearena/shared-types';
import { create } from 'zustand';
import { deleteStorageItem, getStorageItem, setStorageItem } from '../lib/storage';

const ACCESS_TOKEN_KEY = 'codearena.accessToken';
const REFRESH_TOKEN_KEY = 'codearena.refreshToken';
const USER_KEY = 'codearena.user';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (auth: AuthResult) => Promise<void>;
  updateTokens: (tokens: AuthTokens) => Promise<void>;
  updateUser: (user: UserProfile) => Promise<void>;
  clearSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isHydrated: false,

  async hydrate() {
    try {
      const [accessToken, refreshToken, rawUser] = await Promise.all([
        getStorageItem(ACCESS_TOKEN_KEY),
        getStorageItem(REFRESH_TOKEN_KEY),
        getStorageItem(USER_KEY),
      ]);

      const user = rawUser ? (JSON.parse(rawUser) as UserProfile) : null;
      set({ accessToken, refreshToken, user, isHydrated: true });
    } catch {
      set({ accessToken: null, refreshToken: null, user: null, isHydrated: true });
    }
  },

  async setSession(auth: AuthResult) {
    await Promise.all([
      setStorageItem(ACCESS_TOKEN_KEY, auth.accessToken),
      setStorageItem(REFRESH_TOKEN_KEY, auth.refreshToken),
      setStorageItem(USER_KEY, JSON.stringify(auth.user)),
    ]);
    set({
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
      user: auth.user,
    });
  },

  async updateTokens(tokens: AuthTokens) {
    await Promise.all([
      setStorageItem(ACCESS_TOKEN_KEY, tokens.accessToken),
      setStorageItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
    ]);
    set({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  },

  async updateUser(user: UserProfile) {
    await setStorageItem(USER_KEY, JSON.stringify(user));
    set({ user });
  },

  async clearSession() {
    await Promise.all([
      deleteStorageItem(ACCESS_TOKEN_KEY),
      deleteStorageItem(REFRESH_TOKEN_KEY),
      deleteStorageItem(USER_KEY),
    ]);
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));
