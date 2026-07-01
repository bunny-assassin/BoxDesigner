// Core Thiele/Small acoustic engine (JS port of backend/acoustic/engine.py).
//
// Each enclosure model computes a complex transfer function H(jω) plus cone
// excursion. All richer output curves (phase, group delay, impedance, port
// velocity, PR, EQ) are derived in ./outputs.js from the same complex H.
//
// All math is SI internally; display-unit conversions happen at the API layer.

import {
  fromImag,
  cones,
  mul,
  div,
  add,
  addScalar,
  scale,
  powInt,
  abs,
} from './complex.js';

const RHO = 1.18; // air density kg/m³
const C_SOUND = 343.0; // m/s

/**
 * Compute the raw enclosure transfer function + excursion for a driver.
 * Returns { freqs, H, excursion_mm, ...scalars }.
 */
export function computeEnclosure(driver, enclosure, freqs) {
  switch (enclosure.type) {
    case 'sealed':
      return sealed(driver, enclosure, freqs);
    case 'vented':
      return vented(driver, enclosure, freqs);
    case 'bandpass4':
      return bandpass4th(driver, enclosure, freqs);
    case 'bandpass6':
      return bandpass6th(driver, enclosure, freqs);
    case 'pr':
      return passiveRadiator(driver, enclosure, freqs);
    default:
      return sealed(driver, enclosure, freqs);
  }
}

// ---------------------------------------------------------------------------
// Sealed box — second-order high-pass
// ---------------------------------------------------------------------------

export function sealed(driver, enc, freqs) {
  const { fs, qts, vas, mms, bl, re } = driver;
  const pe = enc.power_watts ?? 1.0;
  const vb = enc.volume_liters;

  const alpha = vas / vb;
  const qtc = qts * Math.sqrt(1 + alpha);
  const fc = fs * Math.sqrt(1 + alpha);

  // s = j * f / fc
  const s = fromImag(freqs.map((f) => f / fc));
  const s2 = powInt(s, 2);
  // H = s² / (s² + s/Qtc + 1)
  const denom = addScalar(add(s2, scale(s, 1 / qtc)), 1);
  const H = div(s2, denom);

  const excursion_mm = coneExcursion(freqs, H, driver, pe);

  return {
    freqs,
    H,
    excursion_mm,
    fc: round(fc, 2),
    qtc: round(qtc, 3),
    fb: null,
  };
}

// ---------------------------------------------------------------------------
// Vented box (bass reflex) — fourth-order high-pass
// ---------------------------------------------------------------------------

export function vented(driver, enc, freqs) {
  const { fs, qts, vas, mms, bl, re } = driver;
  const pe = enc.power_watts ?? 1.0;
  const vb = enc.volume_liters;
  const fb = enc.fb_hz ?? 35.0;

  const h = fb / fs;
  const alpha = vas / vb;

  // s = j * f / fs  (normalized to driver Fs)
  const s = fromImag(freqs.map((f) => f / fs));

  // Fourth-order high-pass alignment coefficients
  const A = 1 / qts;
  const B = 1 + alpha + h * h;
  const C = h * h / qts + (alpha * h * h) / qts;
  const D = h * h;

  const s4 = powInt(s, 4);
  const s3 = powInt(s, 3);
  const s2 = powInt(s, 2);

  // denom = s⁴ + A·s³ + B·s² + C·s + D
  let denom = s4;
  denom = add(denom, scale(s3, A));
  denom = add(denom, scale(s2, B));
  denom = add(denom, scale(s, C));
  denom = addScalar(denom, D);

  const H = div(s4, denom);
  const excursion_mm = coneExcursion(freqs, H, driver, pe);

  return {
    freqs,
    H,
    excursion_mm,
    fb: round(fb, 2),
    qtc: null,
  };
}

// ---------------------------------------------------------------------------
// 4th-order bandpass — sealed rear chamber (HP) × ported front chamber (LP)
// ---------------------------------------------------------------------------

export function bandpass4th(driver, enc, freqs) {
  const { fs, qts, vas } = driver;
  const pe = enc.power_watts ?? 1.0;
  const vbRear = enc.rear_volume_liters ?? enc.volume_liters ?? 30;
  const fbFront = enc.fb_hz ?? 45.0;

  // Rear sealed chamber sets the high-pass corner
  const alphaR = vas / vbRear;
  const fcR = fs * Math.sqrt(1 + alphaR);
  const qtcR = qts * Math.sqrt(1 + alphaR);

  const sHp = fromImag(freqs.map((f) => f / fcR));
  const sHp2 = powInt(sHp, 2);
  const Hhp = div(sHp2, addScalar(add(sHp2, scale(sHp, 1 / qtcR)), 1));

  // Front ported chamber sets a second-order low-pass around fb
  const qLp = enc.front_q ?? 0.7;
  const sLp = fromImag(freqs.map((f) => f / fbFront));
  const sLp2 = powInt(sLp, 2);
  const Hlp = div(cones(freqs.length), addScalar(add(sLp2, scale(sLp, 1 / qLp)), 1));

  const H = mul(Hhp, Hlp);
  const excursion_mm = coneExcursion(freqs, H, driver, pe);

  return {
    freqs,
    H,
    excursion_mm,
    fb: round(fbFront, 2),
    fc: round(fcR, 2),
    qtc: null,
  };
}

// ---------------------------------------------------------------------------
// 6th-order bandpass — both chambers ported (HP×BP shaping)
// ---------------------------------------------------------------------------

export function bandpass6th(driver, enc, freqs) {
  const { fs, qts, vas } = driver;
  const pe = enc.power_watts ?? 1.0;
  const vbRear = enc.rear_volume_liters ?? enc.volume_liters ?? 30;
  const fbRear = enc.fb_rear_hz ?? 30.0;
  const fbFront = enc.fb_front_hz ?? enc.fb_hz ?? 55.0;

  // Rear ported chamber → 4th-order-style high-pass
  const alphaR = vas / vbRear;
  const hR = fbRear / fs;
  const s = fromImag(freqs.map((f) => f / fs));
  const s4 = powInt(s, 4);
  const s3 = powInt(s, 3);
  const s2 = powInt(s, 2);
  const A = 1 / qts;
  const B = 1 + alphaR + hR * hR;
  const C = (hR * hR) / qts + (alphaR * hR * hR) / qts;
  const D = hR * hR;
  let denomHp = s4;
  denomHp = add(denomHp, scale(s3, A));
  denomHp = add(denomHp, scale(s2, B));
  denomHp = add(denomHp, scale(s, C));
  denomHp = addScalar(denomHp, D);
  const Hhp = div(s4, denomHp);

  // Front ported chamber → second-order low-pass
  const qLp = enc.front_q ?? 0.7;
  const sLp = fromImag(freqs.map((f) => f / fbFront));
  const sLp2 = powInt(sLp, 2);
  const Hlp = div(cones(freqs.length), addScalar(add(sLp2, scale(sLp, 1 / qLp)), 1));

  const H = mul(Hhp, Hlp);
  const excursion_mm = coneExcursion(freqs, H, driver, pe);

  return {
    freqs,
    H,
    excursion_mm,
    fb: round(fbFront, 2),
    fb_rear: round(fbRear, 2),
    qtc: null,
  };
}

// ---------------------------------------------------------------------------
// Passive radiator — 4th-order high-pass with a notch at the PR resonance
// ---------------------------------------------------------------------------

export function passiveRadiator(driver, enc, freqs) {
  const { fs, qts, vas } = driver;
  const pe = enc.power_watts ?? 1.0;
  const vb = enc.volume_liters;

  // PR resonance frequency (the system notch)
  const mmp = enc.pr_mass_kg ?? 0.1;
  const cmp = enc.pr_cms ?? 1e-3;
  const fp = enc.fp_hz ?? 1 / (2 * Math.PI * Math.sqrt(mmp * cmp));

  const alpha = vas / vb;
  // Box tuning behaves like a vented alignment tuned near fp
  const fb = fp;
  const h = fb / fs;

  const s = fromImag(freqs.map((f) => f / fs));
  const s4 = powInt(s, 4);
  const s3 = powInt(s, 3);
  const s2 = powInt(s, 2);
  const A = 1 / qts;
  const B = 1 + alpha + h * h;
  const C = (h * h) / qts + (alpha * h * h) / qts;
  const D = h * h;
  let denom = s4;
  denom = add(denom, scale(s3, A));
  denom = add(denom, scale(s2, B));
  denom = add(denom, scale(s, C));
  denom = addScalar(denom, D);

  // Numerator gets a notch at fp: (s² + (ωp/ωs)²)
  const wpNorm = fp / fs;
  const numer = add(s2, cScalarArray(freqs.length, wpNorm * wpNorm));
  const H = div(mul(numer, s2), denom);

  const excursion_mm = coneExcursion(freqs, H, driver, pe);

  return {
    freqs,
    H,
    excursion_mm,
    fb: round(fb, 2),
    fp: round(fp, 2),
    qtc: null,
  };
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/**
 * Cone excursion (mm) vs frequency.
 * displacement = (force / (Mms · ω²)) · |H| · 1000
 * force = Bl · sqrt(P / Re)
 */
export function coneExcursion(freqs, H, driver, pe) {
  const mmsKg = driver.mms * 1e-3;
  const bl = driver.bl;
  const re = driver.re;
  const force = bl * Math.sqrt(pe / re);
  const absH = abs(H);
  return freqs.map((f, i) => {
    const omega = 2 * Math.PI * f;
    return (force / (mmsKg * omega * omega + 1e-12)) * absH[i] * 1000;
  });
}

/** Real-valued constant complex array (imag=0). */
function cScalarArray(n, value) {
  return { re: new Array(n).fill(value), im: new Array(n).fill(0) };
}

function round(v, d) {
  if (v == null || !isFinite(v)) return v;
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}

/** Find the -3 dB point relative to the passband max. */
export function findFn(freqs, spl, dropDb) {
  const passbandRef = Math.max(...spl);
  const target = passbandRef - dropDb;
  for (let i = 0; i < freqs.length; i++) {
    if (spl[i] >= target) return round(freqs[i], 2);
  }
  return null;
}
