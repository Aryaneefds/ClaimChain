// ClaimChain Frontend - Claims Store (Zustand)
// =============================================
//
// Manages claims data state.

import { create } from 'zustand';
import type { Claim, ClaimTimeline, Pagination } from '../types';
import * as api from '../utils/api';

interface ClaimsState {
  claims: Claim[];
  currentClaim: Claim | null;
  currentTimeline: ClaimTimeline | null;
  pagination: Pagination | null;
  isLoading: boolean;
  error: string | null;

  fetchClaims: (page?: number, pageSize?: number) => Promise<void>;
  fetchClaim: (claimId: string) => Promise<void>;
  fetchTimeline: (claimId: string) => Promise<void>;
  clearCurrent: () => void;
  clearError: () => void;
}

export const useClaimsStore = create<ClaimsState>((set) => ({
  claims: [],
  currentClaim: null,
  currentTimeline: null,
  pagination: null,
  isLoading: false,
  error: null,

  fetchClaims: async (page = 1, pageSize = 20) => {
    set({ isLoading: true, error: null });

    try {
      const response = await api.getClaims(page, pageSize);
      set({
        claims: response.claims,
        pagination: response.pagination,
        isLoading: false,
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch claims',
      });
    }
  },

  fetchClaim: async (claimId: string) => {
    set({ isLoading: true, error: null });

    try {
      const claim = await api.getClaim(claimId);
      set({ currentClaim: claim, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch claim',
      });
    }
  },

  fetchTimeline: async (claimId: string) => {
    set({ isLoading: true, error: null });

    try {
      const timeline = await api.getClaimTimeline(claimId);
      set({ currentTimeline: timeline, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch timeline',
      });
    }
  },

  clearCurrent: () => set({ currentClaim: null, currentTimeline: null }),

  clearError: () => set({ error: null }),
}));
