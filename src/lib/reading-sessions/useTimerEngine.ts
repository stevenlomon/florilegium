// Same core heartbeat, now just working with a reading-session shaped API
// We re-use the same idea: endTimeRef + Date.now(), tick every 1s, pause/resume recalculates end, finish → clear + ding.
'use client';

import { useEffect, useReducer, useRef } from 'react';
import { AudioEngine } from './AudioEngine';
import { StorageManager } from './StorageManager';
import {
  SESSION_TIMER_ACTIONS,
  SESSION_TIMER_STATES,
  createSessionTimerState,
  sessionTimerReducer,
} from './timerReducer';

// This is a new function but the idea exists inline in the original as the initial state argument to useReducer:
// “if localStorage has a live session → start as PAUSED with those seconds; else → START with default.”
// The idea here is the same. Hydrate = "rebuild timer state from localStorage after a refresh so a mid-session reload
// doesn't lose the remaining seconds"
function readHydratedState(initialSeconds: number) {
  const savedSeconds = StorageManager.load(StorageManager.SECONDS_KEY);
  const isActive = StorageManager.load(StorageManager.ACTIVE_KEY);

  if (savedSeconds && isActive) {
    const parsed = parseInt(savedSeconds, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return {
        status: SESSION_TIMER_STATES.PAUSED,
        totalSeconds: parsed,
      };
    }
  }

  return createSessionTimerState(initialSeconds);
}

export function useTimerEngine(
  initialSeconds: number,
  options?: { onComplete?: () => void } // New optional callback that the modal will pass when the timer is created
) {
  // Original: both intention + seconds → PAUSED. Here: active flag + seconds.
  const [state, dispatch] = useReducer(
    sessionTimerReducer,
    initialSeconds,
    readHydratedState
  );

  const endTimeRef = useRef<number | null>(null);
  const initialSecondsRef = useRef(initialSeconds);

  // We keep the latest onComplete in a ref so the interval can call it when time hits zero
  const onCompleteRef = useRef(options?.onComplete);

  useEffect(() => {
    initialSecondsRef.current = initialSeconds;
  }, [initialSeconds]);

  useEffect(() => {
    onCompleteRef.current = options?.onComplete;
  }, [options?.onComplete]);

  useEffect(() => {
    if (state.status !== SESSION_TIMER_STATES.RUNNING) return;

    const interval = setInterval(() => {
      if (endTimeRef.current === null) return;

      const msRemaining = endTimeRef.current - Date.now();
      const newSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
      dispatch({ type: SESSION_TIMER_ACTIONS.TICK, payload: newSeconds });
      StorageManager.save(StorageManager.SECONDS_KEY, newSeconds);

      if (newSeconds <= 0) {
        dispatch({ type: SESSION_TIMER_ACTIONS.FINISH_TIMER });
        StorageManager.clearSession();
        AudioEngine.playDing();
        onCompleteRef.current?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [state.status]);

  const start = (seconds: number) => {
    endTimeRef.current = Date.now() + seconds * 1000;
    dispatch({ type: SESSION_TIMER_ACTIONS.START_TIMER, payload: seconds });
    StorageManager.save(StorageManager.SECONDS_KEY, seconds);
    StorageManager.save(StorageManager.ACTIVE_KEY, '1');
  };

  const pause = () => {
    dispatch({ type: SESSION_TIMER_ACTIONS.PAUSE_TIMER });
  };

  const resume = () => {
    endTimeRef.current = Date.now() + state.totalSeconds * 1000;
    dispatch({ type: SESSION_TIMER_ACTIONS.CONTINUE_TIMER });
  };

  const reset = () => {
    endTimeRef.current = null;
    dispatch({
      type: SESSION_TIMER_ACTIONS.RESET_TIMER,
      payload: initialSecondsRef.current,
    });
    StorageManager.clearSession();
  };

  return {
    status: state.status,
    totalSeconds: state.totalSeconds,
    start,
    pause,
    resume,
    reset,
  };
}
