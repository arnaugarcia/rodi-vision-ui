import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  initialDanosRecordingState,
  isDanosBusy,
  reduceDanosRecording,
  type DanosRecordingEvent,
  type DanosRecordingState,
} from '@/capture/application/danosRecordingMachine';
import { type CapturePort } from '@/capture/domain/CapturePort';
import { CaptureError } from '@/capture/domain/types';

const GESTURE_DEBOUNCE_MS = 700;

type Options = {
  maxDurationSec: number;
  /** Gate extra (cámara lista, sin permisos, etc.). */
  canStart?: () => boolean;
};

/**
 * Moderador serial + FSM del vídeo 360.
 * Los gestos se encolan; solo una transición async a la vez.
 */
export function useDanosRecording(capturePort: CapturePort, options: Options) {
  const [state, setState] = useState<DanosRecordingState>(initialDanosRecordingState);
  const stateRef = useRef<DanosRecordingState>(initialDanosRecordingState);
  const chainRef = useRef(Promise.resolve());
  const lastGestureAtRef = useRef(0);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canStartRef = useRef(options.canStart);
  const maxDurationSecRef = useRef(options.maxDurationSec);
  const capturePortRef = useRef(capturePort);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    canStartRef.current = options.canStart;
    maxDurationSecRef.current = options.maxDurationSec;
    capturePortRef.current = capturePort;
  }, [options.canStart, options.maxDurationSec, capturePort]);

  const dispatch = useCallback((event: DanosRecordingEvent): DanosRecordingState => {
    // Reducir sobre el ref ya: setState es async y no sirve para encadenar efectos.
    const next = reduceDanosRecording(stateRef.current, event);
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const clearTimers = useCallback(() => {
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const enqueue = useCallback((task: () => Promise<void>) => {
    chainRef.current = chainRef.current
      .then(task)
      .catch(() => {
        // Errores ya despachados a la FSM.
      });
  }, []);

  const runStop = useCallback(async () => {
    if (stateRef.current.phase !== 'stopping') {
      return;
    }
    clearTimers();
    try {
      const media = await capturePortRef.current.stopVideo();
      dispatch({ type: 'STOP_SUCCEEDED', uri: media.uri });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (cause) {
      const message =
        cause instanceof CaptureError
          ? cause.message
          : 'No se ha podido grabar el vídeo. Inténtalo de nuevo.';
      dispatch({ type: 'STOP_FAILED', message });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [clearTimers, dispatch]);

  const armTimers = useCallback(() => {
    clearTimers();
    const startedAt = Date.now();
    elapsedTimerRef.current = setInterval(() => {
      dispatch({ type: 'TICK', elapsedSec: Math.floor((Date.now() - startedAt) / 1000) });
    }, 250);
    maxTimerRef.current = setTimeout(() => {
      enqueue(async () => {
        if (stateRef.current.phase !== 'recording') {
          return;
        }
        dispatch({ type: 'FORCE_STOP' });
        await runStop();
      });
    }, maxDurationSecRef.current * 1000);
  }, [clearTimers, dispatch, enqueue, runStop]);

  const runStart = useCallback(async () => {
    if (stateRef.current.phase !== 'idle' || stateRef.current.pendingUri) {
      return;
    }
    if (canStartRef.current && !canStartRef.current()) {
      return;
    }

    const afterPress = dispatch({ type: 'PRESS' });
    if (afterPress.phase !== 'starting') {
      return;
    }

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await capturePortRef.current.startVideo({
        maxDurationSec: maxDurationSecRef.current,
      });
      const afterStart = dispatch({ type: 'START_SUCCEEDED' });

      if (afterStart.phase === 'stopping') {
        await runStop();
        return;
      }
      if (afterStart.phase === 'recording') {
        armTimers();
      }
    } catch (cause) {
      clearTimers();
      const message =
        cause instanceof CaptureError
          ? cause.message
          : 'No se ha podido iniciar el vídeo. Inténtalo de nuevo.';
      dispatch({ type: 'START_FAILED', message });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [armTimers, clearTimers, dispatch, runStop]);

  const requestStop = useCallback(() => {
    enqueue(async () => {
      const phase = stateRef.current.phase;
      if (phase === 'starting') {
        dispatch({ type: 'FORCE_STOP' });
        return;
      }
      if (phase === 'recording') {
        dispatch({ type: 'FORCE_STOP' });
        await runStop();
      }
    });
  }, [dispatch, enqueue, runStop]);

  const toggle = useCallback(() => {
    const now = Date.now();
    if (now - lastGestureAtRef.current < GESTURE_DEBOUNCE_MS) {
      return;
    }
    lastGestureAtRef.current = now;

    enqueue(async () => {
      const phase = stateRef.current.phase;
      if (phase === 'idle') {
        await runStart();
        return;
      }
      if (phase === 'starting') {
        dispatch({ type: 'PRESS' });
        return;
      }
      if (phase === 'recording') {
        dispatch({ type: 'PRESS' });
        await runStop();
      }
    });
  }, [dispatch, enqueue, runStart, runStop]);

  const discardReview = useCallback(() => {
    enqueue(async () => {
      if (stateRef.current.phase !== 'review') {
        return;
      }
      clearTimers();
      dispatch({ type: 'DISCARD' });
    });
  }, [clearTimers, dispatch, enqueue]);

  const clearError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, [dispatch]);

  const setElapsedFromCamera = useCallback(
    (elapsedSec: number) => {
      const phase = stateRef.current.phase;
      if (phase === 'recording' || phase === 'stopping') {
        dispatch({ type: 'TICK', elapsedSec });
      }
    },
    [dispatch],
  );

  const phase = state.phase;
  const busy = isDanosBusy(phase);

  return {
    phase,
    busy,
    starting: phase === 'starting',
    recording: phase === 'recording' || phase === 'stopping',
    stopping: phase === 'stopping',
    pendingUri: state.pendingUri,
    error: state.error,
    elapsedSec: state.elapsedSec,
    toggle,
    requestStop,
    discardReview,
    clearError,
    setElapsedFromCamera,
  };
}
