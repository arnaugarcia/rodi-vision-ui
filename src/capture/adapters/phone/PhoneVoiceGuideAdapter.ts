import { type VoiceGuidePort } from '@/capture/domain/VoiceGuidePort';

type SpeechModule = typeof import('expo-speech');

function loadSpeech(): SpeechModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech') as SpeechModule;
  } catch {
    return null;
  }
}

/**
 * TTS del iPhone (expo-speech / AVSpeechSynthesizer).
 * Con las gafas emparejadas, iOS suele sacar el audio por A2DP a los altavoces.
 * Si el nativo no está enlazado, no-op (no tumba la captura).
 */
export class PhoneVoiceGuideAdapter implements VoiceGuidePort {
  async speak(text: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    const Speech = loadSpeech();
    if (!Speech) {
      return;
    }
    try {
      await Speech.stop();
      await new Promise<void>((resolve) => {
        Speech.speak(trimmed, {
          language: 'es-ES',
          rate: 0.92,
          pitch: 1,
          volume: 1,
          useApplicationAudioSession: true,
          onDone: () => resolve(),
          onStopped: () => resolve(),
          onError: () => resolve(),
        });
      });
    } catch {
      // ignore
    }
  }

  async stop() {
    const Speech = loadSpeech();
    if (!Speech) {
      return;
    }
    try {
      await Speech.stop();
    } catch {
      // ignore
    }
  }
}
