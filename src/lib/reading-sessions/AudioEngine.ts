// All of this is also mostly unchanged! 
// The core sine @ 880 Hz, gain fade ~1s remains the same

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

// We're only adding improved and safer browser behavior with shared context
// The original spun up a new `AudioContext` for every single ding and never called `resume()`
// Using a new audio context inside playDing() at completion is not a click and may result in 
// silence some of the cases. Browsers are very strict when it comes to audio since it can be 
// intrusive
// Here we're making sure to: 
// * create one shared AudioContext lazily on first use (first unlock() / playDing()), then reuse it (not at page load)
// * call unlock() / resume() on Start (this is a click) so that the context is already "allowed"
// * on ding, re-use this context and resume() again before oscillating
let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null; // This type check guards against SSR!

  if (!sharedContext) {
    const Ctx =
      window.AudioContext || (window as WebkitWindow).webkitAudioContext;
    if (!Ctx) return null;
    sharedContext = new Ctx();
  }

  return sharedContext;
}

export const AudioEngine = {
  async unlock(): Promise<void> {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
  },

  playDing(): void {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;

    void audioCtx.resume().then(() => {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);

      gainNode.gain.setValueAtTime(0.6, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.001,
        audioCtx.currentTime + 1
      );

      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 1);
    });
  },
};
