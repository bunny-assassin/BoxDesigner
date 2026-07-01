// Complex-number array math — a lightweight NumPy replacement for the
// acoustic engine. A "complex array" (CArr) is represented as
// { re: number[], im: number[] } of equal length.
//
// All engine transfer functions operate on these arrays elementwise.

/** Create a complex array of zeros of length n. */
export function czeros(n) {
  return { re: new Array(n).fill(0), im: new Array(n).fill(0) };
}

/** Create a complex array of ones of length n. */
export function cones(n) {
  return { re: new Array(n).fill(1), im: new Array(n).fill(0) };
}

/** Build a complex array from a real array (imag = 0). */
export function fromReal(arr) {
  return { re: Array.from(arr, Number), im: new Array(arr.length).fill(0) };
}

/** Build a pure-imaginary complex array from a real array. */
export function fromImag(arr) {
  return { re: new Array(arr.length).fill(0), im: Array.from(arr, Number) };
}

/** Length of a complex array. */
export function clen(z) {
  return z.re.length;
}

/** Elementwise complex addition. */
export function add(a, b) {
  const n = a.re.length;
  const re = new Array(n);
  const im = new Array(n);
  for (let i = 0; i < n; i++) {
    re[i] = a.re[i] + b.re[i];
    im[i] = a.im[i] + b.im[i];
  }
  return { re, im };
}

/** Elementwise complex subtraction (a - b). */
export function sub(a, b) {
  const n = a.re.length;
  const re = new Array(n);
  const im = new Array(n);
  for (let i = 0; i < n; i++) {
    re[i] = a.re[i] - b.re[i];
    im[i] = a.im[i] - b.im[i];
  }
  return { re, im };
}

/** Elementwise complex multiplication. */
export function mul(a, b) {
  const n = a.re.length;
  const re = new Array(n);
  const im = new Array(n);
  for (let i = 0; i < n; i++) {
    const ar = a.re[i];
    const ai = a.im[i];
    const br = b.re[i];
    const bi = b.im[i];
    re[i] = ar * br - ai * bi;
    im[i] = ar * bi + ai * br;
  }
  return { re, im };
}

/** Elementwise complex division (a / b). */
export function div(a, b) {
  const n = a.re.length;
  const re = new Array(n);
  const im = new Array(n);
  for (let i = 0; i < n; i++) {
    const ar = a.re[i];
    const ai = a.im[i];
    const br = b.re[i];
    const bi = b.im[i];
    const denom = br * br + bi * bi || 1e-30;
    re[i] = (ar * br + ai * bi) / denom;
    im[i] = (ai * br - ar * bi) / denom;
  }
  return { re, im };
}

/** Add a real scalar to every element. */
export function addScalar(a, s) {
  return { re: a.re.map((v) => v + s), im: a.im.slice() };
}

/** Add a complex scalar {re, im} to every element. */
export function addComplexScalar(a, sr, si) {
  return { re: a.re.map((v) => v + sr), im: a.im.map((v) => v + si) };
}

/** Multiply every element by a real scalar. */
export function scale(a, s) {
  return { re: a.re.map((v) => v * s), im: a.im.map((v) => v * s) };
}

/** Multiply every element by a per-element real array. */
export function mulReal(a, realArr) {
  const n = a.re.length;
  const re = new Array(n);
  const im = new Array(n);
  for (let i = 0; i < n; i++) {
    re[i] = a.re[i] * realArr[i];
    im[i] = a.im[i] * realArr[i];
  }
  return { re, im };
}

/** Integer power of each element (n >= 0). */
export function powInt(a, p) {
  if (p === 0) return cones(a.re.length);
  let result = { re: a.re.slice(), im: a.im.slice() };
  for (let k = 1; k < p; k++) {
    result = mul(result, a);
  }
  return result;
}

/** Reciprocal 1/z of every element. */
export function reciprocal(a) {
  return div(cones(a.re.length), a);
}

/** k / z where k is a real scalar. */
export function realOverComplex(k, a) {
  const kk = fromReal(new Array(a.re.length).fill(k));
  return div(kk, a);
}

/** Magnitude |z| as a real array. */
export function abs(a) {
  const n = a.re.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = Math.hypot(a.re[i], a.im[i]);
  }
  return out;
}

/** Phase angle (radians) as a real array. */
export function angle(a) {
  const n = a.re.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = Math.atan2(a.im[i], a.re[i]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Real-array helpers (NumPy-style utilities used throughout the engine)
// ---------------------------------------------------------------------------

/** logspace(a, b, n): n points logarithmically spaced between 10^a and 10^b. */
export function logspace(startExp, stopExp, n) {
  const out = new Array(n);
  if (n === 1) {
    out[0] = Math.pow(10, startExp);
    return out;
  }
  const step = (stopExp - startExp) / (n - 1);
  for (let i = 0; i < n; i++) {
    out[i] = Math.pow(10, startExp + step * i);
  }
  return out;
}

/** Logarithmically spaced frequency axis between f0 and f1 (Hz). */
export function logFreqs(f0, f1, n) {
  return logspace(Math.log10(f0), Math.log10(f1), n);
}

/** Elementwise 20*log10(|x| + eps). */
export function toDb(realArr, eps = 1e-12) {
  return realArr.map((v) => 20 * Math.log10(Math.abs(v) + eps));
}

/** Elementwise natural map helper. */
export function mapReal(realArr, fn) {
  return realArr.map(fn);
}

/**
 * Unwrap a phase array (radians), mirroring numpy.unwrap.
 * Removes discontinuities greater than pi by adding multiples of 2*pi.
 */
export function unwrap(phase) {
  const out = phase.slice();
  let correction = 0;
  const TWO_PI = 2 * Math.PI;
  for (let i = 1; i < out.length; i++) {
    let delta = phase[i] - phase[i - 1];
    if (delta > Math.PI) correction -= TWO_PI;
    else if (delta < -Math.PI) correction += TWO_PI;
    out[i] = phase[i] + correction;
  }
  return out;
}

/**
 * Numerical gradient dy/dx using central differences (numpy.gradient).
 * x and y are equal-length real arrays.
 */
export function gradient(y, x) {
  const n = y.length;
  const out = new Array(n);
  if (n === 1) {
    out[0] = 0;
    return out;
  }
  // Forward difference at start
  out[0] = (y[1] - y[0]) / (x[1] - x[0]);
  // Backward difference at end
  out[n - 1] = (y[n - 1] - y[n - 2]) / (x[n - 1] - x[n - 2]);
  // Central differences in interior
  for (let i = 1; i < n - 1; i++) {
    out[i] = (y[i + 1] - y[i - 1]) / (x[i + 1] - x[i - 1]);
  }
  return out;
}

/** Elementwise minimum with a scalar. */
export function minimumScalar(realArr, s) {
  return realArr.map((v) => Math.min(v, s));
}

/** Convert radians array to degrees. */
export function toDegrees(radArr) {
  return radArr.map((v) => (v * 180) / Math.PI);
}
