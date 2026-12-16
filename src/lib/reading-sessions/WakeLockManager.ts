// Best-effort Screen Wake Lock for Reading Sessions (#337).
// Keeps the display from auto-dimming while a session countdown is RUNNING.
// Does nothing when unsupported, denied, or the document is hidden. Timer and audio remain
// completely untouched
// What we're implementing now will not make the ding audible if the user has pressed the power 
// button on the side of their phone. (This requires native notifications.) Only if they have left 
// the screen on and it "falls asleep". Which definitely is good enough for now!

// That's the *what*. As for the *how*, i.e. all the code underneath and in the useScreenWakeLock
// hook, I'm allowing myself the luxury of "I don't know how, but it works". For now.
// I'll most likely dive into all the code when I'm in "mobile mode" and working on getting it to
// app stores!

let sentinel: WakeLockSentinel | null = null;
let onReleased: (() => void) | null = null;

function isSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

function clearSentinel() {
  if (sentinel && onReleased) {
    sentinel.removeEventListener('release', onReleased);
  }
  sentinel = null;
  onReleased = null;
}

export const WakeLockManager = {
  isHeld(): boolean {
    return sentinel !== null && !sentinel.released;
  },

  async request(): Promise<boolean> {
    if (!isSupported()) return false;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return false;
    }

    // Already holding a live lock
    if (sentinel && !sentinel.released) return true;

    try {
      const next = await navigator.wakeLock.request('screen');
      clearSentinel();
      sentinel = next;
      onReleased = () => {
        // Platform dropped it (tab hidden, power-saver, etc.)
        if (sentinel === next) {
          clearSentinel();
        }
      };
      next.addEventListener('release', onReleased);
      return true;
    } catch {
      // NotAllowedError, security errors, low battery — fail soft
      clearSentinel();
      return false;
    }
  },

  async release(): Promise<void> {
    const current = sentinel;
    clearSentinel();
    if (!current || current.released) return;
    try {
      await current.release();
    } catch {
      // Already gone — ignore
    }
  },
};
