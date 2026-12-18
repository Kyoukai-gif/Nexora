import { create } from 'zustand';
import type { UUID } from '@/types/models';

interface AuthState {
  userId: UUID | null;
  loading: boolean;
  setSession: (userId: UUID | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  loading: true,
  setSession: (userId) => set({ userId, loading: false }),
}));
