'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  listDrivers,
  createDriver,
  updateDriver,
  deleteDriver,
  importDrivers,
} from '@/lib/api/client';
import { seedDrivers } from '@/lib/data/seedDrivers';
import { useProjectStore } from '@/store/useProjectStore';
import DriverForm from '@/components/DriverForm';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'manufacturer', label: 'Manufacturer' },
  { key: 'size_inches', label: 'Size"' },
  { key: 'type', label: 'Type' },
  { key: 'fs', label: 'Fs' },
  { key: 'qts', label: 'Qts' },
  { key: 'vas', label: 'Vas' },
  { key: 'xmax', label: 'Xmax' },
  { key: 're', label: 'Re' },
];

export default function DriversPage() {
  const router = useRouter();
  const setDriver = useProjectStore((s) => s.setDriver);

  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 1 });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      setDrivers(await listDrivers());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let rows = drivers.filter((d) => {
      const matchesTerm =
        !term ||
        `${d.name} ${d.manufacturer ?? ''} ${d.type ?? ''}`.toLowerCase().includes(term);
      const matchesType = !typeFilter || d.type === typeFilter;
      return matchesTerm && matchesType;
    });
    rows = [...rows].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sort.dir;
      return String(av).localeCompare(String(bv)) * sort.dir;
    });
    return rows;
  }, [drivers, q, typeFilter, sort]);

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));
  }

  function selectDriver(d) {
    setDriver(d);
    router.push('/simulate');
  }

  async function handleSave(data) {
    if (editing?.id) await updateDriver(editing.id, data);
    else await createDriver(data);
    setShowForm(false);
    setEditing(null);
    await refresh();
  }

  async function handleDelete(d) {
    if (!confirm(`Delete "${d.name}"?`)) return;
    await deleteDriver(d.id);
    await refresh();
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    let records = [];
    try {
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        records = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        records = parseCsv(text);
      }
      await importDrivers(records);
      await refresh();
      alert(`Imported ${records.length} driver(s).`);
    } catch (err) {
      alert(`Import failed: ${err.message}`);
    }
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-slate-100">Driver Library</h1>
        <span className="text-sm text-slate-400">{filtered.length} drivers</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input
            className="input w-56"
            placeholder="Search name, brand, type…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="input w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All types</option>
            <option value="subwoofer">Subwoofer</option>
            <option value="woofer">Woofer</option>
            <option value="midwoofer">Midwoofer</option>
            <option value="fullrange">Fullrange</option>
          </select>
          {!loading && drivers.length === 0 && (
            <button
              className="btn-ghost"
              onClick={async () => {
                await importDrivers(seedDrivers);
                await refresh();
              }}
            >
              Load starter drivers
            </button>
          )}
          <label className="btn-ghost cursor-pointer">
            Import
            <input type="file" accept=".json,.csv" className="hidden" onChange={handleImportFile} />
          </label>
          <button
            className="btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            + Add Driver
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-base-600 text-left text-slate-400">
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  className="cursor-pointer whitespace-nowrap px-3 py-2 font-medium hover:text-slate-200"
                  onClick={() => toggleSort(c.key)}
                >
                  {c.label}
                  {sort.key === c.key ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="px-3 py-8 text-center text-slate-400">
                  Loading drivers…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="px-3 py-8 text-center text-slate-400">
                  No drivers found.
                </td>
              </tr>
            ) : (
              filtered.map((d) => (
                <tr key={d.id} className="border-b border-base-700/60 hover:bg-base-700/40">
                  {COLUMNS.map((c) => (
                    <td key={c.key} className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {c.key === 'name' ? (
                        <span className="font-medium text-slate-100">{d[c.key]}</span>
                      ) : (
                        d[c.key] ?? '—'
                      )}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <button className="btn-primary !px-2 !py-1 text-xs" onClick={() => selectDriver(d)}>
                        Use
                      </button>
                      <button
                        className="btn-ghost !px-2 !py-1 text-xs"
                        onClick={() => {
                          setEditing(d);
                          setShowForm(true);
                        }}
                      >
                        Edit
                      </button>
                      <button className="btn-danger !px-2 !py-1 text-xs" onClick={() => handleDelete(d)}>
                        Del
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <DriverForm
          initial={editing}
          onSave={handleSave}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',');
    const rec = {};
    headers.forEach((h, i) => {
      const raw = (cells[i] ?? '').trim();
      const num = Number(raw);
      rec[h] = raw !== '' && !Number.isNaN(num) ? num : raw;
    });
    return rec;
  });
}
