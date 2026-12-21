// Dedicated utility helpers for Reading Notes and the Journey Timeline UI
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
