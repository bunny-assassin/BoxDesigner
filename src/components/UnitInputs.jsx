'use client';

import { useEffect, useState } from 'react';
import { useUnitsStore } from '@/store/useUnitsStore';
import {
  litersToDisplay,
  litersFromDisplay,
  mmToDisplay,
  mmFromDisplay,
  volumeLabel,
  lengthLabel,
  decimalsFor,
  round,
} from '@/lib/units';

// Shared controlled numeric input that displays in `unit` but reports the base
// (metric) value via onBase. Local text state keeps typing smooth; it resyncs
// when the base value or the unit changes externally.
function UnitNumberInput({ base, unit, toDisplay, fromDisplay, decimals, step, onBase, className }) {
  const [text, setText] = useState(() =>
    base == null ? '' : String(round(toDisplay(base, unit), decimals))
  );

  useEffect(() => {
    const disp = base == null ? '' : round(toDisplay(base, unit), decimals);
    const cur = text === '' ? null : Number(text);
    const tol = Math.pow(10, -decimals) / 2;
    if (disp === '') {
      if (text !== '') setText('');
    } else if (cur == null || Number.isNaN(cur) || Math.abs(cur - disp) > tol) {
      setText(String(disp));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, unit]);

  function handleChange(e) {
    const v = e.target.value;
    setText(v);
    if (v === '') {
      onBase(null);
      return;
    }
    const n = Number(v);
    if (!Number.isNaN(n)) onBase(fromDisplay(n, unit));
  }

  return (
    <input
      className={className ?? 'input'}
      type="number"
      step={step}
      value={text}
      onChange={handleChange}
    />
  );
}

/** Volume input (base value in liters). */
export function VolumeInput({ liters, onLiters, className }) {
  const unit = useUnitsStore((s) => s.volumeUnit);
  return (
    <UnitNumberInput
      base={liters}
      unit={unit}
      toDisplay={litersToDisplay}
      fromDisplay={litersFromDisplay}
      decimals={decimalsFor(unit)}
      step={unit === 'ft3' ? 0.05 : 0.5}
      onBase={onLiters}
      className={className}
    />
  );
}

/** Length input (base value in mm). */
export function LengthInput({ mm, onMm, className, step }) {
  const unit = useUnitsStore((s) => s.lengthUnit);
  return (
    <UnitNumberInput
      base={mm}
      unit={unit}
      toDisplay={mmToDisplay}
      fromDisplay={mmFromDisplay}
      decimals={decimalsFor(unit)}
      step={step ?? (unit === 'in' ? 0.1 : 1)}
      onBase={onMm}
      className={className}
    />
  );
}

export function useVolumeUnitLabel() {
  return volumeLabel(useUnitsStore((s) => s.volumeUnit));
}

export function useLengthUnitLabel() {
  return lengthLabel(useUnitsStore((s) => s.lengthUnit));
}
