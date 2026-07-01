// T/S parameter validation. Warns (does not block) on unusual values,
// per the spec's guidance (e.g. Qts > 2.0 is unusual but allowed).

export const DRIVER_FIELDS = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'manufacturer', label: 'Manufacturer', type: 'text' },
  { key: 'size_inches', label: 'Size (in)', type: 'number', step: 0.5 },
  {
    key: 'type',
    label: 'Type',
    type: 'select',
    options: ['woofer', 'subwoofer', 'midwoofer', 'fullrange'],
  },
  { key: 'fs', label: 'Fs (Hz)', type: 'number', required: true, step: 0.1 },
  { key: 'qts', label: 'Qts', type: 'number', required: true, step: 0.001 },
  { key: 'qes', label: 'Qes', type: 'number', step: 0.001 },
  { key: 'qms', label: 'Qms', type: 'number', step: 0.01 },
  { key: 'vas', label: 'Vas (L)', type: 'number', required: true, step: 0.1 },
  { key: 'xmax', label: 'Xmax (mm)', type: 'number', required: true, step: 0.1 },
  { key: 're', label: 'Re (Ω)', type: 'number', required: true, step: 0.1 },
  { key: 'le', label: 'Le (mH)', type: 'number', step: 0.01 },
  { key: 'sd', label: 'Sd (cm²)', type: 'number', step: 1 },
  { key: 'bl', label: 'Bl (Tm)', type: 'number', step: 0.1 },
  { key: 'mms', label: 'Mms (g)', type: 'number', step: 0.1 },
  { key: 'cms', label: 'Cms (mm/N)', type: 'number', step: 0.01 },
  { key: 'rms', label: 'Rms (Ns/m)', type: 'number', step: 0.01 },
  { key: 'pe', label: 'Pe (W)', type: 'number', step: 1 },
  { key: 'sensitivity', label: 'Sensitivity (dB)', type: 'number', step: 0.1 },
  { key: 'impedance', label: 'Impedance (Ω)', type: 'number', step: 1 },
  { key: 'notes', label: 'Notes', type: 'text' },
];

const REQUIRED = ['name', 'fs', 'qts', 'vas', 'xmax', 're'];

export function validateDriver(driver) {
  const errors = {};
  const warnings = [];

  for (const key of REQUIRED) {
    const v = driver[key];
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v))) {
      errors[key] = 'Required';
    }
  }

  if (num(driver.qts) > 2.0) warnings.push('Qts > 2.0 is unusual — double-check the value.');
  if (num(driver.qts) > 0 && num(driver.qts) < 0.1) warnings.push('Qts < 0.1 is very low — double-check.');
  if (num(driver.fs) > 0 && num(driver.fs) < 10) warnings.push('Fs below 10 Hz is unusual.');
  if (num(driver.fs) > 200 && driver.type === 'subwoofer') warnings.push('Fs above 200 Hz is high for a subwoofer.');
  if (num(driver.re) > 0 && num(driver.re) > num(driver.impedance) && driver.impedance) {
    warnings.push('Re exceeds nominal impedance — verify.');
  }
  if (num(driver.vas) > 0 && num(driver.vas) > 1000) warnings.push('Vas > 1000 L is very large — verify units.');

  return { valid: Object.keys(errors).length === 0, errors, warnings };
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Coerce string form fields into typed driver record. */
export function coerceDriver(raw) {
  const out = {};
  for (const f of DRIVER_FIELDS) {
    const v = raw[f.key];
    if (f.type === 'number') {
      out[f.key] = v === '' || v === undefined || v === null ? null : Number(v);
    } else {
      out[f.key] = v ?? '';
    }
  }
  return out;
}
