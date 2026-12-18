import { NextResponse } from 'next/server';
import { ensureCanonicalsForOlWorkIds } from '@/lib/canonical/cluster';

// Bridge from CanonicalHydrator to server clustering.
// Reads olWorkIds from the body, then awaits ensureCanonicalsForOlWorkIds.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const olWorkIds = Array.isArray(body.olWorkIds)
      ? body.olWorkIds.filter((id: unknown) => typeof id === 'string')
      : [];
    await ensureCanonicalsForOlWorkIds(olWorkIds);
    return NextResponse.json({ success: 'ok', hydrated: olWorkIds.length });
  } catch (error) {
    console.error('Canonical hydrate error:', error);
    return NextResponse.json({ error: 'Failed to hydrate canonical works' }, { status: 500 });
  }
}
