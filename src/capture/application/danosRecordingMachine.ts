/**
 * Máquina de estados del vídeo 360 (daños).
 * Un solo `phase` sustituye starting/recording/stopping/stopAfterStart.
 *
 * idle → starting → recording → stopping → review
 *              ↘──────────────↗     ↘ idle (error)
 */

export type DanosRecordingPhase =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'stopping'
  | 'review';

export type DanosRecordingState = {
  phase: DanosRecordingPhase;
  /** STOP llegó mientras aún arrancaba el stream. */
  pendingStop: boolean;
  pendingUri: string | null;
  error: string | null;
  elapsedSec: number;
};

export type DanosRecordingEvent =
  | { type: 'PRESS' }
  | { type: 'FORCE_STOP' }
  | { type: 'START_SUCCEEDED' }
  | { type: 'START_FAILED'; message: string }
  | { type: 'STOP_SUCCEEDED'; uri: string }
  | { type: 'STOP_FAILED'; message: string }
  | { type: 'TICK'; elapsedSec: number }
  | { type: 'DISCARD' }
  | { type: 'CLEAR_ERROR' };

export const initialDanosRecordingState: DanosRecordingState = {
  phase: 'idle',
  pendingStop: false,
  pendingUri: null,
  error: null,
  elapsedSec: 0,
};

export function reduceDanosRecording(
  state: DanosRecordingState,
  event: DanosRecordingEvent,
): DanosRecordingState {
  switch (event.type) {
    case 'PRESS': {
      if (state.phase === 'idle' && !state.pendingUri) {
        return {
          ...state,
          phase: 'starting',
          pendingStop: false,
          error: null,
          elapsedSec: 0,
        };
      }
      if (state.phase === 'starting') {
        return { ...state, pendingStop: true };
      }
      if (state.phase === 'recording') {
        return { ...state, phase: 'stopping', pendingStop: false };
      }
      return state;
    }
    case 'FORCE_STOP': {
      if (state.phase === 'starting') {
        return { ...state, pendingStop: true };
      }
      if (state.phase === 'recording') {
        return { ...state, phase: 'stopping', pendingStop: false };
      }
      return state;
    }
    case 'START_SUCCEEDED': {
      if (state.phase !== 'starting') {
        return state;
      }
      if (state.pendingStop) {
        return { ...state, phase: 'stopping', pendingStop: false };
      }
      return { ...state, phase: 'recording', pendingStop: false };
    }
    case 'START_FAILED': {
      if (state.phase !== 'starting') {
        return state;
      }
      return {
        ...state,
        phase: 'idle',
        pendingStop: false,
        error: event.message,
      };
    }
    case 'STOP_SUCCEEDED': {
      if (state.phase !== 'stopping') {
        return state;
      }
      return {
        ...state,
        phase: 'review',
        pendingUri: event.uri,
        pendingStop: false,
        error: null,
      };
    }
    case 'STOP_FAILED': {
      if (state.phase !== 'stopping') {
        return state;
      }
      return {
        ...state,
        phase: 'idle',
        pendingUri: null,
        pendingStop: false,
        error: event.message,
      };
    }
    case 'TICK': {
      if (state.phase !== 'recording' && state.phase !== 'stopping') {
        return state;
      }
      return { ...state, elapsedSec: event.elapsedSec };
    }
    case 'DISCARD': {
      if (state.phase !== 'review') {
        return state;
      }
      return { ...initialDanosRecordingState };
    }
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    default:
      return state;
  }
}

export function isDanosBusy(phase: DanosRecordingPhase) {
  return phase === 'starting' || phase === 'recording' || phase === 'stopping';
}
