// Unit conversion + formatting helpers.
//
// The app stores and computes everything in SI/metric internally
// (volumes in liters, lengths in mm) per the spec. These helpers convert
// to/from the user's chosen display units at the UI boundary only.

export const L_PER_FT3 = 28.316846592;
export const MM_PER_IN = 25.4;
export const CM2_PER_IN2 = 6.4516;
export const SQFT_PER_SQM = 10.763910417;

// --- Volume: liters (base) <-> cubic feet ---

export function litersToDisplay(liters, unit) {
  if (liters == null) return null;
  return unit === 'ft3' ? liters / L_PER_FT3 : liters;
}

export function litersFromDisplay(value, unit) {
  if (value == null) return null;
  return unit === 'ft3' ? value * L_PER_FT3 : value;
}

export function volumeLabel(unit) {
  return unit === 'ft3' ? 'ft³' : 'L';
}

// --- Length: mm (base) <-> inches ---

export function mmToDisplay(mm, unit) {
  if (mm == null) return null;
  return unit === 'in' ? mm / MM_PER_IN : mm;
}

export function mmFromDisplay(value, unit) {
  if (value == null) return null;
  return unit === 'in' ? value * MM_PER_IN : value;
}

export function lengthLabel(unit) {
  return unit === 'in' ? 'in' : 'mm';
}

// --- Area: cm² (base) <-> in² ---

export function cm2ToDisplay(cm2, unit) {
  if (cm2 == null) return null;
  return unit === 'in' ? cm2 / CM2_PER_IN2 : cm2;
}

export function areaCm2Label(unit) {
  return unit === 'in' ? 'in²' : 'cm²';
}

// --- Sheet area: reported by the planner in sq ft ---

export function sqftToDisplay(sqft, unit) {
  if (sqft == null) return null;
  return unit === 'in' ? sqft : sqft / SQFT_PER_SQM; // metric -> m²
}

export function sheetAreaLabel(unit) {
  return unit === 'in' ? 'ft²' : 'm²';
}

// --- Formatting ---

const DEFAULT_DECIMALS = { L: 1, ft3: 2, mm: 0, in: 2 };

export function round(v, d) {
  if (v == null || !Number.isFinite(v)) return v;
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}

export function decimalsFor(unit) {
  return DEFAULT_DECIMALS[unit] ?? 2;
}

/** Format a metric length (mm) for display in the chosen unit. */
export function formatLength(mm, unit) {
  if (mm == null || !Number.isFinite(mm)) return '—';
  if (unit === 'in') return `${round(mm / MM_PER_IN, 2)} in`;
  return `${round(mm, 0)} mm`;
}

/** Format a length in feet + inches (imperial) or mm (metric) — handy for box dims. */
export function formatLengthFtIn(mm, unit) {
  if (mm == null || !Number.isFinite(mm)) return '—';
  if (unit !== 'in') return `${round(mm, 0)} mm`;
  const totalIn = mm / MM_PER_IN;
  const ft = Math.floor(totalIn / 12);
  const inch = round(totalIn - ft * 12, 1);
  if (ft <= 0) return `${round(totalIn, 1)}"`;
  return `${ft}' ${inch}"`;
}

/** Format a metric volume (liters) for display in the chosen unit. */
export function formatVolume(liters, unit) {
  if (liters == null || !Number.isFinite(liters)) return '—';
  const v = litersToDisplay(liters, unit);
  return `${round(v, decimalsFor(unit))} ${volumeLabel(unit)}`;
}

/** Format three metric dimensions (mm) as "W × H × D" in the chosen unit. */
export function formatDims(w, h, d, unit) {
  const f = (x) => (unit === 'in' ? round(x / MM_PER_IN, 1) : round(x, 0));
  return `${f(w)} × ${f(h)} × ${f(d)} ${lengthLabel(unit)}`;
}
