import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useCapture } from '@/capture/composition/CaptureProvider';
import { type CaptureGesture } from '@/capture/domain/CaptureGesture';

type StepCaptureOptions = {
  stepId: string;
  /** Si false, no arma Inputs (p. ej. aún no hay flanco seleccionado). */
  enabled?: boolean;
  onShortPress?: () => void | Promise<void>;
  onHold?: () => void | Promise<void>;
  onDoublePress?: () => void | Promise<void>;
};

/**
 * Registra el paso enfocado para que el botón de captura de las Ray-Ban
 * dispare la acción correspondiente (foto / start vídeo / stop vídeo).
 */
export function useStepCapture({
  stepId,
  enabled = true,
  onShortPress,
  onHold,
  onDoublePress,
}: StepCaptureOptions) {
  const focused = useIsFocused();
  const { stepCapture } = useCapture();
  const handlersRef = useRef({ onShortPress, onHold, onDoublePress });
  const registrationRef = useRef<symbol | null>(null);

  useEffect(() => {
    handlersRef.current = { onShortPress, onHold, onDoublePress };
  }, [onShortPress, onHold, onDoublePress]);

  useEffect(() => {
    // No gating por `connected`: un parpadeo del SDK desarmaba la sesión
    // y dejaba el botón físico sin handler. El actor aguanta sin device.
    if (!focused || !enabled) {
      return;
    }

    const registrationId = Symbol(stepId);
    registrationRef.current = registrationId;

    stepCapture.setActive({
      stepId,
      onGesture: async (gesture: CaptureGesture) => {
        const handlers = handlersRef.current;
        if (gesture === 'shortPress') {
          await handlers.onShortPress?.();
          return;
        }
        if (gesture === 'hold') {
          await handlers.onHold?.();
          return;
        }
        await handlers.onDoublePress?.();
      },
    });

    return () => {
      // Invalidar clear diferido si este mismo paso se vuelve a registrar
      // en el mismo tick (re-run del effect). Si no, el microtask mataba
      // el handler nuevo → wantActive=false → disarm → botón muerto.
      queueMicrotask(() => {
        if (registrationRef.current !== registrationId) {
          return;
        }
        if (stepCapture.active?.stepId === stepId) {
          stepCapture.setActive(null);
        }
      });
    };
  }, [focused, enabled, stepId, stepCapture]);
}
