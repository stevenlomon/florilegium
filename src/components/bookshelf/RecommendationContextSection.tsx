'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { type Recommendation } from '@/lib/types';

interface RecommendationContextSectionProps {
  bookshelfItemId: string;
  existingRecs?: Recommendation[];
  readOnly?: boolean;
}

export default function RecommendationContextSection({ bookshelfItemId, existingRecs = [], readOnly = false }: RecommendationContextSectionProps) {
  const [recs, setRecs] = useState<Recommendation[]>(existingRecs);

  // Form State for adding a new entry
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [recommendedBy, setRecommendedBy] = useState('');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');

  // State for editing an existing entry
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRecommendedBy, setEditRecommendedBy] = useState('');
  const [editLink, setEditLink] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // State for deleting an existing entry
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

  const resetForm = () => {
    setRecommendedBy('');
    setLink('');
    setNotes('');
    setIsAdding(false);
  };

  const handleSaveNew = async () => {
    if (recommendedBy.trim().length < 3) return;

    setIsSaving(true);

    try {
      const response = await fetch('/api/recs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookshelf_item_id: bookshelfItemId,
          recommended_by: recommendedBy,
          link: link.trim() || null,
          notes: notes.trim() || null,
        }),
      });

      if (!response.ok) throw new Error('Failed to save recommendation context');

      const { data } = await response.json();

      // Append the newly created row to our list!
      setRecs(prev => [...prev, data]);
      resetForm();

      // Tell Next.js to update the server payload in the background! I can't answer why this wasn't added here or in `handleUpdate` to being with
      router.refresh();

    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  // Issue #82 just needs two new handlers integrated. They prevent default behavior and call functions we've already created!
  const handleAddKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return; // Early return
    e.preventDefault();
    void handleSaveNew();
  };

  const startEditing = (rec: Recommendation) => {
    setIsAdding(false); // Close add form if it's open to prevent double-forms
    setEditingId(rec.id);
    setEditRecommendedBy(rec.recommended_by);
    setEditLink(rec.link || '');
    setEditNotes(rec.notes || '');
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const handleUpdate = async (id: string) => {
    if (editRecommendedBy.trim().length < 3) return;

    setIsUpdating(true);

    try {
      const response = await fetch('/api/recs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          recommended_by: editRecommendedBy,
          link: editLink.trim() || null,
          notes: editNotes.trim() || null,
        }),
      });

      if (!response.ok) throw new Error('Failed to update recommendation context');

      const { data } = await response.json();

      // Update the specific record in our list
      setRecs(prev => prev.map(r => r.id === id ? data : r));
      setEditingId(null);

      // Sync with the server
      router.refresh();

    } catch (error) {
      console.error(error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !editingId) return;
    e.preventDefault();
    void handleUpdate(editingId);
  };

  const handleDelete = async (id: string) => {
    // Tap 1: Ask for confirmation inline
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }

    // Tap 2: Execute!
    setIsDeleting(true);
    try {
      const response = await fetch('/api/recs', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      if (!response.ok) throw new Error('Failed to delete recommendation context');

      setRecs(prev => prev.filter(r => r.id !== id));
      setEditingId(null);
      setConfirmDeleteId(null);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert('Failed to delete recommendation. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E]">
        Recommendation Context
      </h3>

      {/* The Stack of Saved Recommendations */}
      {recs.map((rec) => (
        !readOnly && editingId === rec.id ? (
          // EDIT MODE FORM
          <div key={rec.id} className="w-full p-4 border-2 border-[#E5E0D8] rounded-md bg-white shadow-sm flex flex-col gap-4 animate-in fade-in duration-200">
            <input
              type="text"
              placeholder="Who recommended this book to you? (Min 3 chars) *"
              value={editRecommendedBy}
              onChange={(e) => setEditRecommendedBy(e.target.value)}
              onKeyDown={handleEditKeyDown}
              className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-sans text-sm text-[#424B2E] placeholder:text-[#5C613E]/50"
              autoFocus
            />
            <input
              type="url"
              placeholder="Link / URL (optional)"
              value={editLink}
              onChange={(e) => setEditLink(e.target.value)}
              onKeyDown={handleEditKeyDown}
              className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-sans text-sm text-[#424B2E] placeholder:text-[#5C613E]/50"
            />
            <textarea
              placeholder="Notes or further context? (optional)"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              rows={2}
              className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-serif italic text-sm text-[#424B2E] placeholder:text-[#5C613E]/50 resize-y"
            />

            {/* Unified Action Bar (Right-aligned) */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 mt-2 border-t border-[#E5E0D8]">
              {(() => {
                const hasData = editRecommendedBy.trim().length > 0 || editLink.trim().length > 0 || editNotes.trim().length > 0;

                return (
                  <div className="flex items-center mr-auto">
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      onMouseLeave={() => setConfirmDeleteId(null)}
                      onBlur={() => setConfirmDeleteId(null)}
                      disabled={isUpdating || isDeleting || hasData}
                      title={hasData ? "Clear all inputs before deleting" : undefined}
                      className={`px-3 py-2 text-xs font-sans uppercase tracking-widest rounded transition-all ${hasData
                          ? 'text-[#8C3A3A]/30 cursor-not-allowed'
                          : confirmDeleteId === rec.id
                            ? 'bg-[#8C3A3A] text-white font-semibold'
                            : 'text-[#8C3A3A]/70 hover:text-[#8C3A3A] hover:bg-[#8C3A3A]/10'
                        } disabled:opacity-50`}
                    >
                      {isDeleting
                        ? 'Deleting...'
                        : confirmDeleteId === rec.id
                          ? 'Confirm Delete?'
                          : 'Delete'}
                    </button>
                    {hasData && (
                      <span className="text-[10px] font-serif italic text-[#8C3A3A]/60 ml-1">
                        *Clear inputs to delete
                      </span>
                    )}
                  </div>
                );
              })()}

              <button
                onClick={cancelEditing}
                disabled={isUpdating || isDeleting}
                className="px-3 py-2 text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={() => handleUpdate(rec.id)}
                disabled={editRecommendedBy.trim().length < 3 || isUpdating || isDeleting}
                className="px-4 py-2 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#343b24] transition-colors shadow-sm"
              >
                {isUpdating ? 'Saving...' : 'Save Context'}
              </button>
            </div>
          </div>
        ) : (
          // DISPLAY MODE
          <div key={rec.id} className="w-full p-4 border-2 border-dashed border-[#E5E0D8] rounded-md bg-white/50 group relative">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="font-sans text-sm font-semibold text-[#424B2E]">
                  {rec.recommended_by}
                </span>
                {rec.link && (
                  <a
                    href={rec.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#5C613E]/70 hover:text-[#424B2E] transition-colors"
                  >
                    (Source Link)
                  </a>
                )}
              </div>
              {rec.notes && (
                <p className="text-sm font-serif italic text-[#5C613E]/90">
                  {rec.notes}
                </p>
              )}
            </div>

            {/* Hover Edit button which I LOVE! */}
            {!readOnly && (
              <button
                onClick={() => startEditing(rec)}
                className="absolute top-4 right-4 text-xs font-sans text-[#5C613E]/50 hover:text-[#424B2E] md:opacity-0 md:group-hover:opacity-100 transition-opacity"
              >
                Edit
              </button>
            )}
          </div>
        )
      ))}

      {/* The Form / Add Button */}
      {readOnly ? (
        recs.length === 0 ? (
          <p className="font-serif italic text-sm text-[#5C613E]/70">No recommendation context yet.</p>
        ) : null
      ) : isAdding ? (
        <div className="w-full p-4 border-2 border-[#E5E0D8] rounded-md bg-white shadow-sm flex flex-col gap-4 animate-in fade-in duration-200">
          <input
            type="text"
            placeholder="Who recommended this book to you? (Min 3 chars) *"
            value={recommendedBy}
            onChange={(e) => setRecommendedBy(e.target.value)}
            onKeyDown={handleAddKeyDown}
            className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-sans text-sm text-[#424B2E] placeholder:text-[#5C613E]/50"
            autoFocus
          />
          <input
            type="url"
            placeholder="Link / URL (optional)"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={handleAddKeyDown}
            className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-sans text-sm text-[#424B2E] placeholder:text-[#5C613E]/50"
          />
          <textarea
            placeholder="Notes or further context? (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full bg-transparent border-b border-[#E5E0D8] focus:border-[#424B2E] outline-none py-1 font-serif italic text-sm text-[#424B2E] placeholder:text-[#5C613E]/50 resize-y"
          />

          <div className="flex justify-end gap-3 mt-2">
            <button
              onClick={resetForm}
              className="text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E]"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveNew}
              disabled={recommendedBy.trim().length < 3 || isSaving}
              className="px-4 py-2 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#5C613E] transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save Context'}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setEditingId(null); setIsAdding(true); }}
          className="w-full min-h-16 p-4 border-2 border-dashed border-[#E5E0D8] hover:border-[#5C613E]/50 hover:bg-white/50 rounded-md text-sm font-serif italic text-[#5C613E]/70 flex items-center justify-center transition-colors cursor-pointer"
        >
          + Add {recs.length > 0 ? 'another recommendation context' : 'recommendation context'}
        </button>
      )}
    </section>
  )
};