import {
  addListener,
  captureHighQualityPhoto,
  checkPermissionStatus,
  getDevices,
  requestPermission,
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
 * Reutiliza la sesión armada por RaybanInputBridge (botón físico + foto HQ).
 */
export class RaybanCaptureAdapter implements CapturePort {
  readonly source = 'rayban' as const;

  constructor(private readonly inputBridge: RaybanInputBridge) {}

  supports(kind: 'photo' | 'video') {
    return kind === 'photo';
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

    // Escuchar ANTES de disparar: el evento HQ y el progreso no hacen replay.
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

      // medium/medium: transferencia Classic BT más fiable que large/high.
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

  async startVideo(): Promise<void> {
    throw new CaptureError(
      'El vídeo 360 con Ray-Ban Meta aún no está disponible en este adaptador.',
      'UNSUPPORTED',
    );
  }

  async stopVideo(): Promise<CapturedMedia> {
    throw new CaptureError(
      'El vídeo 360 con Ray-Ban Meta aún no está disponible en este adaptador.',
      'UNSUPPORTED',
    );
  }

  async release() {
    // La sesión la cierra RaybanInputBridge al salir del paso.
  }
}
