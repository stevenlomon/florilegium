import { rekindledReadingNoteKeys, timelineEntryKey } from './journeyTimelineCopy';

const entry = (
  id: string,
  logPostId: string,
  noteType: string
) => ({ id, log_post_id: logPostId, note_type: noteType });

describe('rekindledReadingNoteKeys', () => {
  test('the first reading note after a dropped journey is the comeback', () => {
    const entries = [
      entry('j1', 'drop', 'dropped'),
      entry('j1', 'back', 'progress'),
      entry('j1', 'later', 'progress'),
    ];

    const keys = rekindledReadingNoteKeys(entries);

    expect(keys.has(timelineEntryKey(entries[1]))).toBe(true);
    expect(keys.has(timelineEntryKey(entries[2]))).toBe(false);
  });

  test('the first reading note after putting a journey on hold is the comeback', () => {
    const entries = [
      entry('j1', 'hold', 'shelved'),
      entry('j1', 'session', 'session'),
      entry('j1', 'later', 'progress'),
    ];

    const keys = rekindledReadingNoteKeys(entries);

    expect(keys.has(timelineEntryKey(entries[1]))).toBe(true);
    expect(keys.has(timelineEntryKey(entries[2]))).toBe(false);
  });

  test('ordinary reading notes stay ordinary', () => {
    const entries = [
      entry('j1', 'one', 'progress'),
      entry('j1', 'two', 'session'),
    ];

    expect(rekindledReadingNoteKeys(entries).size).toBe(0);
  });
});
