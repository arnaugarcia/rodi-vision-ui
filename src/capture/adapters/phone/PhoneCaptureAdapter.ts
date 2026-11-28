import {
  type CapturePort,
  type PhoneCameraController,
} from '@/capture/domain/CapturePort';
import { CaptureError, type CapturedMedia } from '@/capture/domain/types';

/**
 * Adaptador: cámara del teléfono (expo-camera).
 * La pantalla enlaza el controlador nativo con `bindController`.
 */
export class PhoneCaptureAdapter implements CapturePort {
  readonly source = 'phone' as const;
  private controller: PhoneCameraController | null = null;
  private videoPromise: Promise<string> | null = null;

  bindController(controller: PhoneCameraController | null) {
    this.controller = controller;
  }

  supports(kind: 'photo' | 'video') {
    return kind === 'photo' || kind === 'video';
  }

  async isAvailable() {
    return true;
  }

  async ensureReady() {
    if (!this.controller) {
      throw new CaptureError('La cámara del teléfono no está lista.', 'NOT_READY');
    }
  }

  async takePhoto(): Promise<CapturedMedia> {
    await this.ensureReady();
    try {
      const uri = await this.controller!.takePicture();
      return { uri, kind: 'photo', source: this.source };
    } catch (error) {
      if (error instanceof CaptureError) {
        throw error;
      }
      throw new CaptureError('No se ha podido hacer la foto con el teléfono.', 'CAPTURE_FAILED');
    }
  }

  async startVideo(options?: { maxDurationSec?: number }) {
    await this.ensureReady();
    if (this.videoPromise) {
      return;
    }
    this.videoPromise = this.controller!.startRecording(options?.maxDurationSec);
  }

  async stopVideo(): Promise<CapturedMedia> {
    await this.ensureReady();
    if (!this.videoPromise) {
      throw new CaptureError('No hay una grabación en curso.', 'NOT_READY');
    }
    try {
      this.controller!.stopRecording();
      const uri = await this.videoPromise;
      return { uri, kind: 'video', source: this.source };
    } catch (error) {
      if (error instanceof CaptureError) {
        throw error;
      }
      throw new CaptureError('No se ha podido detener el vídeo.', 'CAPTURE_FAILED');
    } finally {
      this.videoPromise = null;
    }
  }
}
