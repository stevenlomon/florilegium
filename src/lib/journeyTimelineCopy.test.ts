import {
  journeyTimelineCards,
  rekindledReadingNoteKeys,
  timelineEntryKey,
  type JourneyTimelineEntry,
} from './journeyTimelineCopy';

const entry = (
  id: string,
  logPostId: string,
  noteType: string
) => ({ id, log_post_id: logPostId, note_type: noteType });

const timelineEntry = (
  overrides: Partial<JourneyTimelineEntry> & Pick<JourneyTimelineEntry, 'id' | 'iteration'>
): JourneyTimelineEntry => ({
  finished_at: null,
  current_page: 0,
  rekindled: false,
  ...overrides,
});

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

describe('journeyTimelineCards', () => {
  test('a DNF and the later comeback stay on one journey as Ended then Rekindled', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'beale',
        log_post_id: 'dnf',
        note_type: 'dropped',
        iteration: 1,
        finished_at: null,
        current_page: 83,
        pages_read: 30,
        rekindled: true,
      }),
      timelineEntry({
        id: 'beale',
        log_post_id: 'back',
        note_type: 'progress',
        iteration: 1,
        finished_at: null,
        current_page: 83,
        pages_read: 83,
        rekindled: true,
      }),
      timelineEntry({
        id: 'beale',
        log_post_id: 'hold',
        note_type: 'shelved',
        iteration: 1,
        finished_at: null,
        current_page: 83,
        pages_read: 83,
        rekindled: true,
      }),
    ], 5);

    expect(cards.map((card) => card.entry.id)).toEqual(['beale', 'beale', 'beale']);
    expect(cards.map((card) => card.label)).toEqual([
      'Journey Ended',
      'Journey Rekindled',
      'Journey Put on Hold',
    ]);
    expect(cards.map((card) => card.pageSubtext)).toEqual([
      'Journey ended at page 30',
      'Journey rekindled at page 83',
      'Journey put on hold at page 83',
    ]);
  });

  test('a later reading note after the comeback stays a Reading Note', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'misery',
        log_post_id: 'dnf',
        note_type: 'dropped',
        iteration: 1,
        current_page: 314,
        pages_read: 15,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'back',
        note_type: 'progress',
        iteration: 1,
        current_page: 314,
        pages_read: 10,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'later',
        note_type: 'progress',
        iteration: 1,
        current_page: 314,
        pages_read: 30,
        rekindled: true,
      }),
    ], 2);

    expect(cards.map((card) => card.label)).toEqual([
      'Journey Ended',
      'Journey Rekindled',
      'Reading Note',
    ]);
  });

  test('a finished first read followed by a re-read keeps Completed Read and a second journey', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'first-read',
        log_post_id: 'done',
        note_type: 'general',
        iteration: 1,
        finished_at: '2022-05-28T00:00:00.000Z',
        current_page: 0,
      }),
      timelineEntry({
        id: 're-read',
        log_post_id: 'again',
        note_type: 'progress',
        iteration: 2,
        finished_at: '2026-08-26T00:00:00.000Z',
        current_page: 121,
        pages_read: 30,
      }),
    ], 3);

    expect(cards.map((card) => card.entry.id)).toEqual(['first-read', 're-read']);
    expect(cards.map((card) => card.entry.iteration)).toEqual([1, 2]);
    expect(cards[0].label).toBe('Completed Read');
    expect(cards[1].label).toBe('Reading Note');
  });

  test('finishing a rekindled journey labels the completion note Completed Read', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'misery',
        log_post_id: 'dnf',
        note_type: 'dropped',
        iteration: 1,
        finished_at: '2026-12-26T00:00:00.000Z',
        current_page: 369,
        pages_read: 15,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'back',
        note_type: 'progress',
        iteration: 1,
        finished_at: '2026-12-26T00:00:00.000Z',
        current_page: 369,
        pages_read: 10,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'hold',
        note_type: 'shelved',
        iteration: 1,
        finished_at: '2026-12-26T00:00:00.000Z',
        current_page: 369,
        pages_read: 103,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'return',
        note_type: 'progress',
        iteration: 1,
        finished_at: '2026-12-26T00:00:00.000Z',
        current_page: 369,
        pages_read: 113,
        rekindled: true,
      }),
      timelineEntry({
        id: 'misery',
        log_post_id: 'done',
        note_type: 'general',
        iteration: 1,
        finished_at: '2026-12-26T00:00:00.000Z',
        current_page: 369,
        rekindled: true,
      }),
    ], 3);

    expect(cards.map((card) => card.label)).toEqual([
      'Journey Ended',
      'Journey Rekindled',
      'Journey Put on Hold',
      'Journey Rekindled',
      'Completed Read',
    ]);
    expect(cards[4].pageSubtext).toBe('');
  });

  test('a currently dropped journey without a dropped note still labels Journey Ended', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'dropped-book',
        note_type: 'general',
        iteration: 1,
        finished_at: '2026-09-10T00:00:00.000Z',
        current_page: 40,
      }),
    ], 4);

    expect(cards[0].label).toBe('Journey Ended');
    expect(cards[0].pageSubtext).toBe('Journey ended at page 40');
  });

  test('a single Active Read card shows the journey start line', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'orphans',
        iteration: 1,
        started_at: '2026-12-27T04:26:36.316Z',
        current_page: 0,
      }),
    ], 2);

    expect(cards[0].label).toBe('Active Read');
    expect(cards[0].showStartHeader).toBe(true);
  });

  test('a single Reading Note shows the journey start line', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'never-let-me-go',
        log_post_id: 'session-note',
        note_type: 'session',
        iteration: 1,
        started_at: '2026-12-27T04:26:36.316Z',
        current_page: 25,
        pages_read: 25,
      }),
    ], 2);

    expect(cards[0].label).toBe('Reading Note');
    expect(cards[0].showStartHeader).toBe(true);
  });

  test('a single past journey card keeps its own dates and no start line', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'past-read',
        log_post_id: 'finished-note',
        note_type: 'finished',
        iteration: 1,
        started_at: '2026-11-12T23:00:00.000Z',
        finished_at: '2026-11-28T00:00:00.000Z',
        current_page: 0,
      }),
    ], 3);

    expect(cards[0].label).toBe('Completed Read');
    expect(cards[0].showStartHeader).toBe(false);
  });

  test('a multi-note journey still shows the start line on the first card only', () => {
    const cards = journeyTimelineCards([
      timelineEntry({
        id: 'half-blood',
        log_post_id: 'first',
        note_type: 'progress',
        iteration: 1,
        started_at: '2026-11-12T23:00:00.000Z',
        current_page: 505,
        pages_read: 100,
      }),
      timelineEntry({
        id: 'half-blood',
        log_post_id: 'second',
        note_type: 'progress',
        iteration: 1,
        started_at: '2026-11-12T23:00:00.000Z',
        current_page: 505,
        pages_read: 173,
      }),
    ], 2);

    expect(cards.map((card) => card.showStartHeader)).toEqual([true, false]);
  });
});
