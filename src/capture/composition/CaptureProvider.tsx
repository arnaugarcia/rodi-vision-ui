import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import {
  getRegistrationStateAsync,
  startRegistration,
  type RegistrationState,
} from '@chrisgocode/expo-meta-wearables-dat';

import { ElevenLabsVoiceGuideAdapter } from '@/capture/adapters/phone/ElevenLabsVoiceGuideAdapter';
import { PhoneCaptureAdapter } from '@/capture/adapters/phone/PhoneCaptureAdapter';
import { bindMetaDeepLinks } from '@/capture/adapters/rayban/bindMetaDeepLinks';
import { RaybanCaptureAdapter } from '@/capture/adapters/rayban/RaybanCaptureAdapter';
import { RaybanInputBridge } from '@/capture/adapters/rayban/RaybanInputBridge';
import {
  readRaybanConnection,
  subscribeRaybanConnection,
  type RaybanConnectionSnapshot,
} from '@/capture/adapters/rayban/observeRaybanConnection';
import { selectCaptureAdapter } from '@/capture/application/selectCaptureAdapter';
import { StepCaptureRegistry } from '@/capture/application/StepCaptureRegistry';
import { type CapturePort } from '@/capture/domain/CapturePort';
import { type VoiceGuidePort } from '@/capture/domain/VoiceGuidePort';
import { type CaptureKind, type CaptureSource } from '@/capture/domain/types';

type CaptureContextValue = {
  checking: boolean;
  connected: boolean;
  deviceName: string | null;
  preferredSource: CaptureSource;
  registrationNeeded: boolean;
  registrationState: RegistrationState;
  phone: PhoneCaptureAdapter;
  rayban: RaybanCaptureAdapter;
  voiceGuide: VoiceGuidePort;
  stepCapture: StepCaptureRegistry;
  /** Adaptador activo según gafas + tipo de captura */
  captureFor: (kind: CaptureKind) => CapturePort;
  refresh: () => Promise<void>;
  registerGlasses: () => Promise<void>;
};

const CaptureContext = createContext<CaptureContextValue | null>(null);

const DISCONNECTED: RaybanConnectionSnapshot = {
  connected: false,
  deviceName: null,
  deviceId: null,
  source: 'phone',
  registrationNeeded: true,
  registrationState: 'unavailable',
};

function isAlreadyRegisteredError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /already registered/i.test(message);
}

export function CaptureProvider({ children }: { children: ReactNode }) {
  const [phone] = useState(() => new PhoneCaptureAdapter());
  const [voiceGuide] = useState(() => new ElevenLabsVoiceGuideAdapter());
  const [stepCapture] = useState(() => new StepCaptureRegistry());
  const [inputBridge] = useState(() => new RaybanInputBridge(stepCapture));
  const [rayban] = useState(() => new RaybanCaptureAdapter(inputBridge));
  const [checking, setChecking] = useState(true);
  const [snapshot, setSnapshot] = useState<RaybanConnectionSnapshot>(DISCONNECTED);

  const applySnapshot = useCallback((next: RaybanConnectionSnapshot) => {
    setSnapshot(next);
    setChecking(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await readRaybanConnection();
      applySnapshot(next);
    } catch {
      applySnapshot(DISCONNECTED);
    }
  }, [applySnapshot]);

  useEffect(() => {
    inputBridge.start();
    const unsubscribe = subscribeRaybanConnection(applySnapshot);
    const unbindDeepLinks = bindMetaDeepLinks(() => {
      void refresh();
    });
    return () => {
      unbindDeepLinks();
      unsubscribe();
      void voiceGuide.stop();
      void inputBridge.stop();
      void rayban.release();
    };
  }, [applySnapshot, inputBridge, rayban, voiceGuide, refresh]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  const captureFor = useCallback(
    (kind: CaptureKind) =>
      selectCaptureAdapter({
        preferred: snapshot.connected ? 'rayban' : 'phone',
        kind,
        phone,
        rayban,
      }),
    [snapshot.connected, phone, rayban],
  );

  const registerGlasses = useCallback(async () => {
    const state = await getRegistrationStateAsync();
    if (state === 'registered' || state === 'registering') {
      await refresh();
      return;
    }

    try {
      await startRegistration();
    } catch (error) {
      // El SDK lanza si Meta AI ya tiene el vínculo; tratamos como éxito.
      if (!isAlreadyRegisteredError(error)) {
        throw error;
      }
    }
    await refresh();
  }, [refresh]);

  const value = useMemo<CaptureContextValue>(
    () => ({
      checking,
      connected: snapshot.connected,
      deviceName: snapshot.deviceName,
      preferredSource: snapshot.connected ? 'rayban' : 'phone',
      registrationNeeded: snapshot.registrationNeeded,
      registrationState: snapshot.registrationState,
      phone,
      rayban,
      voiceGuide,
      stepCapture,
      captureFor,
      refresh,
      registerGlasses,
    }),
    [
      checking,
      snapshot,
      phone,
      rayban,
      voiceGuide,
      stepCapture,
      captureFor,
      refresh,
      registerGlasses,
    ],
  );

  return <CaptureContext.Provider value={value}>{children}</CaptureContext.Provider>;
}

export function useCapture() {
  const value = useContext(CaptureContext);
  if (!value) {
    throw new Error('useCapture debe usarse dentro de CaptureProvider');
  }
  return value;
}
