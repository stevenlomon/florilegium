// Remains mostly the same! The core save/load/clear pattern is the same minus the written intention
export const StorageManager = {
  // New keys for Florilegium context
  SECONDS_KEY: 'florilegium_reading_session_seconds',
  ACTIVE_KEY: 'florilegium_reading_session_active',
  LAST_PRESET_KEY: 'florilegium_reading_session_last_preset',

  save(key: string, value: string | number): void {
    if (typeof window === 'undefined') return; // Protection agains SSR
    localStorage.setItem(key, String(value));
  },

  load(key: string): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(key);
  },

  clear(key: string): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(key);
  },

  // Perhaps the most important difference is the clearSession does *not* wipe last-preset!
  clearSession(): void {
    this.clear(this.SECONDS_KEY);
    this.clear(this.ACTIVE_KEY);
  },

  // Two new helpers for the last preset chip!
  saveLastPreset(minutes: number): void {
    this.save(this.LAST_PRESET_KEY, minutes);
  },

  loadLastPreset(): number | null {
    const raw = this.load(this.LAST_PRESET_KEY);
    if (raw === null) return null;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  },
};
