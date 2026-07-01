'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useProjectStore } from '@/store/useProjectStore';
import { planBox } from '@/lib/api/client';
import CutSheetViewer from '@/components/CutSheetViewer';

const BoxPlanner3D = dynamic(() => import('@/components/BoxPlanner3D'), { ssr: false });

export default function PlannerPage() {
  const enclosure = useProjectStore((s) => s.enclosure);
  const boxPlan = useProjectStore((s) => s.boxPlan);
  const setBoxPlan = useProjectStore((s) => s.setBoxPlan);

  const [material, setMaterial] = useState(18);
  const [maxW, setMaxW] = useState('');
  const [maxH, setMaxH] = useState('');
  const [maxD, setMaxD] = useState('');
  const [target, setTarget] = useState(enclosure.volume_liters ?? 40);
  const [showBracing, setShowBracing] = useState(true);

  function calculate() {
    const constraints = {};
    if (maxW) constraints.max_width_mm = Number(maxW);
    if (maxH) constraints.max_height_mm = Number(maxH);
    if (maxD) constraints.max_depth_mm = Number(maxD);
    const plan = planBox(Number(target), constraints, Number(material));
    setBoxPlan(plan);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[320px_1fr_1fr]">
      {/* Constraints */}
      <aside className="card card-pad space-y-3">
        <h3 className="font-semibold text-slate-100">Constraints</h3>
        <div>
          <label className="label">Target net volume (L)</label>
          <input className="input" type="number" step="0.5" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
        <div>
          <label className="label">Material thickness (mm)</label>
          <input className="input" type="number" step="0.5" value={material} onChange={(e) => setMaterial(e.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">Max W</label>
            <input className="input" type="number" placeholder="—" value={maxW} onChange={(e) => setMaxW(e.target.value)} />
          </div>
          <div>
            <label className="label">Max H</label>
            <input className="input" type="number" placeholder="—" value={maxH} onChange={(e) => setMaxH(e.target.value)} />
          </div>
          <div>
            <label className="label">Max D</label>
            <input className="input" type="number" placeholder="—" value={maxD} onChange={(e) => setMaxD(e.target.value)} />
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
                  <span className="stat-value">{boxPlan.net_volume_liters} L</span>
                  <span className="stat-label">Net internal volume</span>
                </div>
                <div className="stat">
                  <span className="stat-value">{boxPlan.total_material_area_sqft} ft²</span>
                  <span className="stat-label">Material needed</span>
                </div>
                <div className="stat">
                  <span className="stat-value">
                    {boxPlan.external.width}×{boxPlan.external.height}×{boxPlan.external.depth}
                  </span>
                  <span className="stat-label">External (mm)</span>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-base-600 text-left text-slate-400">
                    <th className="px-2 py-1.5 font-medium">Panel</th>
                    <th className="px-2 py-1.5 font-medium">Qty</th>
                    <th className="px-2 py-1.5 font-medium">W × H (mm)</th>
                    <th className="px-2 py-1.5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {boxPlan.panels.map((p, i) => (
                    <tr key={i} className="border-b border-base-700/60">
                      <td className="px-2 py-1.5 font-medium text-slate-100">{p.label}</td>
                      <td className="px-2 py-1.5">{p.qty}</td>
                      <td className="px-2 py-1.5 tabular-nums">
                        {p.width.toFixed(0)} × {p.height.toFixed(0)}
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
