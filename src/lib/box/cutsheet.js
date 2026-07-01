// Cut sheet generators — SVG (client/server) and DXF (client-side dxf-writer).
// JS port of backend/box/cutsheet.py, plus a DXF path replacing ezdxf.

/**
 * Generate a labeled SVG cut sheet showing all panels to scale.
 * Panels arranged in wrapping rows with dimensions annotated.
 */
export function generateSvgCutsheet(panels, scale = 0.25) {
  const MARGIN = 40;
  const GAP = 20;
  const LABEL_H = 30;
  const MAX_ROW_W = 800;

  const sorted = [...panels].sort((a, b) => b.width * b.height - a.width * a.height);

  const rows = [];
  let row = [];
  let rowW = MARGIN;
  let rowH = 0;

  for (const p of sorted) {
    const pw = p.width * scale;
    const ph = (p.height + LABEL_H) * scale;
    if (rowW + pw + GAP > MAX_ROW_W && row.length) {
      rows.push([row, rowH]);
      row = [];
      rowW = MARGIN;
      rowH = 0;
    }
    row.push({ p, x: rowW, pw, ph });
    rowW += pw + GAP;
    rowH = Math.max(rowH, ph);
  }
  if (row.length) rows.push([row, rowH]);

  const totalH = MARGIN + rows.reduce((acc, [, rh]) => acc + rh + GAP, 0) + MARGIN;
  const totalW = MAX_ROW_W + MARGIN;

  let body = '';
  body += `<rect width="100%" height="100%" fill="#f8f8f4"/>`;

  let yCursor = MARGIN;
  for (const [r, rh] of rows) {
    for (const { p, x, pw } of r) {
      const h = p.height * scale;
      body += `<rect x="${fmt(x)}" y="${fmt(yCursor)}" width="${fmt(pw)}" height="${fmt(
        h
      )}" fill="#d4a574" stroke="#555" stroke-width="1.5" rx="3"/>`;
      const label = `${p.label} — ${p.width.toFixed(0)} × ${p.height.toFixed(0)} mm${
        p.qty > 1 ? ` (×${p.qty})` : ''
      }`;
      body += `<text x="${fmt(x + pw / 2)}" y="${fmt(
        yCursor + h + 18
      )}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#333">${escapeXml(
        label
      )}</text>`;
    }
    yCursor += rh + GAP;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(totalW)}" height="${fmt(
    totalH
  )}" viewBox="0 0 ${fmt(totalW)} ${fmt(totalH)}">${body}</svg>`;
}

/**
 * Generate a DXF cut sheet using dxf-writer (client-side). Each panel is laid
 * out as a real-world-scale rectangle (millimeters) with a text label.
 * Returns the DXF string.
 */
export function generateDxfCutsheet(panels, Drawing) {
  const d = new Drawing();
  d.setUnits('Millimeters');

  const GAP = 30; // mm between panels
  let yCursor = 0;
  let rowMaxH = 0;
  let xCursor = 0;
  const MAX_ROW_W = 2400; // mm

  const sorted = [...panels].sort((a, b) => b.width * b.height - a.width * a.height);

  for (const p of sorted) {
    if (xCursor + p.width > MAX_ROW_W && xCursor > 0) {
      xCursor = 0;
      yCursor -= rowMaxH + GAP + 40;
      rowMaxH = 0;
    }
    const x0 = xCursor;
    const y0 = yCursor - p.height;
    // Rectangle (closed polyline)
    d.drawRect(x0, y0, x0 + p.width, y0 + p.height);
    d.drawText(x0, y0 - 20, 14, 0, `${p.label} ${p.width.toFixed(0)}x${p.height.toFixed(0)}mm`);

    xCursor += p.width + GAP;
    rowMaxH = Math.max(rowMaxH, p.height);
  }

  return d.toDxfString();
}

function fmt(v) {
  return Math.round(v * 100) / 100;
}

function escapeXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
