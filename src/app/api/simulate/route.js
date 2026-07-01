import { NextResponse } from 'next/server';
import { computeResponse, suggestOptimalVolume } from '@/lib/acoustic/simulate';

// POST /api/simulate — run an acoustic simulation and return all curves.
export async function POST(request) {
  try {
    const body = await request.json();
    const { driver, enclosure, filters, freq_range, n_points } = body;
    if (!driver || !enclosure) {
      return NextResponse.json({ error: 'driver and enclosure are required' }, { status: 400 });
    }
    const result = computeResponse(
      driver,
      enclosure,
      filters ?? null,
      freq_range ?? [10, 500],
      n_points ?? 500
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  }
}
