import { generateSvgCutsheet } from '@/lib/box/cutsheet';

// POST /api/box/cutsheet/svg — return an SVG cut sheet for the given panels.
export async function POST(request) {
  try {
    const { panels, scale } = await request.json();
    if (!panels || !Array.isArray(panels)) {
      return new Response(JSON.stringify({ error: 'panels array is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const svg = generateSvgCutsheet(panels, scale ?? 0.25);
    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml',
        'Content-Disposition': 'inline; filename="cutsheet.svg"',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err?.message ?? err) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
