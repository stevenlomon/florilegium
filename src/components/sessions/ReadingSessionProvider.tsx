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

export function ReadingSessionProvider({seed, children}: { seed: ReadingSessionSeed | null, children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  const value: ReadingSessionContextValue = {
    isOpen,
    openSession: () => {
      StorageManager.clearSession();
      setIsOpen(true);
    },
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
    throw new Error('useReadingSession must be used within ReadingSessionProvider');
  }
  return context;
}
