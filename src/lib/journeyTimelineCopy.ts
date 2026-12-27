// Dedicated utility helpers for Reading Notes and the Journey Timeline UI

export type JourneyTimelineEntry = {
  id: string;
  log_post_id?: string | null;
  note_type?: string | null;
  rekindled?: boolean;
  started_at?: string | null;
  finished_at: string | null;
  iteration: number;
  current_page: number;
  pages_read?: number | null;
};

export function timelineEntryKey(entry: { id: string; log_post_id?: string | null }): string {
  return entry.log_post_id ? `${entry.id}-${entry.log_post_id}` : entry.id;
}

// The first Reading Note after a Journey Ended or Journey Put on Hold card is the comeback.
export function rekindledReadingNoteKeys(
  entries: Array<{ id: string; log_post_id?: string | null; note_type?: string | null }>
): Set<string> {
  const keys = new Set<string>();
  let awaitingRekindle = false;

  for (const entry of entries) {
    if (entry.note_type === 'dropped' || entry.note_type === 'shelved') {
      awaitingRekindle = true;
      continue;
    }

    if (
      awaitingRekindle &&
      (entry.note_type === 'progress' || entry.note_type === 'session')
    ) {
      keys.add(timelineEntryKey(entry));
      awaitingRekindle = false;
    }
  }

  return keys;
}

export function journeyTimelineLabel(entry: {
  note_type?: string | null;
  rekindled?: boolean;
  finished_at: string | null;
  statusId: number;
  isLatest: boolean;
  isFirstOfDuplicate: boolean;
  isRekindledReadingNote: boolean;
}): string {
  const noteType = entry.note_type;
  const currentStatus = Number(entry.statusId);
  const isFinished = entry.finished_at !== null;

  // Session wrap-up notes share Reading Note chrome with Reading Tracks progress notes.
  // The first of those notes after Journey Ended or Journey Put on Hold is the comeback.
  if (noteType === 'progress' || noteType === 'session') {
    return entry.isRekindledReadingNote ? 'Journey Rekindled' : 'Reading Note';
  }
  if (noteType === 'shelved') return 'Journey Put on Hold';
  if (noteType === 'dropped') return 'Journey Ended';
  // A finished journey is a Completed Read even when it was rekindled earlier.
  // Journey Rekindled stays on the first reading note after a drop or a hold.
  if (noteType === 'finished') return 'Completed Read';
  if (entry.isFirstOfDuplicate) return entry.rekindled ? 'Journey Ended' : 'Journey On Hold';
  if (isFinished) {
    if (currentStatus === 4 && entry.isLatest) return 'Journey Ended';
    return 'Completed Read';
  }
  return currentStatus === 2 ? 'Active Read' : 'Journey On Hold';
}

export function journeyTimelinePageSubtext(entry: {
  label: string;
  note_type?: string | null;
  current_page: number;
  pages_read?: number | null;
}): string {
  const page = entry.pages_read ?? entry.current_page;

  // Session wrap-up always collects Page Reached now, so noted sessions get the same
  // "At page X" certainty as Reading Tracks progress. Guard remains for older End Early
  // notes that were saved without a page. These omit the line.
  if (entry.label === 'Active Read') {
    return `Currently on page ${entry.current_page}`;
  }
  if (entry.label === 'Journey On Hold') {
    return entry.current_page === 0
      ? 'Put on hold before properly starting'
      : `Put on hold at page ${entry.current_page}`;
  }
  if (entry.label === 'Journey Put on Hold') {
    return page === 0
      ? 'Journey put on hold before properly starting'
      : `Journey put on hold at page ${page}`;
  }
  if (entry.label === 'Journey Ended') {
    return `Journey ended at page ${page}`;
  }
  if (
    entry.label === 'Journey Rekindled' &&
    (entry.note_type === 'progress' || entry.note_type === 'session')
  ) {
    return `Journey rekindled at page ${page}`;
  }
  if (
    entry.label === 'Reading Note' &&
    (entry.pages_read != null || entry.note_type !== 'session')
  ) {
    return `At page ${page}`;
  }
  return '';
}

// Multi-note journeys already show the start line on the first card.
// A single Active Read card and a single Reading Note get that same line.
// A single past journey keeps its own start and finish dates on the card.
export function journeyShowsStartHeader(input: {
  startedAt?: string | null;
  label: string;
  isFirstCardOfJourney: boolean;
  cardCountForJourney: number;
}): boolean {
  if (!input.startedAt || !input.isFirstCardOfJourney) return false;
  if (input.cardCountForJourney > 1) return true;
  return input.label === 'Active Read' || input.label === 'Reading Note';
}

export function journeyTimelineCards(entries: JourneyTimelineEntry[], statusId: number) {
  const sorted = [...entries].sort((a, b) => a.iteration - b.iteration);
  const journeyIdCounts = new Map<string, number>();
  sorted.forEach((entry) => journeyIdCounts.set(entry.id, (journeyIdCounts.get(entry.id) || 0) + 1));
  const journeyIdSeen = new Map<string, number>();
  const rekindledNoteKeys = rekindledReadingNoteKeys(sorted);

  return sorted.map((entry, index) => {
    const thisIdSeenCount = (journeyIdSeen.get(entry.id) || 0) + 1;
    journeyIdSeen.set(entry.id, thisIdSeenCount);
    const totalForThisId = journeyIdCounts.get(entry.id) || 1;
    const isFirstOfDuplicate = totalForThisId > 1 && thisIdSeenCount === 1;
    const isLatest = index === sorted.length - 1;
    const label = journeyTimelineLabel({
      note_type: entry.note_type,
      rekindled: entry.rekindled,
      finished_at: entry.finished_at,
      statusId,
      isLatest,
      isFirstOfDuplicate,
      isRekindledReadingNote: rekindledNoteKeys.has(timelineEntryKey(entry)),
    });

    return {
      entry,
      label,
      pageSubtext: journeyTimelinePageSubtext({
        label,
        note_type: entry.note_type,
        current_page: entry.current_page,
        pages_read: entry.pages_read,
      }),
      showStartHeader: journeyShowsStartHeader({
        startedAt: entry.started_at,
        label,
        isFirstCardOfJourney: thisIdSeenCount === 1,
        cardCountForJourney: totalForThisId,
      }),
    };
  });
}
