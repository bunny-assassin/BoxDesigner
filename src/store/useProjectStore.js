// Zustand project store — in-memory session state (per spec: no localStorage).
// Holds the selected driver, enclosure config, EQ filters, simulation results,
// box plan, and the comparison overlay set.

import { create } from 'zustand';

const defaultEnclosure = {
  type: 'vented',
  volume_liters: 40,
  fb_hz: 32,
  power_watts: 100,
  port: {
    shape: 'round',
    diameter_mm: 75,
    length_mm: null,
    num_ports: 1,
  },
  // sealed
  target_qtc: 0.707,
  // bandpass / pr
  rear_volume_liters: 30,
  pr_mass_kg: 0.1,
  pr_cms: 1e-3,
  pr_rms: 1.0,
};

export const useProjectStore = create((set, get) => ({
  projectName: 'Untitled Project',
  driver: null,
  enclosure: { ...defaultEnclosure },
  filters: [],
  freqRange: [10, 500],
  nPoints: 500,

  result: null,
  boxPlan: null,
  comparisons: [], // [{ label, result }]

  setProjectName: (projectName) => set({ projectName }),
  setDriver: (driver) => set({ driver }),

  setEnclosure: (patch) =>
    set((s) => ({ enclosure: { ...s.enclosure, ...patch } })),
  setEnclosureType: (type) =>
    set((s) => ({ enclosure: { ...s.enclosure, type } })),
  setPort: (patch) =>
    set((s) => ({ enclosure: { ...s.enclosure, port: { ...s.enclosure.port, ...patch } } })),

  setFreqRange: (freqRange) => set({ freqRange }),
  setNPoints: (nPoints) => set({ nPoints }),

  addFilter: (filter) => set((s) => ({ filters: [...s.filters, filter] })),
  updateFilter: (index, patch) =>
    set((s) => ({
      filters: s.filters.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    })),
  removeFilter: (index) =>
    set((s) => ({ filters: s.filters.filter((_, i) => i !== index) })),
  reorderFilters: (from, to) =>
    set((s) => {
      const next = [...s.filters];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { filters: next };
    }),

  setResult: (result) => set({ result }),
  setBoxPlan: (boxPlan) => set({ boxPlan }),

  addComparison: (label, result) =>
    set((s) => ({
      comparisons: [...s.comparisons, { label, result }].slice(-4),
    })),
  clearComparisons: () => set({ comparisons: [] }),

  loadProjectConfig: (config) =>
    set(() => ({
      projectName: config.projectName ?? 'Untitled Project',
      driver: config.driver ?? null,
      enclosure: { ...defaultEnclosure, ...(config.enclosure ?? {}) },
      filters: config.filters ?? [],
      freqRange: config.freqRange ?? [10, 500],
      nPoints: config.nPoints ?? 500,
      boxPlan: config.boxPlan ?? null,
    })),

  exportProjectConfig: () => {
    const s = get();
    return {
      projectName: s.projectName,
      driver: s.driver,
      enclosure: s.enclosure,
      filters: s.filters,
      freqRange: s.freqRange,
      nPoints: s.nPoints,
      boxPlan: s.boxPlan,
    };
  },
}));
