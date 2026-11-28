import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useCapture } from '@/capture/composition/CaptureProvider';

type Options = {
  /** Clave estable; al cambiar se vuelve a hablar. */
  promptKey: string;
  text: string;
  enabled?: boolean;
};

/**
 * Anuncia el paso por voz cuando las gafas están conectadas y la pantalla enfocada.
 * El audio sale por la ruta Bluetooth (altavoces de las Ray-Ban si están emparejadas).
 */
export function useStepVoiceGuide({ promptKey, text, enabled = true }: Options) {
  const focused = useIsFocused();
  const { connected, voiceGuide } = useCapture();
  const lastKeyRef = useRef<string | null>(null);
  const textRef = useRef(text);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    if (!focused) {
      lastKeyRef.current = null;
      return;
    }
    if (!enabled || !connected) {
      return;
    }
    if (lastKeyRef.current === promptKey) {
      return;
    }
    lastKeyRef.current = promptKey;
    const toSpeak = textRef.current;

    void voiceGuide.speak(toSpeak).catch(() => {
      // Silencioso: la UI sigue usable sin audio.
    });

    return () => {
      void voiceGuide.stop();
    };
  }, [focused, enabled, connected, promptKey, voiceGuide]);
}
