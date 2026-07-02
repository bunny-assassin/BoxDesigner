'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useProjectStore } from '@/store/useProjectStore';
import { useUnitsStore } from '@/store/useUnitsStore';
import { formatVolume } from '@/lib/units';
import { saveProject } from '@/lib/api/client';
import FreqChart from '@/components/FreqChart';
import {
  exportCsv,
  exportProjectJson,
  exportSvg,
  exportDxf,
  exportPdf,
} from '@/lib/export/exporters';

export default function ExportPage() {
  const store = useProjectStore();
  const { projectName, driver, enclosure, result, boxPlan } = store;
  const volumeUnit = useUnitsStore((s) => s.volumeUnit);
  const lengthUnit = useUnitsStore((s) => s.lengthUnit);
  const chartRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [saveMsg, setSaveMsg] = useState('');

  const splData =
    result?.freq?.map((f, i) => ({ freq: f, spl: result.spl[i], spl_max: result.spl_max?.[i] })) ?? [];

  async function snapshot(el) {
    if (!el) return null;
    const html2canvas = (await import('html2canvas')).default;
    const canvas = await html2canvas(el, { backgroundColor: '#1a1a2e', scale: 2 });
    return canvas.toDataURL('image/png');
  }

  async function handlePdf() {
    setBusy('pdf');
    try {
      const images = [];
      const splImg = await snapshot(chartRef.current);
      if (splImg) images.push({ title: 'SPL response', dataUrl: splImg });
      await exportPdf({ projectName, driver, enclosure, result, boxPlan, images, units: { volumeUnit, lengthUnit } });
    } finally {
      setBusy('');
    }
  }

  async function handleSaveProject() {
    setBusy('save');
    try {
      const config = store.exportProjectConfig();
      const saved = await saveProject({ name: projectName, config_json: JSON.stringify(config), ...flatten(config) });
      setSaveMsg(`Saved (id: ${saved.id}).`);
    } catch (err) {
      setSaveMsg(`Save failed: ${err.message}`);
    } finally {
      setBusy('');
    }
  }

  const disabled = !driver;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="space-y-4">
        <div className="card card-pad">
          <h1 className="mb-3 text-xl font-bold text-slate-100">Project summary</h1>
          {!driver ? (
            <p className="text-slate-400">
              Select a driver and run a simulation first.{' '}
              <Link href="/drivers" className="text-accent-bright hover:underline">
                Driver Library →
              </Link>
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-1 text-sm font-semibold text-slate-300">Driver</h3>
                <p className="text-slate-100">
                  {driver.manufacturer} {driver.name}
                </p>
                <p className="text-xs text-slate-400">
                  Fs {driver.fs}Hz · Qts {driver.qts} · Vas {driver.vas}L · Xmax {driver.xmax}mm
                </p>
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold text-slate-300">Enclosure</h3>
                <p className="text-slate-100 capitalize">
                  {enclosure.type} · {formatVolume(enclosure.volume_liters, volumeUnit)}
                  {enclosure.fb_hz ? ` · ${enclosure.fb_hz}Hz` : ''} · {enclosure.power_watts ?? 100}W
                </p>
                {result && (
                  <p className="text-xs text-slate-400">
                    F3 {result.f3 ?? '—'}Hz · F6 {result.f6 ?? '—'}Hz{result.qtc ? ` · Qtc ${result.qtc}` : ''}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {result && (
          <div className="card card-pad" ref={chartRef}>
            <h3 className="mb-2 font-semibold text-slate-100">SPL response</h3>
            <FreqChart
              data={splData}
              height={340}
              series={[
                { key: 'spl', label: 'SPL', color: '#6699cc' },
                { key: 'spl_max', label: 'Max SPL', color: '#f59e0b' },
              ]}
              leftLabel="dB"
            />
          </div>
        )}
      </section>

      <aside className="space-y-3">
        <div className="card card-pad space-y-2">
          <h3 className="font-semibold text-slate-100">Export</h3>
          <button className="btn-primary w-full" disabled={disabled || busy === 'pdf'} onClick={handlePdf}>
            {busy === 'pdf' ? 'Rendering…' : 'PDF Report'}
          </button>
          <button className="btn-ghost w-full" disabled={!boxPlan?.panels} onClick={() => exportSvg(boxPlan.panels)}>
            SVG Cut Sheet
          </button>
          <button
            className="btn-ghost w-full"
            disabled={!boxPlan?.panels || busy === 'dxf'}
            onClick={async () => {
              setBusy('dxf');
              try {
                await exportDxf(boxPlan.panels);
              } finally {
                setBusy('');
              }
            }}
          >
            {busy === 'dxf' ? 'Building…' : 'DXF File'}
          </button>
          <button className="btn-ghost w-full" disabled={!result} onClick={() => exportCsv(result)}>
            CSV (curves)
          </button>
          <button
            className="btn-ghost w-full"
            disabled={disabled}
            onClick={() => exportProjectJson(store.exportProjectConfig())}
          >
            Project JSON
          </button>
        </div>

        <div className="card card-pad space-y-2">
          <h3 className="font-semibold text-slate-100">Save to Firestore</h3>
          <button className="btn-primary w-full" disabled={disabled || busy === 'save'} onClick={handleSaveProject}>
            {busy === 'save' ? 'Saving…' : 'Save project'}
          </button>
          {saveMsg && <p className="text-xs text-slate-400">{saveMsg}</p>}
          {!boxPlan?.panels && (
            <p className="text-xs text-amber-300">Run the Box Planner to enable cut-sheet exports.</p>
          )}
        </div>
      </aside>
    </div>
  );
}

function flatten(config) {
  const e = config.enclosure ?? {};
  return {
    enclosure_type: e.type ?? null,
    box_volume_net: e.volume_liters ?? null,
    fb: e.fb_hz ?? null,
    driver_name: config.driver?.name ?? null,
  };
}
