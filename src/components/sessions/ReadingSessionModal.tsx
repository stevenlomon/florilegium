// This modal code is *a lot*. A lot. I want to belive I understand all of the props and "ingredients"
// *going into it*. From this, I will allow myself the luxury of "It looks good, feels good and just works"
'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import {
  READING_SESSION_DEFAULT_MINUTES,
  READING_SESSION_PRESETS_MINUTES,
} from '@/lib/constants';
import type { ReadingSessionCandidate, ReadingSessionSeed } from '@/lib/db/reading-sessions';
import {
  AudioEngine,
  SESSION_TIMER_STATES,
  StorageManager,
  TimeFormatter,
  useTimerEngine,
} from '@/lib/reading-sessions';

type SessionPhase = 'setup' | 'running' | 'wrap-up';
type SessionPreset = (typeof READING_SESSION_PRESETS_MINUTES)[number];

function isSessionPreset(value: number): value is SessionPreset {
  return (READING_SESSION_PRESETS_MINUTES as readonly number[]).includes(value);
}

function coverSrc(candidate: ReadingSessionCandidate) {
  return candidate.custom_cover_url || candidate.cover_image_url;
}

function pagePrefill(candidate: ReadingSessionCandidate | null) {
  if (!candidate || candidate.current_page == null) return '';
  return String(candidate.current_page);
}

export default function ReadingSessionModal({
  seed,
  onClose,
}: {
  seed: ReadingSessionSeed | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const candidates = seed?.candidates ?? [];

  const defaultMinutes =
    typeof seed?.defaultSessionMinutes === 'number' &&
    isSessionPreset(seed.defaultSessionMinutes)
      ? seed.defaultSessionMinutes
      : READING_SESSION_DEFAULT_MINUTES;

  const initialCandidate = candidates.length === 1 ? candidates[0] : null;

  const [phase, setPhase] = useState<SessionPhase>('setup');
  const [selectedJourneyId, setSelectedJourneyId] = useState<string | null>(
    initialCandidate?.reading_journey_id ?? null
  );
  const [selectedMinutes, setSelectedMinutes] = useState<SessionPreset>(defaultMinutes);
  const [startingPage, setStartingPage] = useState(() => pagePrefill(initialCandidate));
  const [lastUsedMinutes] = useState(() => StorageManager.loadLastPreset());
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);
  const [minutesLogged, setMinutesLogged] = useState(0);
  const [endingPage, setEndingPage] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const intendedSecondsRef = useRef(defaultMinutes * 60);
  const intendedMinutesRef = useRef(defaultMinutes);
  const wrapUpPagePrefillRef = useRef(startingPage);

  const selected = candidates.find((c) => c.reading_journey_id === selectedJourneyId) ?? null;

  const enterWrapUpFromTimer = () => {
    setEndedEarly(false);
    setMinutesLogged(intendedMinutesRef.current);
    setEndingPage(wrapUpPagePrefillRef.current);
    setPhase('wrap-up');
  };

  const timer = useTimerEngine(selectedMinutes * 60, {
    onComplete: enterWrapUpFromTimer,
  });

  useEscapeKey(() => {
    if (phase === 'setup' && !showResetConfirm) onClose();
  }, phase === 'setup');

  const selectCandidate = (candidate: ReadingSessionCandidate) => {
    setSelectedJourneyId(candidate.reading_journey_id);
    setStartingPage(pagePrefill(candidate));
  };

  const handleStart = async () => {
    if (!selected) return;
    setError('');
    intendedMinutesRef.current = selectedMinutes;
    intendedSecondsRef.current = selectedMinutes * 60;
    wrapUpPagePrefillRef.current = startingPage;
    await AudioEngine.unlock();
    timer.start(selectedMinutes * 60);
    setPhase('running');
  };

  const handleEndEarly = () => {
    const remaining = timer.totalSeconds;
    timer.pause();
    const elapsedSeconds = Math.max(0, intendedSecondsRef.current - remaining);
    const logged = Math.max(1, Math.round(elapsedSeconds / 60));
    setEndedEarly(true);
    setMinutesLogged(logged);
    setEndingPage(startingPage);
    setPhase('wrap-up');
    StorageManager.clearSession();
  };

  const requestReset = () => {
    if (timer.status === SESSION_TIMER_STATES.RUNNING) timer.pause();
    setShowResetConfirm(true);
  };

  const confirmReset = () => {
    timer.reset();
    setShowResetConfirm(false);
    setPhase('setup');
    setEndedEarly(false);
    setNotes('');
    setError('');
  };

  const cancelReset = () => {
    setShowResetConfirm(false);
    if (timer.status === SESSION_TIMER_STATES.PAUSED) timer.resume();
  };

  const handleSaveWrapUp = async () => {
    if (!selected) return;

    const trimmedPage = endingPage.trim();
    if (!endedEarly && trimmedPage === '') {
      setError('Please enter the page you reached.');
      return;
    }

    let pageNumber: number | null = null;
    if (trimmedPage !== '') {
      pageNumber = parseInt(trimmedPage, 10);
      if (!Number.isFinite(pageNumber) || pageNumber < 0) {
        setError('Please enter a valid page number.');
        return;
      }
    }

    setIsSaving(true);
    setError('');

    try {
      if (pageNumber != null) {
        const journeyRes = await fetch('/api/journey', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookshelf_item_id: selected.bookshelf_item_id,
            current_page: pageNumber,
          }),
        });
        if (!journeyRes.ok) {
          const data = await journeyRes.json();
          throw new Error(data.error || 'Failed to update page.');
        }
      }

      const logRes = await fetch('/api/log-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reading_journey_id: selected.reading_journey_id,
          note_type: 'session',
          notes: notes.trim(),
          pages_read: pageNumber,
          minutes_logged: minutesLogged,
          intended_minutes: intendedMinutesRef.current,
        }),
      });

      if (!logRes.ok) {
        const data = await logRes.json();
        throw new Error(data.error || 'Failed to save reading session.');
      }

      StorageManager.saveLastPreset(intendedMinutesRef.current);
      timer.reset();
      router.refresh();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2C302E]/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FCF9F2] rounded-lg shadow-2xl flex flex-col p-6 md:p-8 relative animate-in zoom-in-95 duration-300 border border-[#E5E0D8]">
        <button
          type="button"
          onClick={() => {
            if (phase === 'running') {
              requestReset();
              return;
            }
            timer.reset();
            onClose();
          }}
          className="absolute top-4 right-4 text-[#5C613E] hover:text-[#2C302E] transition-colors"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {phase === 'setup' && (
          <div className="flex flex-col gap-6">
            <div>
              <h2 className="font-heading text-3xl text-[#2C302E]">Reading Session</h2>
              <p className="font-serif italic text-[#5C613E] mt-1">
                Time in the company of a book — no page targets.
              </p>
            </div>

            {candidates.length === 0 ? (
              <div className="text-center py-8">
                <p className="font-serif text-[#5C613E] mb-4">
                  Nothing is open on the desk yet. Assign a Currently Reading book on your Reading Tracks to begin.
                </p>
                <Link
                  href="/"
                  onClick={onClose}
                  className="inline-flex bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase px-5 py-2.5 rounded-md hover:bg-[#5C613E] transition-colors"
                >
                  Go to Reading Tracks
                </Link>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3">
                  <p className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]">
                    Book
                  </p>
                  <div className="flex flex-col gap-2">
                    {candidates.map((candidate) => {
                      const active = candidate.reading_journey_id === selectedJourneyId;
                      const src = coverSrc(candidate);
                      return (
                        <button
                          key={candidate.reading_journey_id}
                          type="button"
                          onClick={() => selectCandidate(candidate)}
                          className={`flex items-center gap-3 p-3 rounded-md border text-left transition-colors ${
                            active
                              ? 'border-[#424B2E] bg-[#EFEBE1]/80'
                              : 'border-[#E5E0D8] bg-white/40 hover:border-[#5C613E]'
                          }`}
                        >
                          <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-[#EFEBE1]">
                            {src ? (
                              <Image
                                src={src}
                                alt=""
                                fill
                                className="object-cover"
                                sizes="40px"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="font-heading text-lg text-[#2C302E] truncate">
                              {candidate.title}
                            </p>
                            <p className="font-serif text-sm text-[#5C613E] truncate">
                              {candidate.author}
                            </p>
                            <p className="font-sans text-[10px] uppercase tracking-wider text-[#5C613E]/80 mt-1">
                              {candidate.track_title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="session-starting-page"
                    className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]"
                  >
                    Current page
                  </label>
                  <input
                    id="session-starting-page"
                    type="number"
                    min={0}
                    value={startingPage}
                    onChange={(e) => setStartingPage(e.target.value)}
                    className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-2 font-serif text-[#2C302E]"
                  />
                  <p className="font-serif text-sm italic text-[#5C613E]">
                    A gentle reminder to verify the page before you begin.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <p className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]">
                    Duration
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {READING_SESSION_PRESETS_MINUTES.map((minutes) => {
                      const isActive = selectedMinutes === minutes;
                      const usedLast = lastUsedMinutes === minutes;
                      return (
                        <button
                          key={minutes}
                          type="button"
                          onClick={() => setSelectedMinutes(minutes)}
                          className={`relative min-w-14 px-3 py-2 rounded-md border font-sans text-xs font-semibold tracking-wide transition-colors ${
                            isActive
                              ? 'bg-[#424B2E] border-[#424B2E] text-[#FCF9F2]'
                              : 'bg-[#FCF9F2] border-[#E5E0D8] text-[#5C613E] hover:border-[#5C613E]'
                          }`}
                        >
                          {minutes}
                          {usedLast && (
                            <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-serif text-[10px] italic text-[#5C613E]/80">
                              Used last time
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {lastUsedMinutes != null && (
                    <div className="h-4" aria-hidden="true" />
                  )}
                </div>

                <button
                  type="button"
                  disabled={!selected}
                  onClick={handleStart}
                  className="w-full mt-2 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase py-3 rounded-md hover:bg-[#5C613E] disabled:opacity-50 transition-colors"
                >
                  Begin session
                </button>
              </>
            )}
          </div>
        )}

        {phase === 'running' && selected && (
          <div className="flex flex-col items-center gap-6 py-4">
            <div className="text-center">
              <h2 className="font-heading text-2xl text-[#2C302E]">{selected.title}</h2>
            </div>

            <p className="font-heading text-6xl md:text-7xl tabular-nums text-[#2C302E] tracking-wide">
              {TimeFormatter.formatTime(timer.totalSeconds)}
            </p>

            <div className="flex flex-wrap justify-center gap-3 w-full">
              {timer.status === SESSION_TIMER_STATES.RUNNING && (
                <button
                  type="button"
                  onClick={timer.pause}
                  className="px-5 py-2.5 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase rounded-md hover:bg-[#5C613E] transition-colors"
                >
                  Pause
                </button>
              )}
              {timer.status === SESSION_TIMER_STATES.PAUSED && (
                <button
                  type="button"
                  onClick={timer.resume}
                  className="px-5 py-2.5 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase rounded-md hover:bg-[#5C613E] transition-colors"
                >
                  Continue
                </button>
              )}
              <button
                type="button"
                onClick={requestReset}
                className="px-5 py-2.5 border border-[#E5E0D8] text-[#5C613E] font-sans text-xs font-bold tracking-wider uppercase rounded-md hover:border-[#5C613E] hover:text-[#2C302E] transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={handleEndEarly}
                className="px-5 py-2.5 border border-[#E5E0D8] text-[#5C613E] font-sans text-xs font-bold tracking-wider uppercase rounded-md hover:border-[#5C613E] hover:text-[#2C302E] transition-colors"
              >
                End early
              </button>
            </div>
          </div>
        )}

        {phase === 'wrap-up' && selected && (
          <div className="flex flex-col gap-6">
            <div>
              <h2 className="font-heading text-3xl text-[#2C302E]">
                {endedEarly ? 'Session paused by life' : 'Session complete'}
              </h2>
              <p className="font-serif italic text-[#5C613E] mt-1">
                {minutesLogged} minute{minutesLogged === 1 ? '' : 's'} with{' '}
                <span className="text-[#424B2E]">{selected.title}</span>
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="session-ending-page"
                className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]"
              >
                Page reached{endedEarly ? ' (optional)' : ''}
              </label>
              <input
                id="session-ending-page"
                type="number"
                min={0}
                value={endingPage}
                onChange={(e) => setEndingPage(e.target.value)}
                className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-2 font-serif text-[#2C302E]"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="session-notes"
                className="font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]"
              >
                Notes (optional)
              </label>
              <textarea
                id="session-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="w-full bg-white/50 border border-[#E5E0D8] rounded-md p-3 font-serif text-[#2C302E] outline-none focus:border-[#424B2E] resize-y"
                placeholder="A line that lingered, a thought mid-page…"
              />
            </div>

            {error && (
              <p className="font-serif text-sm italic text-[#8C3A3A]">{error}</p>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveWrapUp}
              className="w-full bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase py-3 rounded-md hover:bg-[#5C613E] disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save session'}
            </button>
          </div>
        )}

        {showResetConfirm && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#FCF9F2]/90 rounded-lg p-6">
            <div className="w-full max-w-sm text-center">
              <h3 className="font-heading text-2xl text-[#2C302E] mb-2">Reset this session?</h3>
              <p className="font-serif text-sm text-[#5C613E] mb-6">
                The timer returns to setup. Time so far will not be logged.
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={cancelReset}
                  className="px-4 py-2 font-sans text-xs font-bold tracking-wider uppercase text-[#5C613E] hover:text-[#2C302E] transition-colors"
                >
                  Keep going
                </button>
                <button
                  type="button"
                  onClick={confirmReset}
                  className="px-5 py-2 bg-[#424B2E] text-[#FCF9F2] font-sans text-xs font-bold tracking-wider uppercase rounded-md hover:bg-[#5C613E] transition-colors"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
