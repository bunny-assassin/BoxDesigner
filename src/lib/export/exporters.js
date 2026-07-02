// Client-side exporters (JS replacements for the Python ezdxf / WeasyPrint path).
// DXF → dxf-writer, PDF → jsPDF (+ html2canvas snapshots), CSV/SVG/JSON → native.

import { generateDxfCutsheet, generateSvgCutsheet } from '@/lib/box/cutsheet';
import { formatVolume, formatLength, formatDims } from '@/lib/units';

export function downloadBlob(filename, content, mime) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Frequency-response CSV of every computed curve. */
export function exportCsv(result, filename = 'response.csv') {
  const curveKeys = Object.keys(result).filter(
    (k) => Array.isArray(result[k]) && k !== 'freq' && !k.startsWith('_')
  );
  const header = ['freq_hz', ...curveKeys].join(',');
  const lines = result.freq.map((f, i) => {
    const cells = [f, ...curveKeys.map((k) => (result[k]?.[i] ?? '').toString())];
    return cells.join(',');
  });
  downloadBlob(filename, [header, ...lines].join('\n'), 'text/csv');
}

/** Portable project JSON. */
export function exportProjectJson(config, filename = 'project.json') {
  downloadBlob(filename, JSON.stringify(config, null, 2), 'application/json');
}

/** SVG cut sheet. */
export function exportSvg(panels, filename = 'cutsheet.svg') {
  downloadBlob(filename, generateSvgCutsheet(panels, 0.25), 'image/svg+xml');
}

/** DXF cut sheet (dynamically imports dxf-writer). */
export async function exportDxf(panels, filename = 'cutsheet.dxf') {
  const mod = await import('dxf-writer');
  const Drawing = mod.default ?? mod;
  const dxf = generateDxfCutsheet(panels, Drawing);
  downloadBlob(filename, dxf, 'application/dxf');
}

/**
 * Full project PDF report.
 * @param opts { projectName, driver, enclosure, result, boxPlan, images:[{title,dataUrl}] }
 */
export async function exportPdf(opts, filename = 'speaker-project.pdf') {
  const vUnit = opts.units?.volumeUnit ?? 'L';
  const lUnit = opts.units?.lengthUnit ?? 'mm';
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = margin;

  const line = (text, size = 11, bold = false, color = [30, 30, 40]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(String(text), margin, y);
    y += size + 6;
  };
  const gap = (h = 8) => {
    y += h;
  };
  const pageBreakIfNeeded = (needed = 80) => {
    if (y + needed > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
  };

  line(opts.projectName || 'Speaker Enclosure Project', 20, true, [30, 60, 110]);
  line(`Generated ${new Date().toLocaleString()}`, 9, false, [120, 120, 130]);
  gap();

  // Driver
  const d = opts.driver ?? {};
  line('Driver', 14, true);
  line(`${d.manufacturer ?? ''} ${d.name ?? ''}`.trim() || '—');
  const tsPairs = [
    ['Fs', `${d.fs ?? '—'} Hz`],
    ['Qts', d.qts ?? '—'],
    ['Vas', `${d.vas ?? '—'} L`],
    ['Xmax', `${d.xmax ?? '—'} mm`],
    ['Re', `${d.re ?? '—'} Ω`],
    ['Sd', `${d.sd ?? '—'} cm²`],
    ['Bl', `${d.bl ?? '—'} Tm`],
    ['Pe', `${d.pe ?? '—'} W`],
  ];
  doc.setFontSize(10);
  tsPairs.forEach((p, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    doc.setTextColor(110, 110, 120);
    doc.text(`${p[0]}`, margin + col * 130, y + row * 16);
    doc.setTextColor(30, 30, 40);
    doc.text(`${p[1]}`, margin + col * 130 + 34, y + row * 16);
  });
  y += 2 * 16 + 12;

  // Enclosure
  const e = opts.enclosure ?? {};
  line('Enclosure', 14, true);
  line(`Type: ${e.type}`);
  if (e.volume_liters) line(`Net volume: ${formatVolume(e.volume_liters, vUnit)}`);
  if (e.fb_hz) line(`Tuning fb: ${e.fb_hz} Hz`);
  if (e.power_watts) line(`Amplifier power: ${e.power_watts} W`);
  if (e.port?.length_mm) {
    const p = e.port;
    line(
      p.shape === 'round'
        ? `Port: round Ø${formatLength(p.diameter_mm, lUnit)} × ${formatLength(p.length_mm, lUnit)} (×${p.num_ports ?? 1})`
        : `Port: slot ${formatLength(p.width_mm, lUnit)}×${formatLength(p.height_mm, lUnit)} × ${formatLength(p.length_mm, lUnit)} (×${p.num_ports ?? 1})`
    );
  }

  // Key results
  const r = opts.result;
  if (r) {
    gap();
    line('Results', 14, true);
    line(
      `F3: ${r.f3 ?? '—'} Hz    F6: ${r.f6 ?? '—'} Hz    F10: ${r.f10 ?? '—'} Hz` +
        (r.qtc ? `    Qtc: ${r.qtc}` : '')
    );
  }

  // Images (charts / 3D)
  for (const img of opts.images ?? []) {
    if (!img.dataUrl) continue;
    pageBreakIfNeeded(240);
    gap();
    line(img.title, 12, true);
    const imgW = pageW - 2 * margin;
    const imgH = imgW * 0.5;
    doc.addImage(img.dataUrl, 'PNG', margin, y, imgW, imgH, undefined, 'FAST');
    y += imgH + 12;
  }

  // Cut list
  const plan = opts.boxPlan;
  if (plan?.panels) {
    pageBreakIfNeeded(160);
    gap();
    line('Cut list', 14, true);
    line(
      `External: ${formatDims(plan.external.width, plan.external.height, plan.external.depth, lUnit)} · ` +
        `Net ${formatVolume(plan.net_volume_liters, vUnit)}`,
      10,
      false,
      [90, 90, 100]
    );
    doc.setFontSize(10);
    plan.panels.forEach((p) => {
      pageBreakIfNeeded(20);
      doc.setTextColor(30, 30, 40);
      doc.text(`${p.label}`, margin, y);
      doc.text(`${p.qty}×`, margin + 160, y);
      doc.text(`${formatLength(p.width, lUnit)} × ${formatLength(p.height, lUnit)}`, margin + 200, y);
      y += 15;
    });
  }

  doc.save(filename);
}
