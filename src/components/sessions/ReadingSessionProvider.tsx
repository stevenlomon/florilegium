// I've used useContext implemented Providers before this but this is the first one in Florilegium!
// We want the modal to be globally accessible!
'use client';

import { createContext, useContext, useState } from 'react';
import type { ReadingSessionSeed } from '@/lib/db/reading-sessions';
import { StorageManager } from '@/lib/reading-sessions';
import ReadingSessionModal from './ReadingSessionModal';

type ReadingSessionContextValue = {
  isOpen: boolean;
  openSession: () => void;
  closeSession: () => void;
  seed: ReadingSessionSeed | null;
};

const ReadingSessionContext = createContext<ReadingSessionContextValue | null>(null);

export function ReadingSessionProvider({seed: layoutSeed, children}: {seed: ReadingSessionSeed | null, children: React.ReactNode}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isOpening, setIsOpening] = useState(false);

  // The layoutSeed prop is the initial mount value but we don't trust it. 
  // Every `openSession` re-fetches from the new cookie-scoped route and `setSeed`s the result 
  // before opening.
  // The `key` in layout.tsx + this fetch lets us have two guards agains the bug
  const [seed, setSeed] = useState<ReadingSessionSeed | null>(layoutSeed);

  const openSession = () => {
    if (isOpening) return;
    StorageManager.clearSession();
    setIsOpening(true);

    void (async () => {
      try {
        const res = await fetch('/api/reading-sessions/seed');
        if (res.ok) {
          setSeed((await res.json()) as ReadingSessionSeed);
        } else {
          // Do not open on another account's stale layout seed
          setSeed(null);
        }
      } catch (err) {
        console.error('Failed to refresh reading session seed:', err);
        setSeed(null);
      } finally {
        setIsOpen(true);
        setIsOpening(false);
      }
    })();
  };

  const value: ReadingSessionContextValue = {
    isOpen,
    openSession,
    closeSession: () => setIsOpen(false),
    seed,
  };

  return (
    <ReadingSessionContext.Provider value={value}>
      {children}
      {isOpen && (
        <ReadingSessionModal
          seed={seed}
          onClose={() => setIsOpen(false)}
        />
      )}
    </ReadingSessionContext.Provider>
  );
}

export function useReadingSession() {
  const context = useContext(ReadingSessionContext);
  if (!context) {
    throw new Error('useReadingSession must be used within a ReadingSessionProvider');
  }
  return context;
}
