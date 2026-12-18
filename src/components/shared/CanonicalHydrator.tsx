'use client';

import { useEffect } from 'react';

interface CanonicalHydratorProps {
  olWorkIds?: string[];
}

const inFlight = new Set<string>();

// This is an interesting Client Component. We want search clustering to happen on the server, but we also want it...
//  *after* the result page has rendered! So that the grid does not wait. The browser cannot do that clustering 
// itself; it needs Postgres, and this app keeps Open Library calls on the server.
// After the result page has rendered, this Client Component POSTs the current OL work ids to /api/canonical/hydrate.
// Clustering does not need a Client Component. This messenger does, because it uses browser fetch and waits until 
// render is done before starting the POST.

// It uses a fire-and-forget async pattern: we start the work, then continue without waiting for the result. We...
// actually already use this on the Book page! Wow. There we're not awaiting as to not slow down page rendering
export default function CanonicalHydrator({ olWorkIds }: CanonicalHydratorProps) {
  const olWorkIdKey = (olWorkIds ?? []).join(',');

  useEffect(() => {
    const ids = olWorkIdKey ? olWorkIdKey.split(',') : [];
    if (ids.length === 0 || inFlight.has(olWorkIdKey)) return;

    inFlight.add(olWorkIdKey);
    const controller = new AbortController();

    void fetch('/api/canonical/hydrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ olWorkIds: ids }),
      signal: controller.signal,
    }).catch((error) => {
      if (controller.signal.aborted) return;
      console.warn('[canonical] background hydration skipped:', error);
    }).finally(() => {
      inFlight.delete(olWorkIdKey);
    });

    return () => {
      controller.abort();
      inFlight.delete(olWorkIdKey);
    };
  }, [olWorkIdKey]);

  return null;
}
