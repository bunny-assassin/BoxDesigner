// Box planner — space-constraint solver (JS port of backend/box/planner.js).

/**
 * Given a target net internal volume and optional max external dimensions,
 * compute panel dimensions and report whether the volume is achievable.
 *
 * constraints = { max_width_mm?, max_height_mm?, max_depth_mm? }
 */
export function solveBox(targetVolumeLiters, constraints = {}, materialMm = 18.0) {
  const t = materialMm;
  const maxW = constraints.max_width_mm;
  const maxH = constraints.max_height_mm;
  const maxD = constraints.max_depth_mm;

  let extW;
  let extH;
  let extD;

  if (maxW && maxH && maxD) {
    const intWc = maxW - 2 * t;
    const intHc = maxH - 2 * t;
    const intDc = maxD - 2 * t;
    const achievable = (intWc * intHc * intDc) / 1_000_000;
    if (achievable < targetVolumeLiters) {
      return {
        fits: false,
        achievable_volume_liters: round(achievable, 2),
        message: `Space too small. Max achievable volume is ${achievable.toFixed(
          1
        )}L, need ${targetVolumeLiters.toFixed(1)}L.`,
      };
    }
    extW = maxW;
    extH = maxH;
    extD = maxD;
  } else {
    [extW, extH, extD] = goldenRatioBox(targetVolumeLiters, t);
  }

  const intW = extW - 2 * t;
  const intH = extH - 2 * t;
  const intD = extD - 2 * t;
  const netVolume = (intW * intH * intD) / 1_000_000;

  const panels = computePanels(extW, extH, extD, t);
  const bracing = suggestBracing(intW, intH, intD);

  return {
    fits: true,
    net_volume_liters: round(netVolume, 2),
    external: { width: extW, height: extH, depth: extD },
    internal: { width: round(intW, 1), height: round(intH, 1), depth: round(intD, 1) },
    material_thickness_mm: t,
    panels,
    bracing,
    total_material_area_sqft: totalAreaSqft(panels),
  };
}

/** Box with proportions roughly W:H:D = 0.618:1:0.618 (wide golden ratio). */
export function goldenRatioBox(volumeLiters, t) {
  const vCm3 = volumeLiters * 1000;
  const h = Math.pow(vCm3 / (0.618 * 0.618), 1 / 3) * 10; // mm
  const w = h * 0.618;
  const d = h * 0.618;
  return [Math.round(w + 2 * t), Math.round(h + 2 * t), Math.round(d + 2 * t)];
}

function computePanels(extW, extH, extD, t) {
  return [
    { label: 'Front / Baffle', qty: 1, width: extW, height: extH, notes: 'Cut driver cutout here' },
    { label: 'Back', qty: 1, width: extW, height: extH, notes: 'Terminal cup / port here' },
    { label: 'Top', qty: 1, width: extW, height: extD, notes: '' },
    { label: 'Bottom', qty: 1, width: extW, height: extD, notes: '' },
    { label: 'Left side', qty: 1, width: extD - 2 * t, height: extH - 2 * t, notes: '' },
    { label: 'Right side', qty: 1, width: extD - 2 * t, height: extH - 2 * t, notes: '' },
  ];
}

function suggestBracing(iw, ih, id) {
  const suggestions = [];
  if (iw > 300) {
    suggestions.push({
      plane: 'horizontal',
      position: 'mid-width',
      note: 'Add horizontal brace at half-width to reduce panel resonance',
    });
  }
  if (ih > 400) {
    suggestions.push({
      plane: 'vertical',
      position: 'mid-height',
      note: 'Add vertical brace at half-height',
    });
  }
  return suggestions;
}

function totalAreaSqft(panels) {
  const totalMm2 = panels.reduce((acc, p) => acc + p.qty * p.width * p.height, 0);
  return round(totalMm2 / 92903, 2); // mm² → sq ft
}

function round(v, d) {
  const p = Math.pow(10, d);
  return Math.round(v * p) / p;
}
