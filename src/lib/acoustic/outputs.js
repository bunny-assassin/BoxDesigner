// Output curve derivations (JS port of backend/acoustic/outputs.py).
// Every curve is extracted from the complex transfer function H(jω).

import {
  fromImag,
  cones,
  mul,
  div,
  add,
  addScalar,
  scale,
  powInt,
  reciprocal,
  realOverComplex,
  abs,
  angle,
  unwrap,
  gradient,
  toDegrees,
  minimumScalar,
} from './complex.js';
import { roundArea } from './port.js';

const RHO = 1.18;
const C_SOUND = 343.0;

// ---------------------------------------------------------------------------
// Phase and group delay
// ---------------------------------------------------------------------------

export function transferFunctionPhaseDeg(H) {
  return toDegrees(unwrap(angle(H)));
}

export function groupDelayMs(freqs, H) {
  const omega = freqs.map((f) => 2 * Math.PI * f);
  const phaseRad = unwrap(angle(H));
  const gdS = gradient(phaseRad, omega).map((v) => -v);
  return gdS.map((v) => v * 1000);
}

// ---------------------------------------------------------------------------
// SPL and power limits
// ---------------------------------------------------------------------------

export function splCurve(freqs, H, driver, powerWatts) {
  const splRef = driver.sensitivity ?? 85.0;
  const absH = abs(H);
  const pTerm = 10 * Math.log10(Math.max(powerWatts, 1e-6));
  return absH.map((m) => splRef + 20 * Math.log10(m + 1e-12) + pTerm);
}

export function xmaxLimitedPower(freqs, H, driver) {
  const bl = driver.bl;
  const re = driver.re;
  const mms = driver.mms * 1e-3;
  const xmax = driver.xmax * 1e-3;
  const absH = abs(H);
  const k = bl / Math.sqrt(re);
  const pe = driver.pe ?? 1000.0;
  const pMax = freqs.map((f, i) => {
    const omega = 2 * Math.PI * f;
    const ah = absH[i] + 1e-12;
    const v = (xmax * mms * omega * omega) / (k * ah);
    return v * v;
  });
  return minimumScalar(pMax, pe);
}

export function maximumSpl(freqs, H, driver) {
  const pMax = xmaxLimitedPower(freqs, H, driver);
  const splRef = driver.sensitivity ?? 85.0;
  const absH = abs(H);
  return absH.map(
    (m, i) => splRef + 20 * Math.log10(m + 1e-12) + 10 * Math.log10(pMax[i] + 1e-12)
  );
}

// ---------------------------------------------------------------------------
// Impedance
// ---------------------------------------------------------------------------

function buildImpedance(freqs, driver, enc) {
  const re = driver.re;
  const le = (driver.le ?? 0.5) * 1e-3;
  const bl = driver.bl;
  const mms = driver.mms * 1e-3;
  const cms = (driver.cms ?? 1.0) * 1e-3; // spec is mm/N → m/N
  const rms = driver.rms ?? 1.0;
  const sd = (driver.sd ?? 100) * 1e-4;

  const omega = freqs.map((f) => 2 * Math.PI * f);
  const s = fromImag(omega); // s = jω

  // Mechanical impedance: Rms + s·Mms + 1/(s·Cms)
  let Zmech = add(addScalar(scale(s, mms), rms), reciprocal(scale(s, cms)));

  if (enc.type === 'sealed') {
    const vb = enc.volume_liters / 1000;
    const kEnc = (RHO * C_SOUND * C_SOUND * sd * sd) / vb;
    // + k_enc / s
    Zmech = add(Zmech, realOverComplex(kEnc, s));
  } else if (enc.type === 'vented' || enc.type === 'pr') {
    const vb = enc.volume_liters / 1000;
    const fb = enc.fb_hz ?? enc.fp_hz ?? 35.0;
    const wb = 2 * Math.PI * fb;
    const kEnc = (RHO * C_SOUND * C_SOUND * sd * sd) / vb;
    // port bypass = wb² / (s² + wb²)
    const s2 = powInt(s, 2);
    const portBypass = div(
      { re: new Array(freqs.length).fill(wb * wb), im: new Array(freqs.length).fill(0) },
      addScalar(s2, wb * wb)
    );
    // (1 - port_bypass)
    const oneMinus = add(cones(freqs.length), scale(portBypass, -1));
    // k_enc/s * (1 - bypass)
    const term = mul(realOverComplex(kEnc, s), oneMinus);
    Zmech = add(Zmech, term);
  }

  // Motional impedance reflected to electrical side
  const Zmot = realOverComplex(bl * bl, Zmech);
  // Z = Re + s·Le + Zmot
  const Zele = addScalar(scale(s, le), re);
  return add(Zele, Zmot);
}

export function impedanceCurve(freqs, driver, enc) {
  return abs(buildImpedance(freqs, driver, enc));
}

export function impedancePhaseDeg(freqs, driver, enc) {
  return toDegrees(unwrap(angle(buildImpedance(freqs, driver, enc))));
}

// ---------------------------------------------------------------------------
// Amplifier apparent load (VA)
// ---------------------------------------------------------------------------

export function amplifierVaCurve(freqs, driver, enc, powerWatts) {
  const reDc = driver.re;
  const zMag = impedanceCurve(freqs, driver, enc);
  return zMag.map((z) => (powerWatts * z) / reDc);
}

// ---------------------------------------------------------------------------
// Port velocity and gain
// ---------------------------------------------------------------------------

export function portVelocityCurve(freqs, H, driver, enc, port) {
  const sd = (driver.sd ?? 100) * 1e-4;
  const bl = driver.bl;
  const re = driver.re;
  const mms = driver.mms * 1e-3;
  const pe = enc.power_watts ?? 1.0;

  let ap;
  const numPorts = port.num_ports ?? 1;
  if ((port.shape ?? 'round') === 'round') {
    ap = roundArea(port.diameter_mm) * numPorts;
  } else {
    ap = ((port.width_mm / 1000) * (port.height_mm / 1000)) * numPorts;
  }

  const absH = abs(H);
  const force = bl * Math.sqrt(pe / re);
  return freqs.map((f, i) => {
    const omega = 2 * Math.PI * f;
    const xCone = (force / (mms * omega * omega + 1e-12)) * absH[i];
    const uCone = xCone * omega * sd;
    return uCone / ap;
  });
}

export function portGainCurve(freqs, H, Hport) {
  const absH = abs(H);
  const absHp = abs(Hport);
  return absH.map((m, i) => 20 * Math.log10(absHp[i] / (m + 1e-12) + 1e-12));
}

export function computePortTransferFunction(freqs, enc) {
  const fb = enc.fb_hz ?? 35.0;
  const qb = enc.port_q ?? 0.7;
  const wb = 2 * Math.PI * fb;
  const s = fromImag(freqs.map((f) => 2 * Math.PI * f));
  const s2 = powInt(s, 2);
  // H_port = s² / (s² + s·(wb/Qb) + wb²)
  const denom = addScalar(add(s2, scale(s, wb / qb)), wb * wb);
  return div(s2, denom);
}

// ---------------------------------------------------------------------------
// Passive radiator
// ---------------------------------------------------------------------------

export function prTransferFunction(freqs, driver, enc) {
  const mmp = enc.pr_mass_kg ?? 0.1;
  const cmp = enc.pr_cms ?? 1e-3;
  const rmp = enc.pr_rms ?? 1.0;

  const fp = enc.fp_hz ?? 1 / (2 * Math.PI * Math.sqrt(mmp * cmp));
  const qp = (1 / rmp) * Math.sqrt(mmp / cmp);
  const wp = 2 * Math.PI * fp;

  const s = fromImag(freqs.map((f) => 2 * Math.PI * f));
  const s2 = powInt(s, 2);
  const denom = addScalar(add(s2, scale(s, wp / qp)), wp * wp);
  const numer = { re: new Array(freqs.length).fill(wp * wp), im: new Array(freqs.length).fill(0) };
  return div(numer, denom);
}

export function prTransferFunctionMagnitude(freqs, driver, enc) {
  const Hpr = prTransferFunction(freqs, driver, enc);
  return abs(Hpr).map((m) => 20 * Math.log10(m + 1e-12));
}

export function prTransferFunctionPhase(freqs, driver, enc) {
  const Hpr = prTransferFunction(freqs, driver, enc);
  return toDegrees(unwrap(angle(Hpr)));
}

export function prConeExcursion(freqs, H, driver, enc) {
  const Hpr = prTransferFunction(freqs, driver, enc);
  const sd = (driver.sd ?? 100) * 1e-4;
  const sp = (enc.pr_sd_cm2 ?? driver.sd ?? 100) * 1e-4;
  const bl = driver.bl;
  const re = driver.re;
  const mms = driver.mms * 1e-3;
  const pe = enc.power_watts ?? 1.0;
  const force = bl * Math.sqrt(pe / re);
  const absH = abs(H);
  const absHpr = abs(Hpr);
  return freqs.map((f, i) => {
    const omega = 2 * Math.PI * f;
    const xCone = (force / (mms * omega * omega + 1e-12)) * absH[i];
    const xPr = xCone * absHpr[i] * (sd / sp);
    return xPr * 1000;
  });
}

// ---------------------------------------------------------------------------
// EQ / filter chain (biquad + analog Butterworth)
// ---------------------------------------------------------------------------

// Small scalar complex helpers for per-element filter evaluation.
const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cDiv = (a, b) => {
  const d = b.re * b.re + b.im * b.im || 1e-30;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};

/** Normalized Butterworth (left half plane) poles for order n. */
function butterworthPoles(n) {
  const poles = [];
  for (let k = 1; k <= n; k++) {
    const theta = Math.PI / 2 + (Math.PI * (2 * k - 1)) / (2 * n);
    poles.push({ re: Math.cos(theta), im: Math.sin(theta) });
  }
  return poles;
}

/** Evaluate an analog Butterworth high-pass of order n at s (scalar complex). */
function butterworthHpAt(s, wc, poles) {
  // Highpass transform: x = wc / s ; H = 1 / B_n(x)
  const x = cDiv({ re: wc, im: 0 }, s);
  let B = { re: 1, im: 0 };
  for (const p of poles) {
    B = cMul(B, cSub(x, p));
  }
  return cDiv({ re: 1, im: 0 }, B);
}

/**
 * Cascade a list of filters and return combined complex H_eq(jω).
 * Supported types: highpass, lowpass, peaking, highshelf, lowshelf, notch,
 * linkwitz_transform, butterworth_hp, lr_hp.
 */
export function filterChainResponse(freqs, filters) {
  const n = freqs.length;
  const re = new Array(n).fill(1);
  const im = new Array(n).fill(0);

  for (const filt of filters) {
    const ftype = filt.type;
    const fc = filt.fc ?? 80.0;
    const q = filt.q ?? 0.707;
    const gain = filt.gain_db ?? 0.0;
    const order = filt.order ?? 2;
    const poles = ftype === 'butterworth_hp' || ftype === 'lr_hp' ? butterworthPoles(ftype === 'lr_hp' ? Math.max(1, Math.floor(order / 2)) : order) : null;

    for (let i = 0; i < n; i++) {
      const w = 2 * Math.PI * freqs[i];
      const s = { re: 0, im: w };
      let H;

      if (ftype === 'highpass') {
        const wc = 2 * Math.PI * fc;
        // 2nd-order Butterworth-style HP with Q
        const s2 = cMul(s, s);
        const num = s2;
        const den = cAdd(cAdd(s2, { re: (wc / q) * 0, im: 0 }), { re: 0, im: 0 });
        // den = s² + (wc/q)·s + wc²
        const denom = cAdd(cAdd(s2, cMul({ re: wc / q, im: 0 }, s)), { re: wc * wc, im: 0 });
        H = cDiv(num, denom);
      } else if (ftype === 'lowpass') {
        const wc = 2 * Math.PI * fc;
        const s2 = cMul(s, s);
        const denom = cAdd(cAdd(s2, cMul({ re: wc / q, im: 0 }, s)), { re: wc * wc, im: 0 });
        H = cDiv({ re: wc * wc, im: 0 }, denom);
      } else if (ftype === 'peaking') {
        const wc = 2 * Math.PI * fc;
        const A = Math.pow(10, gain / 40);
        const bw = wc / q;
        const s2 = cMul(s, s);
        const num = cAdd(cAdd(s2, cMul({ re: bw * A, im: 0 }, s)), { re: wc * wc, im: 0 });
        const den = cAdd(cAdd(s2, cMul({ re: bw / A, im: 0 }, s)), { re: wc * wc, im: 0 });
        H = cDiv(num, den);
      } else if (ftype === 'notch') {
        const wc = 2 * Math.PI * fc;
        const bw = wc / q;
        const s2 = cMul(s, s);
        const num = cAdd(s2, { re: wc * wc, im: 0 });
        const den = cAdd(cAdd(s2, cMul({ re: bw, im: 0 }, s)), { re: wc * wc, im: 0 });
        H = cDiv(num, den);
      } else if (ftype === 'highshelf') {
        const wc = 2 * Math.PI * fc;
        const A = Math.pow(10, gain / 40);
        const s2 = cMul(s, s);
        const rt = Math.sqrt(2 * A) * wc;
        const num = cMul({ re: A, im: 0 }, cAdd(cAdd(s2, cMul({ re: rt, im: 0 }, s)), { re: A * wc * wc, im: 0 }));
        const den = cAdd(cAdd(cMul({ re: A, im: 0 }, s2), cMul({ re: rt, im: 0 }, s)), { re: wc * wc, im: 0 });
        H = cDiv(num, den);
      } else if (ftype === 'lowshelf') {
        const wc = 2 * Math.PI * fc;
        const A = Math.pow(10, gain / 40);
        const s2 = cMul(s, s);
        const rt = Math.sqrt(2 * A) * wc;
        const num = cMul({ re: A, im: 0 }, cAdd(cAdd(cMul({ re: A, im: 0 }, s2), cMul({ re: rt, im: 0 }, s)), { re: wc * wc, im: 0 }));
        const den = cAdd(cAdd(s2, cMul({ re: rt, im: 0 }, s)), { re: A * wc * wc, im: 0 });
        H = cDiv(num, den);
      } else if (ftype === 'linkwitz_transform') {
        const w0 = 2 * Math.PI * filt.f0;
        const q0 = filt.q0;
        const wp = 2 * Math.PI * filt.fp;
        const qp = filt.qp;
        const s2 = cMul(s, s);
        const num = cAdd(cAdd(s2, cMul({ re: w0 / q0, im: 0 }, s)), { re: w0 * w0, im: 0 });
        const den = cAdd(cAdd(s2, cMul({ re: wp / qp, im: 0 }, s)), { re: wp * wp, im: 0 });
        H = cDiv(num, den);
      } else if (ftype === 'butterworth_hp') {
        const wc = 2 * Math.PI * fc;
        H = butterworthHpAt(s, wc, poles);
      } else if (ftype === 'lr_hp') {
        const wc = 2 * Math.PI * fc;
        const single = butterworthHpAt(s, wc, poles);
        H = cMul(single, single); // Linkwitz-Riley = Butterworth²
      } else {
        H = { re: 1, im: 0 };
      }

      const nr = re[i] * H.re - im[i] * H.im;
      const ni = re[i] * H.im + im[i] * H.re;
      re[i] = nr;
      im[i] = ni;
    }
  }

  return { re, im };
}

export function eqFilterMagnitude(freqs, filters) {
  const Heq = filterChainResponse(freqs, filters);
  return abs(Heq).map((m) => 20 * Math.log10(m + 1e-12));
}

export function eqFilterPhase(freqs, filters) {
  const Heq = filterChainResponse(freqs, filters);
  return toDegrees(unwrap(angle(Heq)));
}

export function eqFilterGroupDelay(freqs, filters) {
  const Heq = filterChainResponse(freqs, filters);
  return groupDelayMs(freqs, Heq);
}
