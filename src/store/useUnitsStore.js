// Global display-unit preferences. Kept separate from the project store since
// this is a UI preference, not part of the saved project. Persisted to
// localStorage so the choice sticks across reloads (guarded for SSR).

import { create } from 'zustand';

const STORAGE_KEY = 'sedt-units';

function loadInitial() {
  if (typeof window === 'undefined') return { volumeUnit: 'L', lengthUnit: 'mm' };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        volumeUnit: parsed.volumeUnit === 'ft3' ? 'ft3' : 'L',
        lengthUnit: parsed.lengthUnit === 'in' ? 'in' : 'mm',
      };
    }
  } catch {
    /* ignore */
  }
  return { volumeUnit: 'L', lengthUnit: 'mm' };
}

function persist(state) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ volumeUnit: state.volumeUnit, lengthUnit: state.lengthUnit })
    );
  } catch {
    /* ignore */
  }
}

export const useUnitsStore = create((set, get) => ({
  volumeUnit: 'L', // 'L' | 'ft3'  (starts metric; hydrated from storage on mount)
  lengthUnit: 'mm', // 'mm' | 'in'
  hydrated: false,

  hydrate: () => {
    const initial = loadInitial();
    set({ ...initial, hydrated: true });
  },

  setVolumeUnit: (volumeUnit) => {
    set({ volumeUnit });
    persist(get());
  },
  setLengthUnit: (lengthUnit) => {
    set({ lengthUnit });
    persist(get());
  },
}));
