'use client';

import { useEffect, useState } from 'react';

type ArchiveLeafLoaderVariant = 'search' | 'book';

// Dynamic loading copy!
const STATUS_STAGES: Record<ArchiveLeafLoaderVariant, { at: number; text: string }[]> = {
  search: [
    { at: 0, text: 'Consulting the archives…' },
    { at: 6, text: 'Matching editions in the archives…' },
    { at: 18, text: 'Still searching the archives—hang tight.' },
  ],
  book: [
    { at: 0, text: 'Retrieving from the archives…' },
    { at: 6, text: 'Gathering this work from the archives…' },
    { at: 18, text: 'Still retrieving from the archives—hang tight.' },
  ],
};

function statusForElapsed(variant: ArchiveLeafLoaderVariant, elapsedSeconds: number) {
  const stages = STATUS_STAGES[variant];
  return [...stages].reverse().find((stage) => elapsedSeconds >= stage.at)?.text ?? stages[0].text;
}

// SVG is "CSS magic" haha. We as humans are not supposed to be able to read or understand this in my opinion
function TwinBreathingLeaves() {
  return (
    <svg
      viewBox="0 0 64 48"
      className="h-[45px] w-[68px]"
      aria-hidden="true"
    >
      <path
        d="M32 45.5 C31.4 43.2 31.6 41.4 32 39.5"
        fill="none"
        stroke="#5C613E"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      <g className="folio-leaf">
        <path
          d="M32 40.5 C27.8 37.2 16.8 33.6 12.2 24.8 C8.4 17.4 12.6 9.2 20.4 8.6 C26.6 8.1 31.2 18.4 32 40.5 Z"
          fill="#5C613E"
        />
        <path
          d="M30.8 38.4 C26.6 31.2 20.4 22.6 17.2 13.8"
          fill="none"
          stroke="#F7F1E4"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>

      <g className="folio-leaf folio-leaf-right">
        <path
          d="M32 40.5 C36.2 37.2 47.2 33.6 51.8 24.8 C55.6 17.4 51.4 9.2 43.6 8.6 C37.4 8.1 32.8 18.4 32 40.5 Z"
          fill="#7A845F"
        />
        <path
          d="M33.2 38.4 C37.4 31.2 43.6 22.6 46.8 13.8"
          fill="none"
          stroke="#F7F1E4"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>
    </svg>
  );
}

export default function ArchiveLeafLoader({ variant = 'search' }: { variant?: ArchiveLeafLoaderVariant }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // The clock behind the dynamic changing loading copy. The leaves animate with CSS on their own
  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
      <TwinBreathingLeaves />
      <p
        className="mt-8 max-w-md font-serif text-lg italic leading-relaxed text-[#5C613E]"
        aria-live="polite"
      >
        {statusForElapsed(variant, elapsedSeconds)}
      </p>
    </div>
  );
}
