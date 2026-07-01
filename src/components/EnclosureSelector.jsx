'use client';

import { useProjectStore } from '@/store/useProjectStore';
import { optimalVolume } from '@/lib/api/client';

const TYPES = [
  { id: 'sealed', label: 'Sealed' },
  { id: 'vented', label: 'Vented' },
  { id: 'bandpass4', label: '4th BP' },
  { id: 'bandpass6', label: '6th BP' },
  { id: 'pr', label: 'Passive Radiator' },
];

function Num({ label, value, onChange, step = 1, min }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        className="input"
        type="number"
        step={step}
        min={min}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      />
    </div>
  );
}

export default function EnclosureSelector() {
  const driver = useProjectStore((s) => s.driver);
  const enc = useProjectStore((s) => s.enclosure);
  const setEnclosure = useProjectStore((s) => s.setEnclosure);
  const setEnclosureType = useProjectStore((s) => s.setEnclosureType);
  const setPort = useProjectStore((s) => s.setPort);

  function suggest() {
    if (!driver) return;
    const type = enc.type === 'sealed' ? 'sealed' : 'vented';
    const s = optimalVolume(driver, type, enc.target_qtc ?? 0.707);
    const patch = { volume_liters: s.volume_liters };
    if (s.fb_hz) patch.fb_hz = s.fb_hz;
    setEnclosure(patch);
  }

  return (
    <div className="card card-pad space-y-3">
      <h3 className="font-semibold text-slate-100">Enclosure</h3>

      <div className="grid grid-cols-3 gap-1">
        {TYPES.map((t) => (
          <button
            key={t.id}
            className={`tab text-center ${enc.type === t.id ? 'tab-active' : 'tab-inactive'}`}
            onClick={() => setEnclosureType(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {enc.type === 'sealed' && (
          <>
            <Num label="Volume (L)" value={enc.volume_liters} step={0.5} onChange={(v) => setEnclosure({ volume_liters: v })} />
            <Num label="Target Qtc" value={enc.target_qtc} step={0.01} onChange={(v) => setEnclosure({ target_qtc: v })} />
          </>
        )}

        {enc.type === 'vented' && (
          <>
            <Num label="Volume (L)" value={enc.volume_liters} step={0.5} onChange={(v) => setEnclosure({ volume_liters: v })} />
            <Num label="Tuning fb (Hz)" value={enc.fb_hz} step={0.5} onChange={(v) => setEnclosure({ fb_hz: v })} />
          </>
        )}

        {(enc.type === 'bandpass4' || enc.type === 'bandpass6') && (
          <>
            <Num label="Front vol (L)" value={enc.volume_liters} step={0.5} onChange={(v) => setEnclosure({ volume_liters: v })} />
            <Num label="Rear vol (L)" value={enc.rear_volume_liters} step={0.5} onChange={(v) => setEnclosure({ rear_volume_liters: v })} />
            <Num label="Front fb (Hz)" value={enc.fb_hz} step={0.5} onChange={(v) => setEnclosure({ fb_hz: v })} />
            {enc.type === 'bandpass6' && (
              <Num label="Rear fb (Hz)" value={enc.fb_rear_hz} step={0.5} onChange={(v) => setEnclosure({ fb_rear_hz: v })} />
            )}
          </>
        )}

        {enc.type === 'pr' && (
          <>
            <Num label="Volume (L)" value={enc.volume_liters} step={0.5} onChange={(v) => setEnclosure({ volume_liters: v })} />
            <Num label="PR mass (kg)" value={enc.pr_mass_kg} step={0.005} onChange={(v) => setEnclosure({ pr_mass_kg: v })} />
            <Num label="PR Cms (m/N)" value={enc.pr_cms} step={0.0001} onChange={(v) => setEnclosure({ pr_cms: v })} />
            <Num label="PR Rms (Ns/m)" value={enc.pr_rms} step={0.1} onChange={(v) => setEnclosure({ pr_rms: v })} />
          </>
        )}

        <Num label="Power (W)" value={enc.power_watts} step={5} onChange={(v) => setEnclosure({ power_watts: v })} />
      </div>

      {(enc.type === 'sealed' || enc.type === 'vented') && (
        <button className="btn-ghost w-full" onClick={suggest} disabled={!driver}>
          Suggest optimal Vb
        </button>
      )}
    </div>
  );
}
