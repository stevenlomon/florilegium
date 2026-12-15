// This remains the exact same state machine! 
// Now TypeScripted! And with more flexibility around the minutes set
// My original timer always reset to 45:00. Here we reset to the current session’s 
// intended length (passed from a hook).
export const SESSION_TIMER_STATES = {
  START: 'START',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  END: 'END',
} as const;

export type SessionTimerStatus =
  (typeof SESSION_TIMER_STATES)[keyof typeof SESSION_TIMER_STATES];

export const SESSION_TIMER_ACTIONS = {
  START_TIMER: 'START_TIMER',
  TICK: 'TICK',
  PAUSE_TIMER: 'PAUSE_TIMER',
  CONTINUE_TIMER: 'CONTINUE_TIMER',
  FINISH_TIMER: 'FINISH_TIMER',
  RESET_TIMER: 'RESET_TIMER',
} as const;

export type SessionTimerAction =
  | { type: typeof SESSION_TIMER_ACTIONS.START_TIMER; payload: number }
  | { type: typeof SESSION_TIMER_ACTIONS.TICK; payload: number }
  | { type: typeof SESSION_TIMER_ACTIONS.PAUSE_TIMER }
  | { type: typeof SESSION_TIMER_ACTIONS.CONTINUE_TIMER }
  | { type: typeof SESSION_TIMER_ACTIONS.FINISH_TIMER }
  | { type: typeof SESSION_TIMER_ACTIONS.RESET_TIMER; payload?: number };

export type SessionTimerState = {
  status: SessionTimerStatus;
  totalSeconds: number;
};

export function createSessionTimerState(totalSeconds: number): SessionTimerState {
  return {
    status: SESSION_TIMER_STATES.START,
    totalSeconds,
  };
}

export function sessionTimerReducer(
  state: SessionTimerState,
  action: SessionTimerAction
): SessionTimerState {
  switch (action.type) {
    case SESSION_TIMER_ACTIONS.START_TIMER:
      if (state.status === SESSION_TIMER_STATES.START) {
        return {
          ...state,
          status: SESSION_TIMER_STATES.RUNNING,
          totalSeconds: action.payload,
        };
      }
      return state;

    case SESSION_TIMER_ACTIONS.TICK:
      if (state.status === SESSION_TIMER_STATES.RUNNING) {
        return {
          ...state,
          totalSeconds: action.payload,
        };
      }
      return state;

    case SESSION_TIMER_ACTIONS.PAUSE_TIMER:
      if (state.status === SESSION_TIMER_STATES.RUNNING) {
        return {
          ...state,
          status: SESSION_TIMER_STATES.PAUSED,
        };
      }
      return state;

    case SESSION_TIMER_ACTIONS.CONTINUE_TIMER:
      if (state.status === SESSION_TIMER_STATES.PAUSED) {
        return {
          ...state,
          status: SESSION_TIMER_STATES.RUNNING,
        };
      }
      return state;

    case SESSION_TIMER_ACTIONS.FINISH_TIMER:
      if (state.status === SESSION_TIMER_STATES.RUNNING) {
        return {
          ...state,
          status: SESSION_TIMER_STATES.END,
          totalSeconds: 0,
        };
      }
      return state;

    case SESSION_TIMER_ACTIONS.RESET_TIMER:
      if (state.status !== SESSION_TIMER_STATES.START) {
        return createSessionTimerState(
          action.payload !== undefined ? action.payload : state.totalSeconds
        );
      }
      return state;

    default:
      return state;
  }
}
