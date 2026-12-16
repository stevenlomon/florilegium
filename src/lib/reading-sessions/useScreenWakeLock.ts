// See comment in WakeLockManager.ts
'use client';

import { useEffect, useState } from 'react';
import { WakeLockManager } from './WakeLockManager';

export function useScreenWakeLock(active: boolean): { isHeld: boolean } {
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const syncHeld = () => {
      if (!cancelled) setIsHeld(WakeLockManager.isHeld());
    };

    const acquire = async () => {
      const held = await WakeLockManager.request();
      if (!cancelled) setIsHeld(held);
    };

    if (!active) {
      void WakeLockManager.release().then(syncHeld);
      return () => {
        cancelled = true;
      };
    }

    void acquire();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      } else {
        // Browser releases for us; refresh UI state
        syncHeld();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      void WakeLockManager.release().then(() => {
        // Only clear UI if this effect instance is still the latest cleanup path
      });
      setIsHeld(false);
    };
  }, [active]);

  return { isHeld };
}
