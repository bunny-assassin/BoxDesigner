import { NextResponse } from 'next/server';
import { suggestOptimalVolume } from '@/lib/acoustic/simulate';

// POST /api/simulate/optimal-volume — suggest optimal Vb for an alignment.
export async function POST(request) {
  try {
    const { driver, type, target_qtc } = await request.json();
    if (!driver) {
      return NextResponse.json({ error: 'driver is required' }, { status: 400 });
    }
    return NextResponse.json(suggestOptimalVolume(driver, type ?? 'vented', target_qtc ?? 0.707));
  } catch (err) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  }
}
