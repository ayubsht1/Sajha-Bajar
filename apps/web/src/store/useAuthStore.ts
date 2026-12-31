import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/src/types';
import { api, getApiErrorMessage, setAccessToken } from '@/src/services/api';

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  initializing: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; user?: User }>;
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; user?: User }>;
  initialize: () => Promise<void>;
  refreshProfile: () => Promise<User | null>;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'phone' | 'email'>>) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

function mapUser(raw: {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt?: string;
}): User {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    phone: raw.phone,
    role: raw.role.toLowerCase() as User['role'],
    status: raw.status === 'ACTIVE' ? 'Active' : 'Suspended',
    joinedDate: raw.createdAt ? raw.createdAt.slice(0, 10) : '',
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      initializing: true,

      login: async (email, password) => {
        try {
          const response = await api.post('/auth/login', { email: email.trim(), password });
          setAccessToken(response.data.data.accessToken);
          const mapped = mapUser(response.data.data.user);
          set({ currentUser: mapped, isAuthenticated: true, initializing: false });
          return { ok: true, user: mapped };
        } catch (error) {
          return { ok: false, error: getApiErrorMessage(error, 'Sign in failed.') };
        }
      },

      register: async ({ name, email, phone, password }) => {
        try {
          await api.post('/auth/register', { name, email, phone, password });
          return get().login(email, password);
        } catch (error) {
          return { ok: false, error: getApiErrorMessage(error, 'Could not create account.') };
        }
      },

      initialize: async () => {
        try {
          const response = await api.post('/auth/refresh');
          setAccessToken(response.data.data.accessToken);
          await get().refreshProfile();
        } catch {
          setAccessToken(null);
          set({ currentUser: null, isAuthenticated: false, initializing: false });
        }
      },

      refreshProfile: async () => {
        try {
          const response = await api.get('/auth/me');
          const mapped = mapUser(response.data.data);
          set({ currentUser: mapped, isAuthenticated: true, initializing: false });
          return mapped;
        } catch {
          setAccessToken(null);
          set({ currentUser: null, isAuthenticated: false, initializing: false });
          return null;
        }
      },

      updateProfile: async (updates) => {
        try {
          const response = await api.patch('/account/me', updates);
          set({ currentUser: mapUser(response.data.data) });
          return { ok: true };
        } catch (error) {
          return { ok: false, error: getApiErrorMessage(error, 'Could not update profile.') };
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } finally {
          setAccessToken(null);
          set({ currentUser: null, isAuthenticated: false, initializing: false });
        }
      },
    }),
    {
      name: 'sajhabazaar-auth-v1',
      partialize: (state) => ({
        currentUser: state.currentUser,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
