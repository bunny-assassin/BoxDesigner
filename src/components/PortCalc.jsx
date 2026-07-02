'use client';

import { useMemo, useState } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { useUnitsStore } from '@/store/useUnitsStore';
import { port as portApi } from '@/lib/api/client';
import { LengthInput, useLengthUnitLabel } from '@/components/UnitInputs';
import { formatLength, cm2ToDisplay, areaCm2Label, round } from '@/lib/units';

function VelocityBadge({ v }) {
  if (v == null) return null;
  const color = v > 17 ? 'bg-red-500' : v > 12 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-white ${color}`}>
      {v.toFixed(1)} m/s
    </span>
  );
}

export default function PortCalc() {
  const driver = useProjectStore((s) => s.driver);
  const enc = useProjectStore((s) => s.enclosure);
  const setPort = useProjectStore((s) => s.setPort);
  const setEnclosure = useProjectStore((s) => s.setEnclosure);
  const boxPlan = useProjectStore((s) => s.boxPlan);
  const lengthUnit = useUnitsStore((s) => s.lengthUnit);
  const lu = useLengthUnitLabel();

  const [tab, setTab] = useState('round');
  const [diameter, setDiameter] = useState(75);
  const [numPorts, setNumPorts] = useState(1);
  const [sharedWalls, setSharedWalls] = useState(0);
  const [width, setWidth] = useState(120);
  const [height, setHeight] = useState(280);

  const common = {
    fb_hz: enc.fb_hz ?? 32,
    vb_liters: enc.volume_liters ?? 40,
    driver,
  };

  const result = useMemo(() => {
    try {
      if (tab === 'round') {
        return portApi.round({ ...common, diameter_mm: diameter, num_ports: numPorts, shared_walls: sharedWalls });
      }
      if (tab === 'rect') {
        return portApi.rect({
          ...common,
          width_mm: width,
          height_mm: height,
          num_ports: numPorts,
          shared_walls: sharedWalls,
        });
      }
      if (tab === 'best' && boxPlan?.internal) {
        return portApi.bestFit({
          ...common,
          box_internal: boxPlan.internal,
          material_mm: boxPlan.material_thickness_mm ?? 18,
          num_ports: numPorts,
        });
      }
      return null;
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, diameter, numPorts, sharedWalls, width, height, enc.fb_hz, enc.volume_liters, driver, boxPlan]);

  function applyToSim() {
    if (!result) return;
    if (result.shape === 'round') {
      setPort({ shape: 'round', diameter_mm: result.diameter_mm, length_mm: result.length_mm, num_ports: result.num_ports });
    } else {
      setPort({
        shape: 'rectangular',
        width_mm: result.width_mm,
        height_mm: result.height_mm,
        length_mm: result.length_mm,
        num_ports: result.num_ports,
      });
    }
    setEnclosure({ port_q: 0.7 });
  }

  const areaLabel = areaCm2Label(lengthUnit);
  const areaDisp = result?.area_cm2 != null ? round(cm2ToDisplay(result.area_cm2, lengthUnit), 2) : null;
  const sdRatio =
    driver?.sd && result?.area_cm2 ? ((result.area_cm2 * (result.num_ports ?? 1)) / driver.sd) * 100 : null;

  return (
    <div className="card card-pad space-y-3">
      <h3 className="font-semibold text-slate-100">Port Calculator</h3>
      <div className="grid grid-cols-3 gap-1">
        {[
          { id: 'round', label: 'Round' },
          { id: 'rect', label: 'Rectangular' },
          { id: 'best', label: 'Best fit' },
        ].map((t) => (
          <button key={t.id} className={`tab text-center ${tab === t.id ? 'tab-active' : 'tab-inactive'}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'round' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Diameter ({lu})</label>
            <LengthInput mm={diameter} onMm={(v) => setDiameter(v ?? 0)} />
          </div>
          <div>
            <label className="label"># Ports</label>
            <input className="input" type="number" min={1} value={numPorts} onChange={(e) => setNumPorts(Number(e.target.value))} />
          </div>
        </div>
      )}

      {tab === 'rect' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Width ({lu})</label>
              <LengthInput mm={width} onMm={(v) => setWidth(v ?? 0)} />
            </div>
            <div>
              <label className="label">Height ({lu})</label>
              <LengthInput mm={height} onMm={(v) => setHeight(v ?? 0)} />
            </div>
          </div>
          <div>
            <label className="label">Shared walls</label>
            <div className="grid grid-cols-3 gap-1">
              {[
                { v: 0, l: 'Free' },
                { v: 1, l: '1 wall' },
                { v: 2, l: 'Corner' },
              ].map((o) => (
                <button
                  key={o.v}
                  className={`tab text-center ${sharedWalls === o.v ? 'tab-active' : 'tab-inactive'}`}
                  onClick={() => setSharedWalls(o.v)}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === 'best' && !boxPlan?.internal && (
        <p className="text-xs text-amber-300">Run the Box Planner first to auto-fill internal dimensions.</p>
      )}

      {result && (
        <div className="space-y-2 rounded-md border border-base-600 bg-base-700/40 p-3 text-sm">
          <div className="grid grid-cols-2 gap-y-1">
            <span className="text-slate-400">Length</span>
            <span className="text-right tabular-nums">{formatLength(result.length_mm, lengthUnit)}</span>
            <span className="text-slate-400">Area (each)</span>
            <span className="text-right tabular-nums">
              {areaDisp} {areaLabel}
            </span>
            {result.width_mm && (
              <>
                <span className="text-slate-400">W × H</span>
                <span className="text-right tabular-nums">
                  {formatLength(result.width_mm, lengthUnit)} × {formatLength(result.height_mm, lengthUnit)}
                </span>
              </>
            )}
            <span className="text-slate-400">Velocity</span>
            <span className="text-right">
              <VelocityBadge v={result.peak_velocity_ms} />
            </span>
            {sdRatio != null && (
              <>
                <span className="text-slate-400">Port : Sd</span>
                <span className={`text-right tabular-nums ${sdRatio < 30 ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {sdRatio.toFixed(0)}%
                </span>
              </>
            )}
          </div>
          {result.notes?.map((n, i) => (
            <p key={i} className="text-xs text-amber-300">
              ⚠ {n}
            </p>
          ))}
          <button className="btn-primary w-full" onClick={applyToSim}>
            Apply port to simulation
          </button>
        </div>
      )}
    </div>
  );
}
