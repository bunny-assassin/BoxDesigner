'use client';

import { useState } from 'react';
import { useProjectStore } from '@/store/useProjectStore';

const FILTER_TYPES = [
  { id: 'highpass', label: 'High-pass (subsonic)', fields: ['fc', 'q'] },
  { id: 'lowpass', label: 'Low-pass', fields: ['fc', 'q'] },
  { id: 'butterworth_hp', label: 'Butterworth HP', fields: ['fc', 'order'] },
  { id: 'lr_hp', label: 'Linkwitz-Riley HP', fields: ['fc', 'order'] },
  { id: 'peaking', label: 'Parametric peak/dip', fields: ['fc', 'q', 'gain_db'] },
  { id: 'highshelf', label: 'High shelf', fields: ['fc', 'gain_db'] },
  { id: 'lowshelf', label: 'Low shelf', fields: ['fc', 'gain_db'] },
  { id: 'notch', label: 'Notch', fields: ['fc', 'q'] },
  { id: 'linkwitz_transform', label: 'Linkwitz Transform', fields: ['f0', 'q0', 'fp', 'qp'] },
];

const DEFAULTS = {
  highpass: { fc: 20, q: 0.707 },
  lowpass: { fc: 100, q: 0.707 },
  butterworth_hp: { fc: 20, order: 2 },
  lr_hp: { fc: 20, order: 4 },
  peaking: { fc: 45, q: 1.2, gain_db: 3 },
  highshelf: { fc: 100, gain_db: 3 },
  lowshelf: { fc: 80, gain_db: 3 },
  notch: { fc: 60, q: 4 },
  linkwitz_transform: { f0: 40, q0: 0.7, fp: 25, qp: 0.707 },
};

const FIELD_LABEL = {
  fc: 'Fc (Hz)',
  q: 'Q',
  gain_db: 'Gain (dB)',
  order: 'Order',
  f0: 'F0 (Hz)',
  q0: 'Q0',
  fp: 'Fp (Hz)',
  qp: 'Qp',
};

export default function EQPanel() {
  const filters = useProjectStore((s) => s.filters);
  const addFilter = useProjectStore((s) => s.addFilter);
  const updateFilter = useProjectStore((s) => s.updateFilter);
  const removeFilter = useProjectStore((s) => s.removeFilter);
  const reorderFilters = useProjectStore((s) => s.reorderFilters);
  const enc = useProjectStore((s) => s.enclosure);
  const [picking, setPicking] = useState(false);

  const availableTypes = FILTER_TYPES.filter(
    (t) => t.id !== 'linkwitz_transform' || enc.type === 'sealed'
  );

  function add(typeId) {
    addFilter({ type: typeId, ...DEFAULTS[typeId] });
    setPicking(false);
  }

  return (
    <div className="card card-pad space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-100">EQ / Filters</h3>
        <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setPicking((p) => !p)}>
          + Add filter
        </button>
      </div>

      {picking && (
        <div className="grid gap-1 rounded-md border border-base-600 bg-base-700/50 p-2">
          {availableTypes.map((t) => (
            <button key={t.id} className="tab tab-inactive text-left" onClick={() => add(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {filters.length === 0 && <p className="text-xs text-slate-400">No filters. Cascade order = list order.</p>}

      <div className="space-y-2">
        {filters.map((f, i) => {
          const def = FILTER_TYPES.find((t) => t.id === f.type);
          return (
            <div key={i} className="rounded-md border border-base-600 bg-base-700/40 p-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">{def?.label ?? f.type}</span>
                <div className="flex gap-1">
                  <button className="text-xs text-slate-400 hover:text-slate-200" disabled={i === 0} onClick={() => reorderFilters(i, i - 1)}>
                    ↑
                  </button>
                  <button
                    className="text-xs text-slate-400 hover:text-slate-200"
                    disabled={i === filters.length - 1}
                    onClick={() => reorderFilters(i, i + 1)}
                  >
                    ↓
                  </button>
                  <button className="text-xs text-red-400 hover:text-red-300" onClick={() => removeFilter(i)}>
                    ✕
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {def?.fields.map((field) => (
                  <div key={field}>
                    <label className="label !mb-0.5 !text-[10px]">{FIELD_LABEL[field]}</label>
                    <input
                      className="input !py-1 text-xs"
                      type="number"
                      step={field === 'order' ? 1 : 0.1}
                      value={f[field] ?? ''}
                      onChange={(e) => updateFilter(i, { [field]: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
