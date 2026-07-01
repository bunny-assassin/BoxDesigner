// Simulation orchestrator (JS port of the updated compute_response()).
// Combines the enclosure transfer function with an optional EQ/filter chain
// and derives the full WinISD-parity output set.

import { logFreqs, mul, cones, abs } from './complex.js';
import { computeEnclosure, findFn } from './engine.js';
import {
  transferFunctionPhaseDeg,
  groupDelayMs,
  splCurve,
  xmaxLimitedPower,
  maximumSpl,
  impedanceCurve,
  impedancePhaseDeg,
  amplifierVaCurve,
  portVelocityCurve,
  portGainCurve,
  computePortTransferFunction,
  prTransferFunctionMagnitude,
  prTransferFunctionPhase,
  prConeExcursion,
  filterChainResponse,
  eqFilterMagnitude,
  eqFilterPhase,
  eqFilterGroupDelay,
} from './outputs.js';

/**
 * Run a full acoustic simulation.
 *
 * @param {object} driver     T/S parameters
 * @param {object} enclosure  enclosure config (type, volume_liters, fb_hz, power_watts, port, ...)
 * @param {Array}  filters    optional EQ/filter chain
 * @param {[number,number]} freqRange
 * @param {number} nPoints
 * @returns {object} curves + scalar annotations
 */
export function computeResponse(
  driver,
  enclosure,
  filters = null,
  freqRange = [10, 1000],
  nPoints = 500
) {
  const freqs = logFreqs(freqRange[0], freqRange[1], nPoints);

  // 1. Raw enclosure transfer function (complex)
  const raw = computeEnclosure(driver, enclosure, freqs);
  const H = raw.H;

  // 2. Apply EQ/filter chain
  const Heq =
    filters && filters.length ? filterChainResponse(freqs, filters) : cones(freqs.length);
  const Htotal = mul(H, Heq);

  const power = enclosure.power_watts ?? 1.0;
  const spl = splCurve(freqs, Htotal, driver, power);

  const tfMag = abs(Htotal).map((m) => 20 * Math.log10(m + 1e-12));

  const output = {
    freq: freqs,

    // SPL
    spl,
    spl_max: maximumSpl(freqs, Htotal, driver),

    // Transfer function
    tf_magnitude: tfMag,
    tf_phase: transferFunctionPhaseDeg(Htotal),

    // Group delay
    group_delay_ms: groupDelayMs(freqs, Htotal),

    // Power limits
    max_power_w: xmaxLimitedPower(freqs, Htotal, driver),

    // Cone excursion
    excursion_mm: raw.excursion_mm,

    // Impedance
    impedance: impedanceCurve(freqs, driver, enclosure),
    impedance_phase: impedancePhaseDeg(freqs, driver, enclosure),

    // Amplifier VA
    amplifier_va: amplifierVaCurve(freqs, driver, enclosure, power),

    // Scalars
    fc: raw.fc ?? null,
    qtc: raw.qtc ?? null,
    fb: raw.fb ?? null,
    fp: raw.fp ?? null,
    f3: findFn(freqs, spl, 3),
    f6: findFn(freqs, spl, 6),
    f10: findFn(freqs, spl, 10),
    xmax_mm: driver.xmax,
  };

  // 4. Port-specific curves (vented + bandpass)
  if (
    (enclosure.type === 'vented' ||
      enclosure.type === 'bandpass4' ||
      enclosure.type === 'bandpass6') &&
    enclosure.port
  ) {
    const Hport = computePortTransferFunction(freqs, enclosure);
    const HportTotal = mul(Hport, Heq);
    output.port_rear_velocity = portVelocityCurve(
      freqs,
      Htotal,
      driver,
      enclosure,
      enclosure.port
    );
    output.port_rear_gain = portGainCurve(freqs, Htotal, HportTotal);
    if (enclosure.front_port) {
      output.port_front_velocity = portVelocityCurve(
        freqs,
        Htotal,
        driver,
        enclosure,
        enclosure.front_port
      );
      output.port_front_gain = portGainCurve(freqs, Htotal, HportTotal);
    }
  }

  // 6. PR-specific curves
  if (enclosure.type === 'pr') {
    output.pr_tf_magnitude = prTransferFunctionMagnitude(freqs, driver, enclosure);
    output.pr_tf_phase = prTransferFunctionPhase(freqs, driver, enclosure);
    output.pr_excursion_mm = prConeExcursion(freqs, Htotal, driver, enclosure);
  }

  // 7. EQ/filter curves
  if (filters && filters.length) {
    output.eq_tf_magnitude = eqFilterMagnitude(freqs, filters);
    output.eq_tf_phase = eqFilterPhase(freqs, filters);
    output.eq_group_delay_ms = eqFilterGroupDelay(freqs, filters);
  }

  return output;
}

/**
 * Suggest an optimal net volume (liters) for the chosen alignment.
 * Sealed → target Qtc (default 0.707, maximally-flat B2).
 * Vented → maximally-flat SBB4 approximation (Vb ≈ Vas · Qts^2.87 · 15).
 */
export function suggestOptimalVolume(driver, type = 'vented', targetQtc = 0.707) {
  const { vas, qts } = driver;
  if (type === 'sealed') {
    // Qtc = Qts·sqrt(1+alpha) → alpha = (Qtc/Qts)² - 1 ; Vb = Vas/alpha
    const ratio = targetQtc / qts;
    const alpha = ratio * ratio - 1;
    if (alpha <= 0) return { volume_liters: round(vas * 2, 1), note: 'Qts already high; large box.' };
    return { volume_liters: round(vas / alpha, 1), qtc: targetQtc };
  }
  // Vented: classic quasi-Butterworth QB3 approximation
  const vb = 15 * vas * Math.pow(qts, 2.87);
  const fb = round(driver.fs * Math.pow(vas / vb, 0.32), 1);
  return { volume_liters: round(vb, 1), fb_hz: fb };
}

function round(v, d) {
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}
