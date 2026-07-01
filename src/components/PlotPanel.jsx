'use client';

import { useMemo, useState } from 'react';
import FreqChart from './FreqChart';

const COMPARE_COLORS = ['#f59e0b', '#a78bfa', '#34d399', '#f472b6'];

function zip(result, keys) {
  const freq = result.freq;
  return freq.map((f, i) => {
    const row = { freq: f };
    for (const k of keys) {
      if (result[k]) row[k] = result[k][i];
    }
    return row;
  });
}

export default function PlotPanel({ result, comparisons = [] }) {
  const [tab, setTab] = useState('spl');

  const enclosureType = result?._enclosureType;
  const hasPorts = result && result.port_rear_velocity;
  const hasPr = result && result.pr_tf_magnitude;
  const hasEq = result && result.eq_tf_magnitude;

  const tabs = useMemo(() => {
    const t = [
      { id: 'spl', label: 'SPL' },
      { id: 'tf', label: 'Transfer function' },
      { id: 'gd', label: 'Group delay' },
      { id: 'power', label: 'Power' },
      { id: 'excursion', label: 'Excursion' },
      { id: 'impedance', label: 'Impedance' },
      { id: 'va', label: 'Amplifier VA' },
    ];
    if (hasPorts) t.push({ id: 'ports', label: 'Ports' });
    if (hasPr) t.push({ id: 'pr', label: 'Passive radiator' });
    if (hasEq) t.push({ id: 'eq', label: 'EQ / Filters' });
    return t;
  }, [hasPorts, hasPr, hasEq]);

  if (!result) {
    return (
      <div className="card grid h-[520px] place-items-center text-slate-400">
        Select a driver and run a simulation to see curves.
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex flex-wrap gap-1 border-b border-base-600 p-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`tab ${tab === t.id ? 'tab-active' : 'tab-inactive'}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="p-3">{renderTab(tab, result, comparisons)}</div>
    </div>
  );
}

function renderTab(tab, result, comparisons) {
  switch (tab) {
    case 'spl': {
      const keys = ['spl', 'spl_max'];
      const rows = zip(result, keys);
      // overlay comparison SPL curves (assume matching freq grid)
      comparisons.forEach((c, ci) => {
        c.result.freq.forEach((f, i) => {
          if (rows[i]) rows[i][`cmp_${ci}`] = c.result.spl[i];
        });
      });
      const series = [
        { key: 'spl', label: 'SPL', color: '#6699cc' },
        { key: 'spl_max', label: 'Max SPL (Xmax-limited)', color: '#f59e0b' },
        ...comparisons.map((c, ci) => ({
          key: `cmp_${ci}`,
          label: c.label,
          color: COMPARE_COLORS[ci % COMPARE_COLORS.length],
        })),
      ];
      const refLines = [];
      if (result.f3) refLines.push({ x: result.f3, label: `F3 ${result.f3}Hz`, color: '#34d399', dashed: true });
      return <FreqChart data={rows} series={series} refLines={refLines} leftLabel="SPL (dB)" />;
    }
    case 'tf':
      return (
        <FreqChart
          data={zip(result, ['tf_magnitude', 'tf_phase'])}
          series={[
            { key: 'tf_magnitude', label: 'Magnitude (dB)', color: '#6699cc' },
            { key: 'tf_phase', label: 'Phase (°)', color: '#f472b6', yAxisId: 'right' },
          ]}
          leftLabel="dB"
          rightLabel="degrees"
        />
      );
    case 'gd':
      return (
        <FreqChart
          data={zip(result, ['group_delay_ms'])}
          series={[{ key: 'group_delay_ms', label: 'Group delay (ms)', color: '#a78bfa' }]}
          leftLabel="ms"
        />
      );
    case 'power':
      return (
        <FreqChart
          data={zip(result, ['max_power_w'])}
          series={[{ key: 'max_power_w', label: 'Max power (W)', color: '#f59e0b' }]}
          leftLabel="Watts"
          logY
          leftDomain={[1, 'auto']}
        />
      );
    case 'excursion': {
      const rows = zip(result, ['excursion_mm']);
      const refLines = result.xmax_mm
        ? [{ y: result.xmax_mm, label: `Xmax ${result.xmax_mm}mm`, color: '#f87171', dashed: true }]
        : [];
      return (
        <FreqChart
          data={rows}
          series={[{ key: 'excursion_mm', label: 'Cone excursion (mm)', color: '#6699cc' }]}
          refLines={refLines}
          leftLabel="mm"
        />
      );
    }
    case 'impedance':
      return (
        <FreqChart
          data={zip(result, ['impedance', 'impedance_phase'])}
          series={[
            { key: 'impedance', label: 'Impedance (Ω)', color: '#6699cc' },
            { key: 'impedance_phase', label: 'Phase (°)', color: '#f472b6', yAxisId: 'right' },
          ]}
          leftLabel="Ω"
          rightLabel="degrees"
        />
      );
    case 'va':
      return (
        <FreqChart
          data={zip(result, ['amplifier_va'])}
          series={[{ key: 'amplifier_va', label: 'Apparent load (VA)', color: '#34d399' }]}
          leftLabel="VA"
        />
      );
    case 'ports': {
      const keys = ['port_rear_velocity', 'port_rear_gain', 'port_front_velocity', 'port_front_gain'];
      return (
        <FreqChart
          data={zip(result, keys)}
          series={[
            { key: 'port_rear_velocity', label: 'Rear velocity (m/s)', color: '#6699cc' },
            { key: 'port_front_velocity', label: 'Front velocity (m/s)', color: '#38bdf8' },
            { key: 'port_rear_gain', label: 'Rear gain (dB)', color: '#f59e0b', yAxisId: 'right' },
            { key: 'port_front_gain', label: 'Front gain (dB)', color: '#fbbf24', yAxisId: 'right' },
          ]}
          refLines={[{ y: 17, label: 'Chuffing 17 m/s', color: '#f87171', dashed: true }]}
          leftLabel="m/s"
          rightLabel="dB"
        />
      );
    }
    case 'pr':
      return (
        <FreqChart
          data={zip(result, ['pr_tf_magnitude', 'pr_tf_phase', 'pr_excursion_mm'])}
          series={[
            { key: 'pr_tf_magnitude', label: 'PR TF magnitude (dB)', color: '#6699cc' },
            { key: 'pr_excursion_mm', label: 'PR excursion (mm)', color: '#34d399' },
            { key: 'pr_tf_phase', label: 'PR phase (°)', color: '#f472b6', yAxisId: 'right' },
          ]}
          leftLabel="dB / mm"
          rightLabel="degrees"
        />
      );
    case 'eq':
      return (
        <FreqChart
          data={zip(result, ['eq_tf_magnitude', 'eq_tf_phase', 'eq_group_delay_ms'])}
          series={[
            { key: 'eq_tf_magnitude', label: 'EQ magnitude (dB)', color: '#6699cc' },
            { key: 'eq_group_delay_ms', label: 'EQ group delay (ms)', color: '#a78bfa' },
            { key: 'eq_tf_phase', label: 'EQ phase (°)', color: '#f472b6', yAxisId: 'right' },
          ]}
          leftLabel="dB / ms"
          rightLabel="degrees"
        />
      );
    default:
      return null;
  }
}
