import { create } from 'zustand';

interface GamificationState {
  xpBuffer: number;
  lastCelebration: string | null;
  addXp: (amount: number) => void;
  flushXp: () => number;
  celebrate: (key: string) => void;
}

export const useGamificationStore = create<GamificationState>((set) => ({
  xpBuffer: 0,
  lastCelebration: null,
  addXp: (amount) => set((s) => ({ xpBuffer: s.xpBuffer + amount })),
  flushXp: (): number => {
    const amount: number = useGamificationStore.getState().xpBuffer;
    set({ xpBuffer: 0 });
    return amount;
  },
  celebrate: (key) => set({ lastCelebration: key }),
}));
