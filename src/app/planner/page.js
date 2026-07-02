'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useProjectStore } from '@/store/useProjectStore';
import { useUnitsStore } from '@/store/useUnitsStore';
import { planBox } from '@/lib/api/client';
import CutSheetViewer from '@/components/CutSheetViewer';
import { VolumeInput, LengthInput, useVolumeUnitLabel, useLengthUnitLabel } from '@/components/UnitInputs';
import {
  formatVolume,
  formatLength,
  formatDims,
  sqftToDisplay,
  sheetAreaLabel,
  round,
} from '@/lib/units';

const BoxPlanner3D = dynamic(() => import('@/components/BoxPlanner3D'), { ssr: false });

export default function PlannerPage() {
  const enclosure = useProjectStore((s) => s.enclosure);
  const boxPlan = useProjectStore((s) => s.boxPlan);
  const setBoxPlan = useProjectStore((s) => s.setBoxPlan);
  const lengthUnit = useUnitsStore((s) => s.lengthUnit);
  const volumeUnit = useUnitsStore((s) => s.volumeUnit);
  const vu = useVolumeUnitLabel();
  const lu = useLengthUnitLabel();

  const [material, setMaterial] = useState(18); // mm
  const [maxW, setMaxW] = useState(null); // mm
  const [maxH, setMaxH] = useState(null);
  const [maxD, setMaxD] = useState(null);
  const [target, setTarget] = useState(enclosure.volume_liters ?? 40); // liters
  const [showBracing, setShowBracing] = useState(true);

  function calculate() {
    const constraints = {};
    if (maxW) constraints.max_width_mm = maxW;
    if (maxH) constraints.max_height_mm = maxH;
    if (maxD) constraints.max_depth_mm = maxD;
    const plan = planBox(Number(target), constraints, Number(material));
    setBoxPlan(plan);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[320px_1fr_1fr]">
      {/* Constraints */}
      <aside className="card card-pad space-y-3">
        <h3 className="font-semibold text-slate-100">Constraints</h3>
        <div>
          <label className="label">Target net volume ({vu})</label>
          <VolumeInput liters={target} onLiters={(v) => setTarget(v ?? 0)} />
        </div>
        <div>
          <label className="label">Material thickness ({lu})</label>
          <LengthInput mm={material} onMm={(v) => setMaterial(v ?? 0)} step={lengthUnit === 'in' ? 0.05 : 0.5} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">Max W ({lu})</label>
            <LengthInput mm={maxW} onMm={setMaxW} />
          </div>
          <div>
            <label className="label">Max H ({lu})</label>
            <LengthInput mm={maxH} onMm={setMaxH} />
          </div>
          <div>
            <label className="label">Max D ({lu})</label>
            <LengthInput mm={maxD} onMm={setMaxD} />
          </div>
        </div>
        <p className="text-xs text-slate-400">Leave max dimensions blank to auto-generate a golden-ratio box.</p>
        <button className="btn-primary w-full" onClick={calculate}>
          Calculate box
        </button>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={showBracing} onChange={(e) => setShowBracing(e.target.checked)} />
          Show internal bracing
        </label>
      </aside>

      {/* Results */}
      <section className="space-y-4">
        {boxPlan && !boxPlan.fits && (
          <div className="card card-pad border-red-500/40 bg-red-500/10 text-red-300">{boxPlan.message}</div>
        )}
        {boxPlan?.fits && (
          <>
            <div className="card card-pad">
              <div className="mb-3 flex flex-wrap gap-x-8 gap-y-2">
                <div className="stat">
                  <span className="stat-value">{formatVolume(boxPlan.net_volume_liters, volumeUnit)}</span>
                  <span className="stat-label">Net internal volume</span>
                </div>
                <div className="stat">
                  <span className="stat-value">
                    {round(sqftToDisplay(boxPlan.total_material_area_sqft, lengthUnit), 2)} {sheetAreaLabel(lengthUnit)}
                  </span>
                  <span className="stat-label">Material needed</span>
                </div>
                <div className="stat">
                  <span className="stat-value !text-base">
                    {formatDims(boxPlan.external.width, boxPlan.external.height, boxPlan.external.depth, lengthUnit)}
                  </span>
                  <span className="stat-label">External (W × H × D)</span>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-base-600 text-left text-slate-400">
                    <th className="px-2 py-1.5 font-medium">Panel</th>
                    <th className="px-2 py-1.5 font-medium">Qty</th>
                    <th className="px-2 py-1.5 font-medium">W × H ({lu})</th>
                    <th className="px-2 py-1.5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {boxPlan.panels.map((p, i) => (
                    <tr key={i} className="border-b border-base-700/60">
                      <td className="px-2 py-1.5 font-medium text-slate-100">{p.label}</td>
                      <td className="px-2 py-1.5">{p.qty}</td>
                      <td className="px-2 py-1.5 tabular-nums">
                        {formatLength(p.width, lengthUnit).replace(/ (mm|in)$/, '')} ×{' '}
                        {formatLength(p.height, lengthUnit).replace(/ (mm|in)$/, '')}
                      </td>
                      <td className="px-2 py-1.5 text-xs text-slate-400">{p.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {boxPlan.bracing?.length > 0 && (
              <div className="card card-pad">
                <h3 className="mb-2 font-semibold text-slate-100">Bracing suggestions</h3>
                <ul className="space-y-1 text-sm text-slate-300">
                  {boxPlan.bracing.map((b, i) => (
                    <li key={i}>• {b.note}</li>
                  ))}
                </ul>
              </div>
            )}

            <CutSheetViewer panels={boxPlan.panels} />
          </>
        )}
        {!boxPlan && (
          <div className="card card-pad text-slate-400">
            Enter a target volume and click Calculate. Volume is pre-filled from your simulation.
          </div>
        )}
        <Link href="/export" className="btn-primary inline-flex">
          Go to export →
        </Link>
      </section>

      {/* 3D preview */}
      <section className="card card-pad">
        <h3 className="mb-2 font-semibold text-slate-100">3D preview</h3>
        <BoxPlanner3D boxData={boxPlan} port={enclosure.port} showBracing={showBracing} />
        <p className="mt-2 text-xs text-slate-400">Drag to rotate · scroll to zoom · right-drag to pan.</p>
      </section>
    </div>
  );
}
