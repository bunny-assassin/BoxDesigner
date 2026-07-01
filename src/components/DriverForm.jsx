'use client';

import { useState } from 'react';
import { DRIVER_FIELDS, validateDriver, coerceDriver } from '@/lib/validation';

export default function DriverForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(() => {
    const base = {};
    for (const f of DRIVER_FIELDS) base[f.key] = initial?.[f.key] ?? (f.type === 'select' ? f.options[0] : '');
    return base;
  });
  const [validation, setValidation] = useState({ errors: {}, warnings: [] });
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((s) => ({ ...s, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const coerced = coerceDriver(form);
    const result = validateDriver(coerced);
    setValidation(result);
    if (!result.valid) return;
    setSaving(true);
    try {
      await onSave(coerced);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <form
        onSubmit={handleSubmit}
        className="card max-h-[90vh] w-full max-w-3xl overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-base-600 p-4">
          <h2 className="font-semibold text-slate-100">
            {initial?.id ? 'Edit driver' : 'Add driver'}
          </h2>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-200">
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
          {DRIVER_FIELDS.map((f) => (
            <div key={f.key} className={f.key === 'notes' ? 'col-span-2 sm:col-span-3' : ''}>
              <label className="label">
                {f.label}
                {f.required && <span className="text-red-400"> *</span>}
              </label>
              {f.type === 'select' ? (
                <select className="input" value={form[f.key]} onChange={(e) => set(f.key, e.target.value)}>
                  {f.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  type={f.type === 'number' ? 'number' : 'text'}
                  step={f.step}
                  value={form[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              )}
              {validation.errors[f.key] && (
                <p className="mt-1 text-xs text-red-400">{validation.errors[f.key]}</p>
              )}
            </div>
          ))}
        </div>

        {validation.warnings.length > 0 && (
          <div className="mx-4 mb-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
            {validation.warnings.map((w, i) => (
              <div key={i}>⚠ {w}</div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-base-600 p-4">
          <button type="button" onClick={onCancel} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save driver'}
          </button>
        </div>
      </form>
    </div>
  );
}
