'use client';

import { useMemo } from 'react';
import { cutsheetSvg } from '@/lib/api/client';

export default function CutSheetViewer({ panels }) {
  const svg = useMemo(() => (panels?.length ? cutsheetSvg(panels, 0.25) : null), [panels]);
  if (!svg) return null;
  return (
    <div className="card card-pad">
      <h3 className="mb-2 font-semibold text-slate-100">Cut sheet preview</h3>
      <div className="overflow-auto rounded-md bg-white p-2" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}
