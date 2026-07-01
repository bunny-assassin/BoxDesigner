import { NextResponse } from 'next/server';
import { solveBox } from '@/lib/box/planner';

// POST /api/box/plan — solve box dimensions from target volume + constraints.
export async function POST(request) {
  try {
    const { target_volume_liters, constraints, material_mm } = await request.json();
    if (!target_volume_liters) {
      return NextResponse.json({ error: 'target_volume_liters is required' }, { status: 400 });
    }
    const result = solveBox(target_volume_liters, constraints ?? {}, material_mm ?? 18.0);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  }
}
