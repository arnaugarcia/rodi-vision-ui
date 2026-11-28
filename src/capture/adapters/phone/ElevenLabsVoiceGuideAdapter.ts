import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

import { PhoneVoiceGuideAdapter } from '@/capture/adapters/phone/PhoneVoiceGuideAdapter';
import { type VoiceGuidePort } from '@/capture/domain/VoiceGuidePort';

/** Alma — soothing & warm (Spanish/narrative). */
export const ELEVENLABS_ALMA_VOICE_ID = '8gK5gnQBZnJWm1ta8R8X';

const TTS_URL = (voiceId: string) =>
  `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`;

function apiKey() {
  return process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY?.trim() ?? '';
}

function voiceId() {
  return process.env.EXPO_PUBLIC_ELEVENLABS_VOICE_ID?.trim() || ELEVENLABS_ALMA_VOICE_ID;
}

function cacheKey(text: string, id: string) {
  // Nombre estable y corto para no re-sintetizar los prompts del informe.
  let hash = 0;
  const seed = `${id}|${text}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return `alma_${(hash >>> 0).toString(16)}.mp3`;
}

/**
 * TTS ElevenLabs (voz Alma) → reproducción local.
 * Con Ray-Ban emparejadas, iOS suele sacar el audio por A2DP a las gafas.
 * Sin API key, cae a expo-speech.
 */
export class ElevenLabsVoiceGuideAdapter implements VoiceGuidePort {
  private readonly fallback = new PhoneVoiceGuideAdapter();
  private player: AudioPlayer | null = null;
  private generation = 0;
  private audioModeReady = false;

  async speak(text: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    const key = apiKey();
    if (!key) {
      if (__DEV__) {
        console.warn(
          '[VoiceGuide] Sin EXPO_PUBLIC_ELEVENLABS_API_KEY — usando expo-speech.',
        );
      }
      await this.fallback.speak(trimmed);
      return;
    }

    const gen = ++this.generation;
    await this.stopPlayer();

    try {
      await this.ensureAudioMode();
      const file = await this.synthesizeToCache(trimmed, key);
      if (gen !== this.generation) {
        return;
      }
      await this.playFile(file.uri, gen);
    } catch (error) {
      if (__DEV__) {
        console.warn('[VoiceGuide] ElevenLabs falló, fallback speech', error);
      }
      if (gen === this.generation) {
        await this.fallback.speak(trimmed);
      }
    }
  }

  async stop() {
    this.generation += 1;
    await this.stopPlayer();
    await this.fallback.stop();
  }

  private async ensureAudioMode() {
    if (this.audioModeReady) {
      return;
    }
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      shouldPlayInBackground: false,
      interruptionMode: 'doNotMix',
      shouldRouteThroughEarpiece: false,
    });
    this.audioModeReady = true;
  }

  private async synthesizeToCache(text: string, key: string): Promise<File> {
    const id = voiceId();
    const file = new File(Paths.cache, 'elevenlabs', cacheKey(text, id));
    if (file.exists) {
      return file;
    }

    const dir = file.parentDirectory;
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }
    if (!file.exists) {
      file.create();
    }

    const response = await fetch(TTS_URL(id), {
      method: 'POST',
      headers: {
        'xi-api-key': key,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.75,
          style: 0.2,
          use_speaker_boost: true,
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`ElevenLabs ${response.status}: ${detail.slice(0, 160)}`);
    }

    const buffer = await response.arrayBuffer();
    await file.write(new Uint8Array(buffer));
    return file;
  }

  private async playFile(uri: string, gen: number) {
    const player = createAudioPlayer({ uri }, { updateInterval: 200 });
    this.player = player;

    await new Promise<void>((resolve) => {
      const finish = () => {
        subscription.remove();
        resolve();
      };
      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (gen !== this.generation) {
          finish();
          return;
        }
        if (status.didJustFinish) {
          finish();
        }
      });
      player.play();
    });

    if (this.player === player) {
      player.release();
      this.player = null;
    }
  }

  private async stopPlayer() {
    const current = this.player;
    this.player = null;
    if (!current) {
      return;
    }
    try {
      current.pause();
    } catch {
      // ignore
    }
    try {
      current.release();
    } catch {
      // ignore
    }
  }
}
