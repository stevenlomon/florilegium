// 98% untouched! The core logic remains the same
export const TimeFormatter = {
  formatTime(seconds: number): string { // The only addition. The clamp is the real runtime guard, this is mostly just documentation for the compiler
    const safeSeconds = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safeSeconds / 60);
    const s = safeSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },
};
