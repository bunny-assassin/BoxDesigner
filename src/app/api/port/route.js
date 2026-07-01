import { NextResponse } from 'next/server';
import {
  solveRoundPortLength,
  solveRectPortLength,
  solveRectPortFromArea,
  solveBestRectPort,
  solveFbFromPort,
} from '@/lib/acoustic/port';

// POST /api/port — unified port solver.
// body.kind: "round" | "rect" | "rect-area" | "best-fit" | "verify-fb"
export async function POST(request) {
  try {
    const body = await request.json();
    const kind = body.kind ?? 'round';
    let result;
    switch (kind) {
      case 'round':
        result = solveRoundPortLength(body);
        break;
      case 'rect':
        result = solveRectPortLength(body);
        break;
      case 'rect-area':
        result = solveRectPortFromArea(body);
        break;
      case 'best-fit':
        result = solveBestRectPort(body);
        break;
      case 'verify-fb':
        result = { fb_hz: solveFbFromPort(body) };
        break;
      default:
        return NextResponse.json({ error: `Unknown port kind: ${kind}` }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  }
}
