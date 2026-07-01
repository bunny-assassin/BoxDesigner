// Port calculator (JS port of backend/acoustic/port.py).
// Round and rectangular (slot) ports sharing the Helmholtz tuning formula.

export const C_SOUND = 343.0; // m/s at ~20°C
export const CHUFFING_THRESHOLD_MS = 17.0; // peak port air velocity limit
export const MIN_PORT_LENGTH_MM = 50.0;

// End correction coefficients
const K_FLANGED = 0.732;
const K_UNFLANGED = 0.307;

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Round port cross-sectional area (m²). */
export function roundArea(diameterMm) {
  const r = diameterMm / 1000 / 2;
  return Math.PI * r * r;
}

export function rectArea(widthMm, heightMm) {
  return (widthMm / 1000) * (heightMm / 1000);
}

function roundHydraulicRadius(diameterMm) {
  return diameterMm / 1000 / 2;
}

function rectHydraulicRadius(widthMm, heightMm) {
  const w = widthMm / 1000;
  const h = heightMm / 1000;
  return (w * h) / (w + h);
}

function endCorrectionM(hydraulicRadius, sharedWalls) {
  if (sharedWalls === 0) return 2 * K_UNFLANGED * hydraulicRadius;
  if (sharedWalls === 1) return (K_FLANGED + K_UNFLANGED) * hydraulicRadius;
  return 2 * K_FLANGED * hydraulicRadius;
}

function physicalLengthFromLeff(leffM, hydraulicRadius, sharedWalls) {
  const correction = endCorrectionM(hydraulicRadius, sharedWalls);
  return Math.max(leffM - correction, MIN_PORT_LENGTH_MM / 1000);
}

function leffFromFb(fbHz, vbLiters, areaM2Total) {
  const vb = vbLiters / 1000;
  const k = C_SOUND / (2 * Math.PI * fbHz);
  return k * k * (areaM2Total / vb);
}

function fbFromLeff(leffM, vbLiters, areaM2Total) {
  const vb = vbLiters / 1000;
  return (C_SOUND / (2 * Math.PI)) * Math.sqrt(areaM2Total / (vb * leffM));
}

function peakVelocity(sdM2, xmaxM, fbHz, areaM2Total) {
  const omegaB = 2 * Math.PI * fbHz;
  return (sdM2 * xmaxM * omegaB) / areaM2Total;
}

function round(v, d) {
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}

function makeGeometry(overrides) {
  return {
    shape: null,
    diameter_mm: null,
    width_mm: null,
    height_mm: null,
    shared_walls: 0,
    length_mm: 0,
    area_cm2: 0,
    hydraulic_radius_m: 0,
    num_ports: 1,
    fb_hz: 0,
    peak_velocity_ms: 0,
    chuffing_warning: false,
    chuffing_margin_ms: 0,
    too_short: false,
    notes: [],
    ...overrides,
  };
}

function attachVelocity(result, driver, areaTotalM2, fbHz) {
  if (!driver) return;
  const sd = driver.sd * 1e-4;
  const xmax = driver.xmax * 1e-3;
  const vel = peakVelocity(sd, xmax, fbHz, areaTotalM2);
  result.peak_velocity_ms = round(vel, 2);
  result.chuffing_warning = vel > CHUFFING_THRESHOLD_MS;
  result.chuffing_margin_ms = round(CHUFFING_THRESHOLD_MS - vel, 2);
  if (result.chuffing_warning) {
    result.notes.push(
      `Peak port velocity ${vel.toFixed(1)} m/s exceeds chuffing threshold ` +
        `(${CHUFFING_THRESHOLD_MS} m/s). Increase port area or reduce power.`
    );
  }
}

// ---------------------------------------------------------------------------
// Public solve functions
// ---------------------------------------------------------------------------

export function solveRoundPortLength({
  fb_hz,
  vb_liters,
  diameter_mm,
  num_ports = 1,
  shared_walls = 0,
  driver = null,
}) {
  const areaEach = roundArea(diameter_mm);
  const areaTotal = areaEach * num_ports;
  const rh = roundHydraulicRadius(diameter_mm);
  const leff = leffFromFb(fb_hz, vb_liters, areaTotal);
  const lpMm = physicalLengthFromLeff(leff, rh, shared_walls) * 1000;

  const result = makeGeometry({
    shape: 'round',
    diameter_mm,
    shared_walls,
    length_mm: round(lpMm, 1),
    area_cm2: round(areaEach * 1e4, 2),
    hydraulic_radius_m: rh,
    num_ports,
    fb_hz,
    too_short: lpMm < MIN_PORT_LENGTH_MM,
  });

  if (lpMm < MIN_PORT_LENGTH_MM) {
    result.notes.push(
      `Port length ${lpMm.toFixed(0)}mm is impractically short. ` +
        'Increase diameter or reduce tuning frequency.'
    );
  }
  attachVelocity(result, driver, areaTotal, fb_hz);
  return result;
}

export function solveRectPortLength({
  fb_hz,
  vb_liters,
  width_mm,
  height_mm,
  num_ports = 1,
  shared_walls = 0,
  driver = null,
}) {
  const areaEach = rectArea(width_mm, height_mm);
  const areaTotal = areaEach * num_ports;
  const rh = rectHydraulicRadius(width_mm, height_mm);
  const leff = leffFromFb(fb_hz, vb_liters, areaTotal);
  const lpMm = physicalLengthFromLeff(leff, rh, shared_walls) * 1000;

  const result = makeGeometry({
    shape: 'rectangular',
    width_mm,
    height_mm,
    shared_walls,
    length_mm: round(lpMm, 1),
    area_cm2: round(areaEach * 1e4, 2),
    hydraulic_radius_m: rh,
    num_ports,
    fb_hz,
    too_short: lpMm < MIN_PORT_LENGTH_MM,
  });

  if (lpMm < MIN_PORT_LENGTH_MM) {
    result.notes.push(
      `Port length ${lpMm.toFixed(0)}mm is very short. ` +
        'Consider reducing port height or width to increase length.'
    );
  }
  attachVelocity(result, driver, areaTotal, fb_hz);
  return result;
}

export function solveRectPortFromArea({
  fb_hz,
  vb_liters,
  area_cm2,
  aspect_ratio = 3.0,
  num_ports = 1,
  shared_walls = 0,
  driver = null,
}) {
  const areaM2 = area_cm2 * 1e-4;
  const heightM = Math.sqrt(areaM2 / aspect_ratio);
  const widthM = areaM2 / heightM;
  return solveRectPortLength({
    fb_hz,
    vb_liters,
    width_mm: widthM * 1000,
    height_mm: heightM * 1000,
    num_ports,
    shared_walls,
    driver,
  });
}

export function solveBestRectPort({
  fb_hz,
  vb_liters,
  box_internal,
  material_mm = 18.0,
  num_ports = 1,
  driver = null,
}) {
  const intW = box_internal.width;
  const intH = box_internal.height;
  const intD = box_internal.depth;

  const maxLengthMm = intD - material_mm - 50;
  const sharedWalls = 2;
  let best = null;

  for (let pwMm = 50; pwMm < intW - 100; pwMm += 5) {
    const phMm = intH;
    const areaEach = rectArea(pwMm, phMm);
    const areaTotal = areaEach * num_ports;
    const rh = rectHydraulicRadius(pwMm, phMm);
    const leff = leffFromFb(fb_hz, vb_liters, areaTotal);
    const lpMm = physicalLengthFromLeff(leff, rh, sharedWalls) * 1000;

    if (lpMm < MIN_PORT_LENGTH_MM) continue;
    if (lpMm <= maxLengthMm) {
      const vel = driver
        ? peakVelocity(driver.sd * 1e-4, driver.xmax * 1e-3, fb_hz, areaTotal)
        : 0;
      best = makeGeometry({
        shape: 'rectangular',
        width_mm: round(pwMm, 1),
        height_mm: round(phMm, 1),
        shared_walls: sharedWalls,
        length_mm: round(lpMm, 1),
        area_cm2: round(areaEach * 1e4, 2),
        hydraulic_radius_m: rh,
        num_ports,
        fb_hz,
        peak_velocity_ms: round(vel, 2),
        chuffing_warning: vel > CHUFFING_THRESHOLD_MS,
        chuffing_margin_ms: round(CHUFFING_THRESHOLD_MS - vel, 2),
      });
    }
  }

  if (!best) {
    const pwMm = intW * 0.4;
    const phMm = intH;
    const fallback = solveRectPortLength({
      fb_hz,
      vb_liters,
      width_mm: pwMm,
      height_mm: phMm,
      num_ports,
      shared_walls: sharedWalls,
      driver,
    });
    fallback.notes.push(
      `Required port length (${fallback.length_mm.toFixed(0)}mm) exceeds available box depth ` +
        `(${maxLengthMm.toFixed(0)}mm). A folded slot port or L-shaped port path is needed. ` +
        'Add a port divider panel inside the box to fold the port back on itself.'
    );
    return fallback;
  }

  attachVelocity(best, driver, rectArea(best.width_mm, best.height_mm) * num_ports, fb_hz);
  best.notes.push(
    `Slot port uses box top and bottom panels as walls (shared_walls=2). ` +
      `Internal port divider panel: ${best.width_mm.toFixed(0)}mm wide × ${intH.toFixed(0)}mm tall × ` +
      `${material_mm.toFixed(0)}mm thick.`
  );
  return best;
}

export function solveFbFromPort({ vb_liters, port_geometry, num_ports = 1, shared_walls = 0 }) {
  const shape = port_geometry.shape;
  const lpMm = port_geometry.length_mm;

  let rh;
  let areaTotal;
  if (shape === 'round') {
    rh = roundHydraulicRadius(port_geometry.diameter_mm);
    areaTotal = roundArea(port_geometry.diameter_mm) * num_ports;
  } else {
    rh = rectHydraulicRadius(port_geometry.width_mm, port_geometry.height_mm);
    areaTotal = rectArea(port_geometry.width_mm, port_geometry.height_mm) * num_ports;
  }

  const correction = endCorrectionM(rh, shared_walls);
  const leffM = lpMm / 1000 + correction;
  return round(fbFromLeff(leffM, vb_liters, areaTotal), 2);
}
