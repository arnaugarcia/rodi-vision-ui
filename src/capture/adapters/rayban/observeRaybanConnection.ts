import {
  addListener,
  getDevices,
  getRegistrationStateAsync,
  type Device,
  type LinkState,
  type RegistrationState,
} from '@chrisgocode/expo-meta-wearables-dat';

import { ensureRaybanSdk } from '@/capture/adapters/rayban/ensureRaybanSdk';
import { type CaptureDeviceStatus } from '@/capture/domain/types';

export type RaybanConnectionSnapshot = CaptureDeviceStatus & {
  registrationNeeded: boolean;
  registrationState: RegistrationState;
};

function snapshotFrom(
  devices: Device[],
  registrationState: RegistrationState,
): RaybanConnectionSnapshot {
  const connected =
    devices.find((device) => device.linkState === 'connected') ??
    devices.find((device) => device.linkState === 'connecting') ??
    null;

  const knownDevice =
    connected ??
    devices.find((device) => device.linkState === 'disconnected') ??
    null;

  return {
    connected: connected?.linkState === 'connected',
    deviceName: knownDevice?.name ?? null,
    deviceId: knownDevice?.identifier ?? null,
    source: connected?.linkState === 'connected' ? 'rayban' : 'phone',
    // Solo pedir vínculo cuando el SDK aún no tiene registro (o está disponible para registrarse).
    registrationNeeded: registrationState === 'available' || registrationState === 'unavailable',
    registrationState,
  };
}

/**
 * Observa el estado de enlace de Ray-Ban Meta a través del SDK DAT.
 */
export async function readRaybanConnection(): Promise<RaybanConnectionSnapshot> {
  await ensureRaybanSdk();
  const [devices, registrationState] = await Promise.all([
    getDevices(),
    getRegistrationStateAsync(),
  ]);
  return snapshotFrom(devices, registrationState);
}

export function subscribeRaybanConnection(
  onChange: (snapshot: RaybanConnectionSnapshot) => void,
): () => void {
  let cancelled = false;
  let registrationState: RegistrationState = 'unavailable';

  const push = async () => {
    try {
      const snapshot = await readRaybanConnection();
      registrationState = snapshot.registrationState;
      if (!cancelled) {
        onChange(snapshot);
      }
    } catch {
      if (!cancelled) {
        onChange({
          connected: false,
          deviceName: null,
          deviceId: null,
          source: 'phone',
          registrationNeeded: true,
          registrationState: 'unavailable',
        });
      }
    }
  };

  void push();

  const devicesSub = addListener('onDevicesChange', (payload: { devices: Device[] }) => {
    onChange(snapshotFrom(payload.devices, registrationState));
    void push();
  });

  const linkSub = addListener(
    'onLinkStateChange',
    (_payload: { deviceId: string; linkState: LinkState }) => {
      void push();
    },
  );

  const registrationSub = addListener(
    'onRegistrationStateChange',
    (payload: { state: RegistrationState }) => {
      registrationState = payload.state;
      void push();
    },
  );

  return () => {
    cancelled = true;
    devicesSub?.remove();
    linkSub?.remove();
    registrationSub?.remove();
  };
}
