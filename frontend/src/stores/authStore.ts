// ClaimChain Frontend - Auth Store (Zustand)
// ===========================================
//
// Manages authentication state.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Admin } from '../types';
import * as api from '../utils/api';

interface AuthState {
  admin: Admin | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      admin: null,
      token: null,
      isLoading: false,
      error: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });

        try {
          const response = await api.login(email, password);

          if (response.success) {
            localStorage.setItem('claimchain_token', response.token);
            set({
              admin: response.admin,
              token: response.token,
              isLoading: false,
            });
            return true;
          }

          set({ isLoading: false, error: 'Login failed' });
          return false;
        } catch (error) {
          set({
            isLoading: false,
            error: error instanceof Error ? error.message : 'Login failed',
          });
          return false;
        }
      },

      logout: () => {
        localStorage.removeItem('claimchain_token');
        set({ admin: null, token: null });
      },

      checkAuth: async () => {
        const token = localStorage.getItem('claimchain_token');

        if (!token) {
          set({ admin: null, token: null });
          return;
        }

        try {
          const response = await api.verifyToken();

          if (response.valid) {
            set({ admin: response.admin, token });
          } else {
            localStorage.removeItem('claimchain_token');
            set({ admin: null, token: null });
          }
        } catch {
          localStorage.removeItem('claimchain_token');
          set({ admin: null, token: null });
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'claimchain-auth',
      partialize: (state) => ({ token: state.token }),
    }
  )
);
