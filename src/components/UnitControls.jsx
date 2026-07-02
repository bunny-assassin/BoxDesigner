'use client';

import { useEffect } from 'react';
import { useUnitsStore } from '@/store/useUnitsStore';

function Toggle({ value, options, onChange }) {
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-base-500">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`px-2 py-1 text-xs transition-colors ${
            value === o.id ? 'bg-accent text-white' : 'bg-base-700 text-slate-300 hover:bg-base-600'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function UnitControls() {
  const volumeUnit = useUnitsStore((s) => s.volumeUnit);
  const lengthUnit = useUnitsStore((s) => s.lengthUnit);
  const setVolumeUnit = useUnitsStore((s) => s.setVolumeUnit);
  const setLengthUnit = useUnitsStore((s) => s.setLengthUnit);
  const hydrate = useUnitsStore((s) => s.hydrate);

  // Load persisted preference after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div className="flex items-center gap-2">
      <Toggle
        value={volumeUnit}
        onChange={setVolumeUnit}
        options={[
          { id: 'L', label: 'L' },
          { id: 'ft3', label: 'ft³' },
        ]}
      />
      <Toggle
        value={lengthUnit}
        onChange={setLengthUnit}
        options={[
          { id: 'mm', label: 'mm' },
          { id: 'in', label: 'in' },
        ]}
      />
    </div>
  );
}
