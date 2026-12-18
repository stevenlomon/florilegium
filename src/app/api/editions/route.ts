import { NextResponse } from 'next/server';
import { getEditionsForCanonicalWork } from '@/lib/canonical/editions';

// The secure middleman between the browser and Open Library. Once again; the browser never talks directly to Open Library! These routes 
// are the part of the code that uses the `api.ts` API functions
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const workId = searchParams.get("workId");

  if (!workId) {
    return NextResponse.json({ error: "Missing workId" }, { status: 400 });
  }

  try {
    // Cache and conditional Labor Illusion is already taken care of by
    const editions = await getEditionsForCanonicalWork(workId);

    return NextResponse.json({ success: "ok", data: editions });
  } catch (error) {
    console.error("Editions Route Handler Error:", error);
    return NextResponse.json({ error: "Failed to fetch editions" }, { status: 500 });
  }
};