import { type CapturedMedia, type CaptureKind, type CaptureSource } from './types';

/**
 * Puerto de captura (hexagonal).
 * La UI solo habla con este contrato; phone y Ray-Ban Meta son adaptadores.
 */
export interface CapturePort {
  readonly source: CaptureSource;
  supports(kind: CaptureKind): boolean;
  isAvailable(): Promise<boolean>;
  /** Prepara permisos / sesión del dispositivo activo */
  ensureReady(): Promise<void>;
  takePhoto(): Promise<CapturedMedia>;
  startVideo(options?: { maxDurationSec?: number }): Promise<void>;
  stopVideo(): Promise<CapturedMedia>;
}

export type PhoneCameraController = {
  takePicture: () => Promise<string>;
  startRecording: (maxDurationSec?: number) => Promise<string>;
  stopRecording: () => void;
};
