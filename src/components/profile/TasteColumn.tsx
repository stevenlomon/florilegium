'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { type ProfileFavorite, type ProfileFavoriteCategory } from '@/lib/types';
import { PROFILE_FAVORITE_SUBTITLE_MAX } from '@/lib/constants';

interface TasteColumnProps {
  category: ProfileFavoriteCategory;
  title: string;
  emptyLabel: string;
  labelPlaceholder: string;
  subtitlePlaceholder: string;
  initialItems: ProfileFavorite[];
  readOnly?: boolean;
}

interface Row {
  label: string;
  subtitle: string;
}

const MAX_ITEMS = 4;

export default function TasteColumn({
  category,
  title,
  emptyLabel,
  labelPlaceholder,
  subtitlePlaceholder,
  initialItems,
  readOnly = false,
}: TasteColumnProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [rows, setRows] = useState<Row[]>(() =>
    initialItems.map((it) => ({ label: it.label, subtitle: it.subtitle || '' }))
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const startEditing = () => {
    setRows(initialItems.map((it) => ({ label: it.label, subtitle: it.subtitle || '' })));
    setError(null);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setError(null);
    setIsEditing(false);
  };

  const updateRow = (index: number, field: keyof Row, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    setRows((prev) => (prev.length < MAX_ITEMS ? [...prev, { label: '', subtitle: '' }] : prev));
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);

    try {
      const items = rows
        .filter((row) => row.label.trim())
        .map((row) => ({ label: row.label.trim(), subtitle: row.subtitle.trim() || null }));

      const res = await fetch('/api/profile/favorites', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, items }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Save failed");
      }

      setIsEditing(false);
      router.refresh();
    } catch (err) {
      console.error("Favorites save error:", err);
      setError(err instanceof Error ? err.message : "Save failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-2 mb-4">
        <h3 className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[#5C613E] leading-relaxed">
          {title}
        </h3>
        {!readOnly && !isEditing && (
          <button
            onClick={startEditing}
            className="shrink-0 font-sans text-[10px] uppercase tracking-widest text-[#5C613E]/60 hover:text-[#424B2E] transition-colors"
          >
            Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <div key={index} className="border-l-2 border-[#E5E0D8] pl-3 flex flex-col gap-1.5">
              <div className="flex gap-2 items-center">
                <input
                  value={row.label}
                  onChange={(e) => updateRow(index, 'label', e.target.value)}
                  placeholder={labelPlaceholder}
                  className="flex-1 min-w-0 px-2 py-1.5 border border-[#E5E0D8] rounded bg-white font-serif text-sm text-[#2C302E] outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E]"
                />
                <button
                  onClick={() => removeRow(index)}
                  aria-label="Remove"
                  className="shrink-0 text-lg leading-none px-1 text-[#5C613E]/50 hover:text-[#8C3A3A] transition-colors"
                >
                  &times;
                </button>
              </div>
              <input
                value={row.subtitle}
                onChange={(e) => updateRow(index, 'subtitle', e.target.value)}
                placeholder={subtitlePlaceholder}
                maxLength={PROFILE_FAVORITE_SUBTITLE_MAX}
                className="px-2 py-1.5 border border-[#E5E0D8] rounded bg-white font-serif text-xs text-[#5C613E] outline-none focus:border-[#424B2E] focus:ring-1 focus:ring-[#424B2E]"
              />
              {row.subtitle.length > 0 && (
                <span
                  className={`self-end font-sans text-[10px] tabular-nums ${row.subtitle.length >= PROFILE_FAVORITE_SUBTITLE_MAX ? 'text-[#8C3A3A]' : 'text-[#5C613E]/50'}`}
                >
                  {row.subtitle.length}/{PROFILE_FAVORITE_SUBTITLE_MAX}
                </span>
              )}
            </div>
          ))}

          {rows.length < MAX_ITEMS && (
            <button
              onClick={addRow}
              className="self-start font-sans text-[10px] uppercase tracking-widest text-[#5C613E]/70 hover:text-[#424B2E] border border-dashed border-[#E5E0D8] hover:border-[#5C613E]/50 rounded px-3 py-1.5 transition-colors"
            >
              + Add
            </button>
          )}

          {error && <p className="font-sans text-xs text-[#8C3A3A]">{error}</p>}

          <div className="flex justify-end gap-3 mt-1">
            <button
              onClick={handleCancel}
              className="text-xs font-sans uppercase tracking-widest text-[#5C613E]/70 hover:text-[#5C613E] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-1.5 bg-[#424B2E] text-[#FCF9F2] text-xs font-sans uppercase tracking-widest rounded disabled:opacity-50 hover:bg-[#343b24] transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      ) : initialItems.length === 0 ? (
        <p className="font-serif italic text-[#5C613E]/60 text-sm">{emptyLabel}</p>
      ) : (
        <ul className="space-y-3">
          {initialItems.map((item) => (
            <li key={item.id} className="border-l-2 border-[#E5E0D8] pl-3">
              <p className="font-heading text-lg text-[#2C302E] leading-tight">{item.label}</p>
              {item.subtitle && (
                <p className="font-serif text-sm text-[#5C613E]/80 mt-0.5">{item.subtitle}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
