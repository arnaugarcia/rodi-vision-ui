import {
  addListener,
  cancelStreamRecording,
  captureHighQualityPhoto,
  checkPermissionStatus,
  getDevices,
  requestPermission,
  startStreamRecording,
  stopStreamRecording,
  type Device,
  type PhotoCaptureData,
} from '@chrisgocode/expo-meta-wearables-dat';

import { type RaybanInputBridge } from '@/capture/adapters/rayban/RaybanInputBridge';
import { ensureRaybanSdk } from '@/capture/adapters/rayban/ensureRaybanSdk';
import { type CapturePort } from '@/capture/domain/CapturePort';
import { CaptureError, type CapturedMedia } from '@/capture/domain/types';

/** Classic BT es lento: medium/medium llega más fiable que large/high. */
const PHOTO_TIMEOUT_MS = 90_000;

function toFileUri(path: string) {
  if (path.startsWith('file://') || path.startsWith('content://')) {
    return path;
  }
  return `file://${path}`;
}

function pickConnectedDevice(devices: Device[]): Device | null {
  return (
    devices.find((device) => device.linkState === 'connected') ??
    devices.find((device) => device.linkState === 'connecting') ??
    null
  );
}

function log(...args: unknown[]) {
  if (__DEV__) {
    console.warn('[RaybanCapture]', ...args);
  }
}

/**
 * Adaptador: Ray-Ban Meta vía Wearables Device Access Toolkit (DAT 1.0).
 * Foto HQ + vídeo 360 (mux nativo del stream en el iPhone).
 */
export class RaybanCaptureAdapter implements CapturePort {
  readonly source = 'rayban' as const;
  private recordingSessionId: string | null = null;

  constructor(private readonly inputBridge: RaybanInputBridge) {}

  supports(kind: 'photo' | 'video') {
    return kind === 'photo' || kind === 'video';
  }

  async isAvailable() {
    try {
      await ensureRaybanSdk();
      const devices = await getDevices();
      return devices.some((device) => device.linkState === 'connected');
    } catch {
      return false;
    }
  }

  async ensureReady() {
    await ensureRaybanSdk();
    const devices = await getDevices();
    const device = pickConnectedDevice(devices);
    if (!device || device.linkState !== 'connected') {
      throw new CaptureError('No hay Ray-Ban Meta conectadas.', 'NOT_AVAILABLE');
    }

    let permission = await checkPermissionStatus('camera');
    if (permission !== 'granted') {
      permission = await requestPermission('camera');
    }
    if (permission !== 'granted') {
      throw new CaptureError(
        'Las gafas necesitan permiso de cámara en la app Meta AI. Tras permitir, vuelve a Rodi Vision.',
        'PERMISSION',
      );
    }

    try {
      await this.inputBridge.ensureArmedSession();
    } catch (error) {
      throw new CaptureError(
        error instanceof Error ? error.message : 'Sesión Ray-Ban no disponible.',
        'NOT_AVAILABLE',
      );
    }
  }

  async takePhoto(): Promise<CapturedMedia> {
    await this.ensureReady();
    let sessionId: string;
    try {
      sessionId = await this.inputBridge.ensureArmedSession();
    } catch (error) {
      throw new CaptureError(
        error instanceof Error ? error.message : 'Sesión Ray-Ban no disponible.',
        'NOT_AVAILABLE',
      );
    }

    log('takePhoto', sessionId);

    const uri = await new Promise<string>((resolve, reject) => {
      let settled = false;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const subscriptions: { remove: () => void }[] = [];

      const finish = (action: () => void) => {
        if (settled) {
          return;
        }
        settled = true;
        if (timeout) {
          clearTimeout(timeout);
        }
        for (const sub of subscriptions) {
          sub.remove();
        }
        action();
      };

      const captured = addListener('onHighQualityPhotoCaptured', (payload: PhotoCaptureData) => {
        if (payload.sessionId && payload.sessionId !== sessionId) {
          return;
        }
        log('HQ photo captured', payload.filePath);
        finish(() => {
          if (!payload.filePath) {
            reject(new CaptureError('La captura de las gafas no devolvió fichero.', 'CAPTURE_FAILED'));
            return;
          }
          resolve(toFileUri(payload.filePath));
        });
      });
      if (captured) {
        subscriptions.push(captured);
      }

      const progress = addListener(
        'onPhotoTransferProgress',
        (payload: { sessionId: string; fraction?: number; progress?: number }) => {
          if (payload.sessionId && payload.sessionId !== sessionId) {
            return;
          }
          const value = payload.fraction ?? payload.progress;
          log('transfer progress', value);
        },
      );
      if (progress) {
        subscriptions.push(progress);
      }

      const capError = addListener(
        'onExperimentalCapabilityError',
        (payload: { sessionId: string; capability: string; error: string; message: string }) => {
          if (payload.sessionId !== sessionId || payload.capability !== 'photo') {
            return;
          }
          log('photo capability error', payload.error, payload.message);
          finish(() => {
            reject(
              new CaptureError(
                payload.message || 'Error de transferencia de la foto Ray-Ban.',
                'CAPTURE_FAILED',
              ),
            );
          });
        },
      );
      if (capError) {
        subscriptions.push(capError);
      }

      timeout = setTimeout(() => {
        finish(() => {
          reject(
            new CaptureError(
              'Tiempo de espera transferiendo la foto por Bluetooth. Acerca el iPhone a las gafas e inténtalo de nuevo.',
              'TIMEOUT',
            ),
          );
        });
      }, PHOTO_TIMEOUT_MS);

      void captureHighQualityPhoto(sessionId, {
        resolution: 'medium',
        quality: 'medium',
      })
        .then(() => {
          log('captureHighQualityPhoto accepted');
        })
        .catch((error: unknown) => {
          finish(() => {
            reject(
              error instanceof CaptureError
                ? error
                : new CaptureError(
                    error instanceof Error ? error.message : 'Falló la captura con Ray-Ban Meta.',
                    'CAPTURE_FAILED',
                  ),
            );
          });
        });
    });

    return { uri, kind: 'photo', source: this.source };
  }

  /** Abre el stream (preview) sin empezar a muxear aún. */
  async prepareStream(): Promise<void> {
    await ensureRaybanSdk();
    try {
      const sessionId = await this.inputBridge.ensureStreamSession();
      log('prepareStream ready', sessionId);
    } catch (error) {
      throw new CaptureError(
        error instanceof Error ? error.message : 'No se pudo abrir el stream de las gafas.',
        'NOT_AVAILABLE',
      );
    }
  }

  async endStream(): Promise<void> {
    if (this.recordingSessionId) {
      try {
        await cancelStreamRecording(this.recordingSessionId);
      } catch {
        // ignore
      }
      this.recordingSessionId = null;
    }
    try {
      await this.inputBridge.restorePhotoMode();
    } catch (error) {
      log('endStream restore photo failed', error);
    }
  }

  async startVideo(options?: { maxDurationSec?: number }): Promise<void> {
    if (this.recordingSessionId) {
      return;
    }
    // No pasar por ensureReady()/foto: el 360 necesita stream, no Photo.
    await ensureRaybanSdk();
    let sessionId: string;
    try {
      sessionId = await this.inputBridge.ensureStreamSession();
    } catch (error) {
      throw new CaptureError(
        error instanceof Error ? error.message : 'No se pudo abrir el stream de las gafas.',
        'NOT_AVAILABLE',
      );
    }

    try {
      const path = await startStreamRecording(sessionId);
      log('stream recording started', path, 'max', options?.maxDurationSec);
      this.recordingSessionId = sessionId;
    } catch (error) {
      throw new CaptureError(
        error instanceof Error ? error.message : 'No se pudo iniciar la grabación con gafas.',
        'CAPTURE_FAILED',
      );
    }
  }

  async stopVideo(): Promise<CapturedMedia> {
    const sessionId = this.recordingSessionId;
    if (!sessionId) {
      throw new CaptureError(
        'La grabación aún no había arrancado. Espera al preview y vuelve a pulsar.',
        'NOT_READY',
      );
    }
    this.recordingSessionId = null;
    try {
      const path = await stopStreamRecording(sessionId);
      log('stream recording stopped', path);
      // Mantener stream abierto para poder repetir sin rearmar Photo↔Stream.
      return { uri: toFileUri(path), kind: 'video', source: this.source };
    } catch (error) {
      try {
        await cancelStreamRecording(sessionId);
      } catch {
        // ignore
      }
      throw new CaptureError(
        error instanceof Error ? error.message : 'No se pudo finalizar el vídeo de las gafas.',
        'CAPTURE_FAILED',
      );
    }
  }

  async release() {
    if (this.recordingSessionId) {
      try {
        await cancelStreamRecording(this.recordingSessionId);
      } catch {
        // ignore
      }
      this.recordingSessionId = null;
    }
  }
}
