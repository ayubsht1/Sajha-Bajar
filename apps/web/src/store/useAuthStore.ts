import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '@/src/types';
import { INITIAL_USERS } from '@/src/data/mockData';
import { generateId } from '@/src/lib/utils';

interface AuthState {
  currentUser: User | null;
  users: User[];
  isAuthenticated: boolean;
  login: (email: string, password: string) => { ok: boolean; error?: string; user?: User };
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role?: UserRole;
  }) => { ok: boolean; error?: string; user?: User };
  quickLoginAsRole: (role: UserRole, vendorId?: string) => User;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'phone' | 'email'>>) => void;
  toggleUserStatus: (userId: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: INITIAL_USERS[0],
      users: INITIAL_USERS,
      isAuthenticated: true,

      login: (email, _password) => {
        const normalized = email.trim().toLowerCase();
        const found = get().users.find((u) => u.email.toLowerCase() === normalized);
        if (!found) {
          return {
            ok: false,
            error: 'No account found with that email. Try a demo account or register.',
          };
        }
        if (found.status === 'Suspended') {
          return {
            ok: false,
            error: 'This account is currently suspended. Please contact support.',
          };
        }
        set({ currentUser: found, isAuthenticated: true });
        return { ok: true, user: found };
      },

      register: ({ name, email, phone, role = 'customer' }) => {
        const normalized = email.trim().toLowerCase();
        const exists = get().users.some((u) => u.email.toLowerCase() === normalized);
        if (exists) {
          return { ok: false, error: 'An account with this email already exists.' };
        }
        const newUser: User = {
          id: generateId('usr'),
          name: name.trim(),
          email: normalized,
          phone: phone.trim(),
          role,
          status: 'Active',
          joinedDate: new Date().toISOString().slice(0, 10),
        };
        set((state) => ({
          users: [newUser, ...state.users],
          currentUser: newUser,
          isAuthenticated: true,
        }));
        return { ok: true, user: newUser };
      },

      quickLoginAsRole: (role, vendorId) => {
        const target =
          get().users.find(
            (u) => u.role === role && (!vendorId || u.vendorId === vendorId)
          ) || get().users[0];
        set({ currentUser: target, isAuthenticated: true });
        return target;
      },

      updateProfile: (updates) => {
        set((state) => {
          if (!state.currentUser) return state;
          const updated = { ...state.currentUser, ...updates };
          return {
            currentUser: updated,
            users: state.users.map((u) => (u.id === updated.id ? updated : u)),
          };
        });
      },

      toggleUserStatus: (userId) => {
        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId
              ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
              : u
          ),
        }));
      },

      logout: () => set({ currentUser: null, isAuthenticated: false }),
    }),
    {
      name: 'sajhabazaar-auth-v1',
    }
  )
);
