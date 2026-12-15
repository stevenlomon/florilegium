'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  READING_SESSION_DEFAULT_MINUTES,
  READING_SESSION_PRESETS_MINUTES,
} from '@/lib/constants';

type SessionPreset = (typeof READING_SESSION_PRESETS_MINUTES)[number];

interface DefaultSessionMinutesSectionProps {
  initialMinutes: number;
}

export default function DefaultSessionMinutesSection({
  initialMinutes,
}: DefaultSessionMinutesSectionProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<SessionPreset>(
    (READING_SESSION_PRESETS_MINUTES as readonly number[]).includes(initialMinutes)
      ? (initialMinutes as SessionPreset)
      : READING_SESSION_DEFAULT_MINUTES
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSelect = async (minutes: SessionPreset) => {
    if (minutes === selected || isSaving) return;

    const previous = selected;
    setSelected(minutes);
    setError('');
    setIsSaving(true);

    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ default_session_minutes: minutes }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSelected(previous);
        setError(data.error || 'Failed to update default session minutes.');
        return;
      }

      router.refresh();
    } catch (err) {
      console.error(err);
      setSelected(previous);
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#E5E0D8]">
      <div className="max-w-md">
        <p className="font-sans text-sm font-semibold text-[#2C302E]">
          Default Reading Session Minutes
        </p>
        <p className="font-serif text-sm text-[#5C613E] italic mt-1 leading-relaxed">
          Which duration the Reading Session timer opens on.
        </p>
        {error && (
          <p className="font-serif text-sm text-[#8C3A3A] italic mt-2">{error}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 shrink-0">
        {READING_SESSION_PRESETS_MINUTES.map((minutes) => {
          const isActive = selected === minutes;
          return (
            <button
              key={minutes}
              type="button"
              disabled={isSaving}
              onClick={() => handleSelect(minutes)}
              className={`min-w-12 px-3 py-2 rounded-md border font-sans text-xs font-semibold tracking-wide transition-colors disabled:opacity-60 ${
                isActive
                  ? 'bg-[#424B2E] border-[#424B2E] text-[#FCF9F2]'
                  : 'bg-[#FCF9F2] border-[#E5E0D8] text-[#5C613E] hover:border-[#5C613E] hover:text-[#2C302E]'
              }`}
            >
              {minutes}
            </button>
          );
        })}
      </div>
    </div>
  );
}
