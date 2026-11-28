export type CaptureSource = 'phone' | 'rayban';

export type CaptureKind = 'photo' | 'video';

export type CapturedMedia = {
  uri: string;
  kind: CaptureKind;
  source: CaptureSource;
};

export type CaptureDeviceStatus = {
  connected: boolean;
  deviceName: string | null;
  deviceId: string | null;
  source: CaptureSource;
};

export class CaptureError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'NOT_READY'
      | 'NOT_AVAILABLE'
      | 'UNSUPPORTED'
      | 'CAPTURE_FAILED'
      | 'PERMISSION'
      | 'TIMEOUT',
  ) {
    super(message);
    this.name = 'CaptureError';
  }
}
