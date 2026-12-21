'use client'
// Now a Client Component since it will be interactive!

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { type ReadingJourney } from '@/lib/types';
import { parseUTC } from '@/lib/parseUTC';
import { rekindledReadingNoteKeys, timelineEntryKey } from '@/lib/journeyTimelineCopy';

interface JourneyTimelineProps {
  bookshelfItemId: string;
  journeys: ReadingJourney[];
  statusId: number; // New prop in order to generate the new "JOURNEY ON HOLD" and "JOURNEY ENDED" statuses
}

export default function JourneyTimeline({ bookshelfItemId, journeys = [], statusId }: JourneyTimelineProps) {
  // New state variables for the interactivity
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [startedAt, setStartedAt] = useState('');
  const [finishedAt, setFinishedAt] = useState('');
  const [notes, setNotes] = useState('');

  // States specifically for editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStartedAt, setEditStartedAt] = useState('');
  const [editFinishedAt, setEditFinishedAt] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const confirmTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (confirmDeleteId !== null) {
      confirmTimeoutRef.current = setTimeout(() => setConfirmDeleteId(null), 3000);
      return () => { if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current); };
    }
  }, [confirmDeleteId]);

  const router = useRouter();

  // if (!journeys || journeys.length === 0) {
  //   return (
  //     <div className="w-full p-6 border-2 border-dashed border-[#E5E0D8] rounded-md bg-white/50 text-sm font-sans text-[#5C613E]/70 flex flex-col items-center justify-center">
  //       <span className="text-2xl opacity-30 mb-2">⏳</span>
  //       <span>No reading history logged yet.</span>
  //     </div>
  //   );
  // } Not needed anymore; we happily accept the case where there are zero record Journeys now to allow for the creation of past joruneys!

  // Helper to format Postgres timestamp strings for display
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    // Use our new dedicated parseUTC helper function instead of a DYI `.replace(' ', 'T')` solution
    return parseUTC(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Helper to format Postgres timestamp strings for the input[type="date"]
  const toDateInputValue = (dateString: string | null) => {
    if (!dateString) return '';
    const d = parseUTC(dateString);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const resetForm = () => {
    setStartedAt('');
    setFinishedAt('');
    setNotes('');
    setIsAdding(false);
  };

  const handleSaveJourney = async () => {
    if (!finishedAt) return;

    setIsSaving(true);
    try {
      const res = await fetch('/api/journey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: bookshelfItemId,
          started_at: startedAt ? startedAt : null,
          finished_at: finishedAt,
          notes: notes.trim() || null,
        }),
      });

      if (!res.ok) throw new Error('Failed to save retroactive journey');

      resetForm();
      router.refresh(); // Magic Refresh: updates the modal with the new journey in place!
    } catch (error) {
      console.error(error);
      alert('Failed to log past journey. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const startEditing = (journey: ReadingJourney, editKey: string) => {
    setIsAdding(false);
    setEditingId(editKey);
    setConfirmDeleteId(null);
    setEditStartedAt(toDateInputValue(journey.started_at));
    setEditFinishedAt(toDateInputValue(journey.finished_at));
    setEditNotes(journey.notes || '');
  };

  const handleUpdateJourney = async (journeyId: string, logPostId?: string | null) => {
    setIsUpdating(true);
    try {
      const res = await fetch('/api/journey', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          journey_id: journeyId,
          started_at: editStartedAt ? editStartedAt : null,
          finished_at: editFinishedAt ? editFinishedAt : null,
          notes: editNotes.trim() || null,
          ...(logPostId && { log_post_id: logPostId }),
        }),
      });

      if (!res.ok) throw new Error('Failed to update journey');

      setEditingId(null);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert('Failed to update journey. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteJourney = async (journeyId: string, logPostId?: string | null) => {
    // Tap 1: Ask for confirmation inline
    if (confirmDeleteId !== journeyId) {
      setConfirmDeleteId(journeyId);
      return;
    }

    // Tap 2: Execute!
    setIsDeleting(true);
    try {
      const res = await fetch('/api/journey', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          journey_id: journeyId,
          ...(logPostId && { log_post_id: logPostId }),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete journey');
      }

      setConfirmDeleteId(null);
      setEditingId(null);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : 'Failed to delete journey. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Sort journeys by iteration (1st read, 2nd read, etc.)
  const sortedJourneys = [...journeys].sort((a, b) => a.iteration - b.iteration);

  const journeyIdCounts = new Map<string, number>();
  sortedJourneys.forEach(j => journeyIdCounts.set(j.id, (journeyIdCounts.get(j.id) || 0) + 1));
  const journeyIdSeen = new Map<string, number>();
  const rekindledNoteKeys = rekindledReadingNoteKeys(sortedJourneys);

  // Fully vibe coded return render statement
  return (
    <div className="flex flex-col gap-6">
      {/* TIMELINE LIST */}
      {sortedJourneys.length > 0 ? (
        <div className="flex flex-col gap-6 relative">
          {sortedJourneys.map((journey, index) => { // We grab the index now too so that we can find the latest journey
            const isFinished = journey.finished_at !== null;
            const editKey = journey.log_post_id ? `${journey.id}-${journey.log_post_id}` : journey.id;
            const isEditing = editingId === editKey;
            const isLatest = index === sortedJourneys.length - 1;

            const thisIdSeenCount = (journeyIdSeen.get(journey.id) || 0) + 1;
            journeyIdSeen.set(journey.id, thisIdSeenCount);
            const totalForThisId = journeyIdCounts.get(journey.id) || 1;
            const isFirstOfDuplicate = totalForThisId > 1 && thisIdSeenCount === 1;
            const isLastOfDuplicate = totalForThisId > 1 && thisIdSeenCount === totalForThisId;
            const isNotLastOfDuplicate = totalForThisId > 1 && thisIdSeenCount < totalForThisId;

            const currentStatus = Number(statusId);

            let journeyStatusLabel = '';
            // Session wrap-up notes share Reading Note chrome with Reading Tracks progress notes.
            // The first of those notes after Journey Ended or Journey Put on Hold is the comeback.
            if (journey.note_type === 'progress' || journey.note_type === 'session') {
              journeyStatusLabel = rekindledNoteKeys.has(timelineEntryKey(journey))
                ? 'Journey Rekindled'
                : 'Reading Note';
            } else if (journey.note_type === 'shelved') {
              journeyStatusLabel = 'Journey Put on Hold';
            } else if (journey.note_type === 'dropped') {
              journeyStatusLabel = 'Journey Ended';
            } else if (journey.note_type === 'finished') {
              journeyStatusLabel = journey.rekindled ? 'Journey Rekindled' : 'Completed Read';
            } else if (isFirstOfDuplicate) {
              journeyStatusLabel = journey.rekindled ? 'Journey Ended' : 'Journey On Hold';
            } else if (isFinished) {
              journeyStatusLabel = (currentStatus === 4 && isLatest) ? 'Journey Ended' : journey.rekindled ? 'Journey Rekindled' : 'Completed Read';
            } else {
              journeyStatusLabel = currentStatus === 2 ? 'Active Read' : 'Journey On Hold';
            }

            // Dedicated section of the code to dedicate which copy to show
            // Session wrap-up always collects Page Reached now, so noted sessions get the same
            // "At page X" certainty as Reading Tracks progress. Guard remains for older End Early
            // notes that were saved without a page. These omit the line.
            let pageSubtext = '';
            if (journeyStatusLabel === 'Active Read') {
              pageSubtext = `Currently on page ${journey.current_page}`;
            } else if (journeyStatusLabel === 'Journey On Hold') {
              pageSubtext = journey.current_page === 0
                ? 'Put on hold before properly starting'
                : `Put on hold at page ${journey.current_page}`;
            } else if (journeyStatusLabel === 'Journey Put on Hold') {
              pageSubtext = (journey.pages_read ?? journey.current_page) === 0
                ? 'Journey put on hold before properly starting'
                : `Journey put on hold at page ${journey.pages_read ?? journey.current_page}`;
            } else if (journeyStatusLabel === 'Journey Ended') {
              pageSubtext = `Journey ended at page ${journey.pages_read ?? journey.current_page}`;
            } else if (
              journeyStatusLabel === 'Journey Rekindled' &&
              (journey.note_type === 'progress' || journey.note_type === 'session')
            ) {
              pageSubtext = `Journey rekindled at page ${journey.pages_read ?? journey.current_page}`;
            } else if (
              journeyStatusLabel === 'Reading Note' &&
              (journey.pages_read != null || journey.note_type !== 'session')
            ) {
              pageSubtext = `At page ${journey.pages_read ?? journey.current_page}`;
            }

            return (
              <div key={`${journey.id}-${thisIdSeenCount}`} className={`relative z-10 flex items-start gap-4 group ${isFirstOfDuplicate ? 'mt-8' : ''}`}>
                {!isLatest && sortedJourneys.length > 1 && (
                  <div className="absolute left-3.75 top-1/2 bottom-0 w-px bg-[#E5E0D8] -z-10" style={{ marginBottom: '-24px' }} />
                )}
                {index > 0 && sortedJourneys.length > 1 && (
                  <div className="absolute left-3.75 top-0 bottom-1/2 w-px bg-[#E5E0D8] -z-10" style={{ marginTop: '-24px' }} />
                )}
                {/* Node */}
                {isNotLastOfDuplicate ? (
                  isFirstOfDuplicate ? (
                    <div className="w-8 h-8 shrink-0 self-center flex items-center justify-center">
                      <svg viewBox="0 0 20 20" fill="none" className="w-8 h-8 text-[#424B2E]/50">
                        <path d="M10 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                        <path d="M10 4l5 7H10" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
                        <path d="M4 14.5h12l-1.5 3.5h-9l-1.5-3.5z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  ) : (
                    <div className="w-8 h-8 shrink-0 mt-1" />
                  )
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 self-center border-2 shadow-sm transition-colors ${isFinished && !isEditing
                      ? 'bg-[#EFEBE1] border-[#424B2E] text-[#424B2E]'
                      : 'bg-white border-[#5C613E]/50 text-[#5C613E]'
                      }`}
                  >
                    <span className="font-sans text-[10px] font-bold">{journey.iteration}</span>
                  </div>
                )}

                {/* Journey Start Header — only for journeys with multiple log posts */}
                {isFirstOfDuplicate && journey.started_at && (
                  <div className="absolute -top-5 left-0 right-0 text-center font-sans text-[10px] font-bold uppercase tracking-widest text-[#5C613E]/70">
                    {journey.iteration === 1 ? '1st' : journey.iteration === 2 ? '2nd' : journey.iteration === 3 ? '3rd' : `${journey.iteration}th`} Journey — Started {formatDate(journey.started_at)}
                  </div>
                )}

                {/* Card */}
                {isEditing ? (
                  <div className="flex-1 bg-white border border-[#E5E0D8] rounded-md p-4 shadow-sm animate-in fade-in duration-200">
                    {totalForThisId === 1 && (!journey.note_type || journey.note_type === 'general' || journey.note_type === 'finished') && ( // No note_type -> Retroactive past Reading Journey. 'general' -> Raw thoughts from CelebrationModal. 'finished' -> Completed Read. All are self-contained journeys where we show Started and Finished date!
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                        <div className="flex flex-col gap-1">
                          <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
                            Started Date (Optional)
                          </label>
                          <input
                            type="date"
                            value={editStartedAt}
                            onChange={(e) => setEditStartedAt(e.target.value)}
                            className="bg-[#FCF9F2] border border-[#E5E0D8] rounded px-3 py-1.5 font-sans text-xs text-[#2C302E] outline-none focus:border-[#424B2E]"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
                            Finished Date
                          </label>
                          <input
                            type="date"
                            value={editFinishedAt}
                            onChange={(e) => setEditFinishedAt(e.target.value)}
                            className="bg-[#FCF9F2] border border-[#E5E0D8] rounded px-3 py-1.5 font-sans text-xs text-[#2C302E] outline-none focus:border-[#424B2E]"
                          />
                        </div>
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
                        Raw Thoughts (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="What lingers in your mind from this specific read-through?"
                        className="bg-[#FCF9F2] border border-[#E5E0D8] rounded p-3 font-serif text-sm text-[#2C302E] placeholder:text-[#5C613E]/50 outline-none focus:border-[#424B2E] resize-y"
                      />
                    </div>

                    {/* Unified Action Bar */}
                    <div className="flex items-center justify-end gap-3 pt-4 mt-2 border-t border-[#E5E0D8]">
                      {(isFinished || journeyStatusLabel === 'Journey On Hold') && (() => {
                        const hasNotes = editNotes.trim().length > 0;
                        const isConfirming = confirmDeleteId === journey.id;

                        return (
                          <div className="flex items-center mr-2">
                            <button
                              type="button"
                              onClick={() => handleDeleteJourney(journey.id, totalForThisId === 1 ? undefined : journey.log_post_id)} // Standalone journey passes log_post_id as `undefined` in order to achieve the effect of one delete. Multi-log-post journeys still pass log_post_id as before
                              onMouseLeave={() => setConfirmDeleteId(null)}
                              onBlur={() => setConfirmDeleteId(null)}
                              disabled={isUpdating || isDeleting || hasNotes}
                              title={hasNotes ? "Clear raw thoughts before deleting journey" : undefined}
                              className={`px-3 py-2 text-xs font-sans uppercase tracking-widest rounded transition-all ${hasNotes
                                  ? 'text-[#8C3A3A]/30 cursor-not-allowed'
                                  : isConfirming
                                    ? 'bg-[#8C3A3A] text-white font-semibold'
                                    : 'text-[#8C3A3A]/70 hover:text-[#8C3A3A] hover:bg-[#8C3A3A]/10'
                                } disabled:opacity-50`}
                            >
                              {isDeleting
                                ? 'Deleting...'
                                : isConfirming
                                  ? 'Confirm Delete?'
                                  : 'Delete'}
                            </button>
                            {hasNotes && (
                              <span className="text-[10px] font-serif italic text-[#8C3A3A]/60 ml-1">
                                *Clear thoughts to delete
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setConfirmDeleteId(null);
                        }}
                        disabled={isUpdating || isDeleting}
                        className="px-3 py-2 text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E] hover:bg-[#5C613E]/10 rounded transition-all disabled:opacity-50"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUpdateJourney(journey.id, journey.log_post_id)}
                        disabled={isUpdating || isDeleting}
                        className="px-5 py-2 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#343b24] transition-colors shadow-sm"
                      >
                        {isUpdating ? 'Saving...' : 'Save Updates'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 bg-white/60 border border-[#E5E0D8] rounded-md p-4 transition-all">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-sans text-xs font-bold tracking-widest uppercase text-[#2C302E]">
                        {/* Now uses the dynamic label rather than a hard coded ternary statement */}
                        {journeyStatusLabel}
                      </h4>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => startEditing(journey, editKey)}
                          className="text-xs font-sans text-[#5C613E]/50 hover:text-[#424B2E] md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                        >
                          Edit
                        </button>
                        <span className={`text-xs font-serif italic ${isFinished ? 'text-[#5C613E]' : 'text-[#424B2E] font-medium'}`}>
                          {totalForThisId === 1
                            ? (isFinished
                                ? (journey.started_at ? `${formatDate(journey.started_at)} — ${formatDate(journey.finished_at)}` : `Finished ${formatDate(journey.finished_at)}`)
                                // Updated logic here: 
                                // If `log_post_created_at exists` → show it (this is a note with its own timestamp)
                                // Otherwise → show `started_at` (this is a bare journey with no notes, like an active read)
                                : (journey.log_post_created_at
                                    ? formatDate(journey.log_post_created_at)
                                    : (journey.started_at ? formatDate(journey.started_at) : '')))
                            : isFirstOfDuplicate
                              ? (journey.log_post_created_at ? formatDate(journey.log_post_created_at) : '')
                              : isLastOfDuplicate && isFinished
                                ? formatDate(journey.finished_at)
                                : (journey.log_post_created_at ? formatDate(journey.log_post_created_at) : '')}
                        </span>
                      </div>
                    </div>

                    {journey.notes && (
                      <p className="font-serif italic text-sm text-[#5C613E]/90 mt-3 whitespace-pre-wrap">
                        &quot;{journey.notes}&quot;
                      </p>
                    )}

                    {pageSubtext && (
                      <p className="font-sans text-xs text-[#5C613E]/80 mt-3">
                        {pageSubtext}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="w-full p-6 border-2 border-dashed border-[#E5E0D8] rounded-md bg-white/50 text-sm font-sans text-[#5C613E]/70 flex flex-col items-center justify-center">
          <span className="text-2xl opacity-30 mb-2">⌛</span>
          <span>No reading history logged yet.</span>
        </div>
      )}

      {/* ADD RETROACTIVE JOURNEY FORM */}
      {isAdding ? (
        <div className="w-full p-6 border-2 border-[#E5E0D8] rounded-md bg-white shadow-sm flex flex-col gap-4 animate-in fade-in duration-200">
          <h4 className="font-sans text-xs font-bold uppercase tracking-widest text-[#424B2E]">
            Log a Past Reading Journey
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
                Started Date (Optional)
              </label>
              <input
                type="date"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                className="bg-[#FCF9F2] border border-[#E5E0D8] rounded px-3 py-1.5 font-sans text-xs text-[#2C302E] outline-none focus:border-[#424B2E]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
                Finished Date *
              </label>
              <input
                type="date"
                required
                value={finishedAt}
                onChange={(e) => setFinishedAt(e.target.value)}
                className="bg-[#FCF9F2] border border-[#E5E0D8] rounded px-3 py-1.5 font-sans text-xs text-[#2C302E] outline-none focus:border-[#424B2E]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-sans text-[10px] font-bold uppercase tracking-wider text-[#5C613E]">
              Raw Thoughts (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What lingers in your mind from this specific read-through?"
              className="bg-[#FCF9F2] border border-[#E5E0D8] rounded p-3 font-serif text-sm text-[#2C302E] placeholder:text-[#5C613E]/50 outline-none focus:border-[#424B2E] resize-y"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={resetForm}
              disabled={isSaving}
              className="text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveJourney}
              disabled={!finishedAt || isSaving}
              className="px-5 py-2 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#343b24] transition-colors shadow-sm"
            >
              {isSaving ? 'Saving...' : 'Save Journey'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="w-full min-h-12 p-3 border-2 border-dashed border-[#E5E0D8] hover:border-[#5C613E]/50 hover:bg-white/50 rounded-md text-sm font-serif italic text-[#5C613E]/70 flex items-center justify-center transition-colors cursor-pointer"
        >
          + Add a past journey
        </button>
      )}
    </div>
  )
};