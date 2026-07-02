'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useProjectStore } from '@/store/useProjectStore';
import { useUnitsStore } from '@/store/useUnitsStore';
import { mmToDisplay, lengthLabel, round } from '@/lib/units';
import { simulate } from '@/lib/api/client';
import EnclosureSelector from '@/components/EnclosureSelector';
import EQPanel from '@/components/EQPanel';
import PortCalc from '@/components/PortCalc';
import PlotPanel from '@/components/PlotPanel';

function Stat({ label, value, unit }) {
  return (
    <div className="stat">
      <span className="stat-value">
        {value ?? '—'}
        {value != null && unit ? <span className="ml-0.5 text-xs text-slate-400">{unit}</span> : ''}
      </span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

export default function SimulatePage() {
  const driver = useProjectStore((s) => s.driver);
  const enclosure = useProjectStore((s) => s.enclosure);
  const filters = useProjectStore((s) => s.filters);
  const freqRange = useProjectStore((s) => s.freqRange);
  const nPoints = useProjectStore((s) => s.nPoints);
  const result = useProjectStore((s) => s.result);
  const setResult = useProjectStore((s) => s.setResult);
  const comparisons = useProjectStore((s) => s.comparisons);
  const addComparison = useProjectStore((s) => s.addComparison);
  const clearComparisons = useProjectStore((s) => s.clearComparisons);
  const lengthUnit = useUnitsStore((s) => s.lengthUnit);

  const computed = useMemo(() => {
    if (!driver) return null;
    try {
      const r = simulate(driver, enclosure, filters, freqRange, nPoints);
      r._enclosureType = enclosure.type;
      return r;
    } catch (err) {
      console.error('Simulation error', err);
      return null;
    }
  }, [driver, enclosure, filters, freqRange, nPoints]);

  useEffect(() => {
    setResult(computed);
  }, [computed, setResult]);

  if (!driver) {
    return (
      <div className="card card-pad text-center">
        <p className="mb-3 text-slate-300">No driver selected.</p>
        <Link href="/drivers" className="btn-primary">
          Choose a driver →
        </Link>
      </div>
    );
  }

  const tsRows = [
    ['Fs', driver.fs, 'Hz'],
    ['Qts', driver.qts, ''],
    ['Vas', driver.vas, 'L'],
    ['Xmax', driver.xmax, 'mm'],
    ['Re', driver.re, 'Ω'],
    ['Sd', driver.sd, 'cm²'],
    ['Bl', driver.bl, 'Tm'],
    ['Pe', driver.pe, 'W'],
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <aside className="space-y-4">
        <div className="card card-pad">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-slate-100">
              {driver.manufacturer} {driver.name}
            </h3>
            <Link href="/drivers" className="text-xs text-accent-bright hover:underline">
              change
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {tsRows.map(([l, v, u]) => (
              <div key={l} className="rounded bg-base-700/50 p-1.5">
                <div className="text-sm font-semibold tabular-nums text-slate-100">{v ?? '—'}</div>
                <div className="text-[10px] uppercase text-slate-400">
                  {l}
                  {u ? ` ${u}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>

        <EnclosureSelector />
        <PortCalc />
        <EQPanel />
      </aside>

      <section className="space-y-4">
        <div className="card card-pad">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Stat label={enclosure.type === 'sealed' ? 'Fc' : 'Fb'} value={result?.fc ?? result?.fb} unit="Hz" />
            <Stat label="Qtc" value={result?.qtc} />
            <Stat label="F3" value={result?.f3} unit="Hz" />
            <Stat label="F6" value={result?.f6} unit="Hz" />
            <Stat label="F10" value={result?.f10} unit="Hz" />
            <Stat
              label="Port length"
              value={enclosure.port?.length_mm != null ? round(mmToDisplay(enclosure.port.length_mm, lengthUnit), lengthUnit === 'in' ? 2 : 0) : null}
              unit={lengthLabel(lengthUnit)}
            />
            <div className="ml-auto flex items-center gap-2">
              <button
                className="btn-ghost text-xs"
                onClick={() =>
                  result &&
                  addComparison(
                    `${enclosure.type} ${enclosure.volume_liters}L${enclosure.fb_hz ? `/${enclosure.fb_hz}Hz` : ''}`,
                    result
                  )
                }
              >
                + Add to comparison
              </button>
              {comparisons.length > 0 && (
                <button className="btn-ghost text-xs" onClick={clearComparisons}>
                  Clear ({comparisons.length})
                </button>
              )}
            </div>
          </div>
        </div>

        <PlotPanel result={result} comparisons={comparisons} />

        <div className="card card-pad flex flex-wrap items-center gap-4 text-sm">
          <span className="text-slate-400">Frequency range</span>
          <input
            className="input w-24"
            type="number"
            value={freqRange[0]}
            onChange={(e) => useProjectStore.getState().setFreqRange([Number(e.target.value), freqRange[1]])}
          />
          <span className="text-slate-500">to</span>
          <input
            className="input w-24"
            type="number"
            value={freqRange[1]}
            onChange={(e) => useProjectStore.getState().setFreqRange([freqRange[0], Number(e.target.value)])}
          />
          <span className="text-slate-400">Hz</span>
          <Link href="/planner" className="btn-primary ml-auto">
            Plan the box →
          </Link>
        </div>
      </section>
    </div>
  );
}
