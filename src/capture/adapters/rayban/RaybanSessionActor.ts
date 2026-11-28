import {
  addCameraToSession,
  addInputsToSession,
  addListener,
  checkPermissionStatus,
  createSession,
  getDevices,
  getSessionDevice,
  removeCameraFromSession,
  removeInputsFromSession,
  requestPermission,
  startCameraStream,
  startPhotoCapture,
  startSession,
  stopCameraStream,
  stopPhotoCapture,
  stopSession,
  type Device,
  type DeviceSessionState,
  type InputEvent,
  type PermissionStatus,
  type StreamState,
} from '@chrisgocode/expo-meta-wearables-dat';

const STREAM_READY_TIMEOUT_MS = 20_000;

import { ensureRaybanSdk } from '@/capture/adapters/rayban/ensureRaybanSdk';
import { type CaptureGesture } from '@/capture/domain/CaptureGesture';

/** Meta puede entregar SHORT_PRESS antes de DOUBLE_PRESS. */
const SHORT_PRESS_DEBOUNCE_MS = 320;
const PHOTO_READY_TIMEOUT_MS = 15_000;
const SESSION_STARTED_TIMEOUT_MS = 8_000;
/** Sesiones nuevas si Photo no arranca. */
const MAX_ARM_ATTEMPTS = 3;
/** Meta: cámara invalidada tras setup failure → remove + addCamera de nuevo. */
const MAX_CAMERA_ATTEMPTS = 2;

/**
 * idle     — sin sesión
 * arming   — creando sesión
 * ready    — Inputs + photo listos
 * disarming— cerrando sesión
 * blocked  — arm falló (sin device / permiso); no reintenta hasta nudge
 */
type Phase = 'idle' | 'arming' | 'ready' | 'disarming' | 'blocked';

type GestureListener = (gesture: CaptureGesture) => void;

type ArmFailure = {
  reason: 'no_device' | 'permission' | 'sdk' | 'session';
  message: string;
};

function pickConnectedDevice(devices: Device[]): Device | null {
  return devices.find((device) => device.linkState === 'connected') ?? null;
}

async function ensureGlassesCameraPermission(): Promise<PermissionStatus> {
  const current = await checkPermissionStatus('camera');
  if (current === 'granted') {
    return current;
  }
  return requestPermission('camera');
}

/** El stream con audioCodec exige permiso mic DAT; sin él el stream falla al frame 0. */
async function ensureGlassesMicrophonePermission(): Promise<PermissionStatus> {
  const current = await checkPermissionStatus('microphone');
  if (current === 'granted') {
    return current;
  }
  return requestPermission('microphone');
}

function mapPress(pressType: unknown): CaptureGesture | null {
  const raw = String(pressType ?? '')
    .replace(/^\./, '')
    .replace(/CapturePressType\./i, '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '');

  if (raw === 'shortpress' || raw === 'short') {
    return 'shortPress';
  }
  if (raw === 'hold' || raw === 'longpress') {
    return 'hold';
  }
  if (raw === 'doublepress' || raw === 'double') {
    return 'doublePress';
  }
  return null;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function parseSessionIdFromError(message: string): string | null {
  const match = message.match(
    /session[:\s]+([0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12})/i,
  );
  return match?.[1] ?? null;
}

function isSessionAlreadyExists(message: string) {
  return /session already exists/i.test(message);
}

function isCameraUnavailable(message: string) {
  return /camera capability unavailable|sessionSetupFailed|SETUP_FAILED|photo setup failed/i.test(
    message,
  );
}

function log(...args: unknown[]) {
  if (__DEV__) {
    console.warn('[RaybanSession]', ...args);
  }
}

/**
 * Actor / FSM de sesión Ray-Ban.
 *
 * Un solo hilo de trabajo (`chain`) + bandera `wantActive`:
 * arm y disarm nunca se solapan; al terminar cada op se reconcilia
 * hacia el estado deseado. Elimina la carrera arm↔disarm.
 */
export class RaybanSessionActor {
  private phase: Phase = 'idle';
  private wantActive = false;
  private sessionId: string | null = null;
  /** Última sesión creada (aunque falle el arm) para poder hacer teardown. */
  private orphanSessionId: string | null = null;
  private photoReady = false;
  private photoRestarting = false;
  /**
   * Mientras strip/addCamera (photo↔stream), stopPhoto dispara `stopped` y
   * el recreate automático pisaba el HEVC → preview vacío / "Recording too short".
   */
  private suppressPhotoRecreate = false;
  /** Invalida attachCamera* en vuelo al cambiar de modo. */
  private cameraEpoch = 0;
  /** `photo` = flancos/matrícula; `stream` = vídeo 360 daños. */
  private cameraMode: 'photo' | 'stream' = 'photo';
  private streamReady = false;
  private lastFailure: ArmFailure | null = null;
  private chain: Promise<void> = Promise.resolve();
  private inputSub: { remove: () => void } | null = null;
  private capabilitySub: { remove: () => void } | null = null;
  private capabilityErrorSub: { remove: () => void } | null = null;
  private permissionSub: { remove: () => void } | null = null;
  private linkSub: { remove: () => void } | null = null;
  private photoStartedWait: {
    resolve: () => void;
    reject: (error: Error) => void;
    sawStarting: boolean;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private shortPressTimer: ReturnType<typeof setTimeout> | null = null;
  private gestureListener: GestureListener | null = null;
  private started = false;

  start(onGesture: GestureListener) {
    if (this.started) {
      this.gestureListener = onGesture;
      return;
    }
    this.started = true;
    this.gestureListener = onGesture;

    this.permissionSub = addListener(
      'onPermissionStatusChange',
      (payload: { permission: string; status: PermissionStatus }) => {
        log('permission', payload.permission, payload.status);
        if (payload.permission !== 'camera' || payload.status !== 'granted') {
          return;
        }
        this.retryIfBlocked();
      },
    );

    this.linkSub = addListener(
      'onLinkStateChange',
      (payload: { deviceId: string; linkState: string }) => {
        log('link', payload.deviceId, payload.linkState);
        if (payload.linkState === 'connected') {
          this.retryIfBlocked();
        }
      },
    );
  }

  async stop() {
    this.wantActive = false;
    this.gestureListener = null;
    this.permissionSub?.remove();
    this.permissionSub = null;
    this.linkSub?.remove();
    this.linkSub = null;
    this.started = false;
    await this.scheduleReconcile();
  }

  private retryIfBlocked() {
    if (!this.wantActive || this.phase !== 'blocked') {
      return;
    }
    log('retry from blocked');
    this.phase = 'idle';
    this.scheduleReconcile();
  }

  setDesiredActive(active: boolean) {
    if (this.wantActive === active) {
      return;
    }
    log('wantActive', active, 'phase=', this.phase);
    this.wantActive = active;
    if (active && this.phase === 'blocked') {
      this.phase = 'idle';
    }
    this.scheduleReconcile();
  }

  getSessionId() {
    return this.sessionId;
  }

  getPhase() {
    return this.phase;
  }

  getLastFailure() {
    return this.lastFailure;
  }

  async ensureReadySession(): Promise<string> {
    this.wantActive = true;
    if (this.phase === 'blocked') {
      this.phase = 'idle';
    }
    log('ensureReadySession begin', 'phase=', this.phase, 'photoReady=', this.photoReady);
    await this.scheduleReconcile();
    log('ensureReadySession after reconcile', 'phase=', this.phase, 'session=', this.sessionId);

    if (this.phase === 'ready' && this.sessionId) {
      if (this.cameraMode === 'stream') {
        await this.attachCameraAndPhoto(this.sessionId);
      }
      if (!this.photoReady) {
        log('photo not ready — recreating camera');
        try {
          await this.restartPhoto(this.sessionId);
        } catch (error) {
          log('recreate on ensureReady failed', errorMessage(error));
        }
      }
      if (!this.photoReady) {
        throw new Error(
          'La capacidad Photo no está activa; sin ella la foto no se transfiere por Bluetooth.',
        );
      }
      return this.sessionId;
    }

    const detail = this.lastFailure?.message;
    throw new Error(
      detail
        ? `Sesión Ray-Ban no disponible: ${detail}`
        : 'Sesión Ray-Ban no disponible. Revisa el permiso de cámara en Meta AI y que las gafas estén conectadas.',
    );
  }

  /** Cambia la cámara a stream (vídeo 360). Photo y stream no coexisten. */
  async ensureStreamSession(): Promise<string> {
    const sessionId = await this.ensureReadySessionBase();
    if (this.cameraMode === 'stream' && this.streamReady) {
      try {
        await startCameraStream(sessionId);
      } catch {
        // ya streaming
      }
      return sessionId;
    }
    await this.attachCameraStream(sessionId);
    return sessionId;
  }

  async restorePhotoMode(): Promise<void> {
    if (!this.sessionId || this.phase !== 'ready') {
      return;
    }
    if (this.cameraMode === 'photo' && this.photoReady) {
      return;
    }
    await this.attachCameraAndPhoto(this.sessionId);
  }

  isPhotoReady() {
    return this.photoReady && this.phase === 'ready';
  }

  /** Sesión lista sin forzar modo foto (base para stream). */
  private async ensureReadySessionBase(): Promise<string> {
    this.wantActive = true;
    if (this.phase === 'blocked') {
      this.phase = 'idle';
    }
    await this.scheduleReconcile();
    if (this.phase === 'ready' && this.sessionId) {
      return this.sessionId;
    }
    const detail = this.lastFailure?.message;
    throw new Error(
      detail
        ? `Sesión Ray-Ban no disponible: ${detail}`
        : 'Sesión Ray-Ban no disponible. Revisa el permiso de cámara en Meta AI y que las gafas estén conectadas.',
    );
  }

  private scheduleReconcile(): Promise<void> {
    this.chain = this.chain
      .then(async () => {
        await this.reconcile();
      })
      .catch((error: unknown) => {
        log('chain error', errorMessage(error));
      });
    return this.chain;
  }

  private async reconcile() {
    for (;;) {
      if (this.wantActive && this.phase === 'idle') {
        await this.arm();
        continue;
      }
      if (!this.wantActive && (this.phase === 'ready' || this.phase === 'blocked')) {
        if (this.phase === 'blocked') {
          await this.clearOrphans();
          this.phase = 'idle';
          break;
        }
        await this.disarm();
        continue;
      }
      break;
    }
  }

  private fail(reason: ArmFailure['reason'], message: string) {
    this.lastFailure = { reason, message };
    this.phase = this.wantActive ? 'blocked' : 'idle';
    log('arm failed', reason, message);
  }

  private async arm() {
    this.phase = 'arming';
    this.photoReady = false;
    this.lastFailure = null;
    log('arm start');

    try {
      await ensureRaybanSdk();
    } catch (error) {
      this.fail('sdk', errorMessage(error));
      return;
    }

    if (!this.wantActive) {
      this.phase = 'idle';
      return;
    }

    const devices = await getDevices();
    const device = pickConnectedDevice(devices);
    log(
      'devices',
      devices.map((item) => `${item.name}:${item.linkState}`).join(', ') || '(none)',
    );
    if (!device) {
      this.fail('no_device', 'No hay Ray-Ban Meta conectadas.');
      return;
    }

    const permission = await ensureGlassesCameraPermission();
    log('camera permission', permission);
    if (!this.wantActive) {
      this.phase = 'idle';
      return;
    }
    if (permission !== 'granted') {
      this.fail(
        'permission',
        'Falta permiso de cámara en Meta AI. Concédelo y vuelve a Rodi Vision.',
      );
      return;
    }

    let lastError: string | null = null;
    for (let attempt = 1; attempt <= MAX_ARM_ATTEMPTS; attempt += 1) {
      if (!this.wantActive) {
        this.phase = 'idle';
        return;
      }
      log('arm attempt', attempt);
      try {
        await this.armOnce(device.identifier);
        return;
      } catch (error) {
        lastError = errorMessage(error);
        log('arm attempt failed', attempt, lastError);
        const parsed = parseSessionIdFromError(lastError);
        if (parsed) {
          this.orphanSessionId = parsed;
        }
        await this.clearOrphans();
        if (!this.wantActive || lastError === 'aborted') {
          this.phase = 'idle';
          return;
        }
        // Meta: arranque de Photo falla de forma intermitente; un reintento suele bastar.
        if (
          attempt < MAX_ARM_ATTEMPTS &&
          (isCameraUnavailable(lastError) || isSessionAlreadyExists(lastError))
        ) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          continue;
        }
        break;
      }
    }

    this.fail('session', lastError || 'Error al crear la sesión DAT.');
  }

  private async armOnce(deviceId: string) {
    await this.clearOrphans();

    let sessionId: string;
    try {
      sessionId = await createSession(deviceId);
    } catch (error) {
      const message = errorMessage(error);
      if (isSessionAlreadyExists(message)) {
        // Sin ID conocido: el SDK solo permite una sesión por device.
        // Intentamos createSession() sin deviceId tras una pausa corta.
        await new Promise((resolve) => setTimeout(resolve, 400));
        sessionId = await createSession(deviceId);
      } else {
        throw error;
      }
    }

    this.orphanSessionId = sessionId;
    log('session created', sessionId);

    if (!this.wantActive) {
      await this.clearOrphans();
      throw new Error('aborted');
    }

    // Meta: addCamera es nil / "unavailable" hasta que la sesión está STARTED.
    const started = waitForSessionStarted(sessionId, SESSION_STARTED_TIMEOUT_MS);
    await startSession(sessionId);
    await started;
    log('session started', sessionId);

    if (!this.wantActive) {
      await this.clearOrphans();
      throw new Error('aborted');
    }

    await this.logDeviceHealth(sessionId);

    // Meta: SOLO startStream:false para Photo. resolution/frameRate son de Stream
    // y pueden pelearse con el child Photo.
    await this.attachCameraAndPhoto(sessionId);

    try {
      await addInputsToSession(sessionId, {
        sources: ['captureButton', 'actionButton'],
        consumeBack: false,
      });
      log('inputs added');
    } catch (error) {
      log('addInputs skipped', errorMessage(error));
    }

    // Si Inputs tumba Photo, recrear cámara (no reusar la invalidada).
    if (!this.photoReady) {
      log('photo lost after inputs — recreating camera');
      await this.attachCameraAndPhoto(sessionId);
    }
    if (!this.photoReady) {
      throw new Error('Photo setup failed: capability never reached started');
    }

    if (!this.wantActive) {
      await this.clearOrphans();
      throw new Error('aborted');
    }

    this.inputSub?.remove();
    this.inputSub = addListener(
      'onInputEvent',
      (payload: { sessionId: string } & InputEvent) => {
        if (this.sessionId && payload.sessionId !== this.sessionId) {
          return;
        }
        log('input', payload.type, 'pressType' in payload ? payload.pressType : '');
        if (payload.type === 'button') {
          this.emitGesture('shortPress');
          return;
        }
        if (payload.type !== 'capture') {
          return;
        }
        this.emitGesture(mapPress(payload.pressType) ?? 'shortPress');
      },
    );

    this.sessionId = sessionId;
    this.orphanSessionId = sessionId;
    this.phase = 'ready';
    this.lastFailure = null;
    log('arm ready', sessionId, 'photoReady=', this.photoReady);
  }

  private async logDeviceHealth(sessionId: string) {
    try {
      const device = await getSessionDevice(sessionId);
      log(
        'device health',
        `don=${device?.donState ?? '?'}`,
        `hinge=${device?.hingeState ?? '?'}`,
        `thermal=${device?.thermalLevel ?? '?'}`,
        `battery=${device?.batteryLevel ?? '?'}`,
      );
    } catch (error) {
      log('device health unavailable', errorMessage(error));
    }
  }

  /**
   * Meta retry: tras SETUP_FAILED la cámara queda invalidada.
   * Hay que removeCamera + addCamera fresca (no solo restart Photo).
   */
  private async attachCameraAndPhoto(sessionId: string) {
    const epoch = ++this.cameraEpoch;
    this.cameraMode = 'photo';
    this.suppressPhotoRecreate = true;
    let lastError: string | null = null;
    try {
      for (let attempt = 1; attempt <= MAX_CAMERA_ATTEMPTS; attempt += 1) {
        if (!this.wantActive || epoch !== this.cameraEpoch) {
          throw new Error('aborted');
        }
        log('camera+photo attempt', attempt);
        try {
          await this.stripCamera(sessionId);
          // Solo Photo-only. Sin resolution/frameRate (son de Stream).
          await addCameraToSession(sessionId, { startStream: false });
          log('camera added (photo-only)');
          // Dejar que el nativo asiente la capability antes de photo.start().
          await delay(200);
          if (epoch !== this.cameraEpoch) {
            throw new Error('aborted');
          }
          await this.startPhotoChild(sessionId);
          this.streamReady = false;
          return;
        } catch (error) {
          lastError = errorMessage(error);
          if (lastError === 'aborted' || epoch !== this.cameraEpoch) {
            throw error instanceof Error ? error : new Error(lastError);
          }
          log('camera+photo attempt failed', attempt, lastError);
          await this.stripCamera(sessionId);
          await delay(400);
        }
      }
      throw new Error(lastError || 'Photo setup failed');
    } finally {
      if (epoch === this.cameraEpoch) {
        this.suppressPhotoRecreate = false;
      }
    }
  }

  private async attachCameraStream(sessionId: string) {
    const mic = await ensureGlassesMicrophonePermission();
    log('microphone permission', mic);
    if (mic !== 'granted') {
      throw new Error(
        'Falta permiso de micrófono en Meta AI. Sin él el vídeo 360 no lleva audio para el informe.',
      );
    }

    const epoch = ++this.cameraEpoch;
    // Antes de strip: stopPhoto dispara `stopped` y el recreate no debe pelear.
    this.cameraMode = 'stream';
    this.photoReady = false;
    this.suppressPhotoRecreate = true;
    log('stream switch armed', 'epoch=', epoch);
    let lastError: string | null = null;
    try {
      for (let attempt = 1; attempt <= MAX_CAMERA_ATTEMPTS; attempt += 1) {
        if (!this.wantActive || epoch !== this.cameraEpoch) {
          throw new Error('aborted');
        }
        log('camera+stream attempt', attempt);
        try {
          await this.stripCamera(sessionId);
          // hvc1 + PCM 16 kHz mono (Whisper) vía audio del stream DAT — no HFP.
          const streaming = waitForStreamReady(sessionId, STREAM_READY_TIMEOUT_MS);
          await addCameraToSession(sessionId, {
            startStream: true,
            resolution: 'low',
            frameRate: 24,
            videoCodec: 'hvc1',
            audioCodec: { sampleRate: 16000, numberOfChannels: 1 },
          });
          log('camera added (stream hvc1 low/24 + pcm16k)');
          try {
            await startCameraStream(sessionId);
          } catch {
            // startStream:true ya lo arrancó
          }
          await streaming;
          if (epoch !== this.cameraEpoch) {
            throw new Error('aborted');
          }
          this.streamReady = true;
          this.photoReady = false;
          log('stream ready');
          return;
        } catch (error) {
          lastError = errorMessage(error);
          if (lastError === 'aborted' || epoch !== this.cameraEpoch) {
            throw error instanceof Error ? error : new Error(lastError);
          }
          log('camera+stream attempt failed', attempt, lastError);
          await this.stripCamera(sessionId);
          await delay(400);
        }
      }
      throw new Error(
        lastError ||
          'No se pudo abrir el stream de las gafas. Abre las patillas y asegúrate de que Meta AI está activa.',
      );
    } finally {
      if (epoch === this.cameraEpoch) {
        this.suppressPhotoRecreate = false;
      }
    }
  }

  private async stripCamera(sessionId: string) {
    this.cancelPhotoWait();
    this.photoReady = false;
    this.streamReady = false;
    try {
      await stopCameraStream(sessionId);
    } catch {
      // ignore
    }
    try {
      await stopPhotoCapture(sessionId);
    } catch {
      // ignore
    }
    try {
      await removeCameraFromSession(sessionId);
    } catch {
      // ignore
    }
  }

  /** Arranca Photo y espera `started` (o falla si vuelve a `stopped`). */
  private async startPhotoChild(sessionId: string) {
    this.photoReady = false;
    this.bindPhotoListeners(sessionId);

    const ready = this.beginPhotoWait();
    await startPhotoCapture(sessionId);
    log('photo capture start requested');
    await ready;
    log('photo child started');
  }

  private bindPhotoListeners(sessionId: string) {
    this.capabilitySub?.remove();
    this.capabilityErrorSub?.remove();

    this.capabilitySub = addListener(
      'onExperimentalCapabilityStateChange',
      (payload: { sessionId: string; capability: string; state: string }) => {
        if (payload.sessionId !== sessionId || payload.capability !== 'photo') {
          return;
        }
        this.photoReady = payload.state === 'started' || payload.state === 'active';
        log('photo capability', payload.state);
        this.onPhotoState(payload.state);

        if (
          (payload.state === 'stopped' || payload.state === 'inactive') &&
          this.phase === 'ready' &&
          this.wantActive &&
          this.cameraMode === 'photo' &&
          !this.suppressPhotoRecreate &&
          !this.photoRestarting
        ) {
          this.photoRestarting = true;
          log('photo stopped while ready — recreating camera');
          void this.attachCameraAndPhoto(sessionId)
            .catch((error) => {
              const msg = errorMessage(error);
              if (msg !== 'aborted') {
                log('photo recreate failed', msg);
              }
            })
            .finally(() => {
              this.photoRestarting = false;
            });
        }
      },
    );

    this.capabilityErrorSub = addListener(
      'onExperimentalCapabilityError',
      (payload: { sessionId: string; capability: string; error: string; message: string }) => {
        if (payload.sessionId !== sessionId || payload.capability !== 'photo') {
          return;
        }
        log('photo capability error', payload.error, payload.message);
        this.failPhotoWait(new Error(payload.message || payload.error || 'Photo capability error'));
      },
    );
  }

  private beginPhotoWait(): Promise<void> {
    this.cancelPhotoWait();
    return new Promise<void>((resolve, reject) => {
      this.photoStartedWait = {
        resolve,
        reject,
        sawStarting: false,
        timer: setTimeout(() => {
          this.failPhotoWait(new Error(`Photo setup timeout (${PHOTO_READY_TIMEOUT_MS}ms)`));
        }, PHOTO_READY_TIMEOUT_MS),
      };
    });
  }

  private onPhotoState(state: string) {
    const wait = this.photoStartedWait;
    if (!wait) {
      return;
    }
    if (state === 'starting' || state === 'activating') {
      wait.sawStarting = true;
      return;
    }
    if (state === 'started' || state === 'active') {
      clearTimeout(wait.timer);
      this.photoStartedWait = null;
      wait.resolve();
      return;
    }
    if ((state === 'stopped' || state === 'inactive') && wait.sawStarting) {
      this.failPhotoWait(new Error('Photo setup failed: returned to stopped'));
    }
  }

  private failPhotoWait(error: Error) {
    const wait = this.photoStartedWait;
    if (!wait) {
      return;
    }
    clearTimeout(wait.timer);
    this.photoStartedWait = null;
    wait.reject(error);
  }

  private cancelPhotoWait() {
    if (!this.photoStartedWait) {
      return;
    }
    clearTimeout(this.photoStartedWait.timer);
    this.photoStartedWait = null;
  }

  private async restartPhoto(sessionId: string) {
    await this.attachCameraAndPhoto(sessionId);
  }

  private async disarm() {
    log('disarm', this.sessionId);
    this.phase = 'disarming';
    this.clearShortPressTimer();
    this.detachListeners();
    this.photoReady = false;
    await this.clearOrphans();
    this.sessionId = null;
    this.phase = 'idle';
  }

  private detachListeners() {
    this.cancelPhotoWait();
    this.inputSub?.remove();
    this.inputSub = null;
    this.capabilitySub?.remove();
    this.capabilitySub = null;
    this.capabilityErrorSub?.remove();
    this.capabilityErrorSub = null;
  }

  private async clearOrphans() {
    this.detachListeners();
    const ids = new Set<string>();
    if (this.sessionId) {
      ids.add(this.sessionId);
    }
    if (this.orphanSessionId) {
      ids.add(this.orphanSessionId);
    }
    this.sessionId = null;
    this.orphanSessionId = null;
    this.photoReady = false;
    for (const id of ids) {
      await teardownSession(id);
    }
  }

  private emitGesture(gesture: CaptureGesture) {
    if (gesture === 'shortPress') {
      this.clearShortPressTimer();
      this.shortPressTimer = setTimeout(() => {
        this.shortPressTimer = null;
        this.gestureListener?.('shortPress');
      }, SHORT_PRESS_DEBOUNCE_MS);
      return;
    }

    this.clearShortPressTimer();
    this.gestureListener?.(gesture);
  }

  private clearShortPressTimer() {
    if (this.shortPressTimer) {
      clearTimeout(this.shortPressTimer);
      this.shortPressTimer = null;
    }
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForSessionStarted(sessionId: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let sub: { remove: () => void } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (action: () => void) => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      sub?.remove();
      action();
    };

    sub = addListener(
      'onDeviceSessionStateChange',
      (payload: { sessionId: string; state: DeviceSessionState }) => {
        if (payload.sessionId !== sessionId) {
          return;
        }
        log('session state', payload.state);
        if (payload.state === 'started') {
          finish(() => resolve());
          return;
        }
        if (payload.state === 'stopped') {
          finish(() => reject(new Error(`Session stopped before ready (${sessionId})`)));
        }
      },
    );

    timer = setTimeout(() => {
      // startSession() a veces resuelve sin evento: no fallar duro, seguir.
      log('session started wait timeout — continuing');
      finish(() => resolve());
    }, timeoutMs);
  });
}

function waitForStreamReady(sessionId: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const subs: { remove: () => void }[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (action: () => void) => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      for (const sub of subs) {
        sub.remove();
      }
      action();
    };

    const stateSub = addListener(
      'onStreamStateChange',
      (payload: { sessionId: string; state: StreamState }) => {
        if (payload.sessionId !== sessionId) {
          return;
        }
        log('stream state', payload.state);
        if (payload.state === 'streaming' || payload.state === 'started') {
          finish(() => resolve());
        }
      },
    );
    if (stateSub) {
      subs.push(stateSub);
    }

    const frameSub = addListener('onVideoFrame', () => {
      // Cualquier frame confirma que el stream está vivo.
      finish(() => resolve());
    });
    if (frameSub) {
      subs.push(frameSub);
    }

    const errorSub = addListener(
      'onStreamError',
      (payload: { type?: string; sessionId?: string }) => {
        if (payload.sessionId && payload.sessionId !== sessionId) {
          return;
        }
        const type = payload.type ?? 'streamError';
        log('stream error', type);
        if (type === 'hingesClosed') {
          finish(() =>
            reject(new Error('Las patillas de las gafas están cerradas. Ábrelas e inténtalo de nuevo.')),
          );
          return;
        }
        if (type === 'deviceNotConnected' || type === 'permissionDenied') {
          finish(() => reject(new Error(`Stream de gafas no disponible (${type}).`)));
        }
      },
    );
    if (errorSub) {
      subs.push(errorSub);
    }

    timer = setTimeout(() => {
      finish(() =>
        reject(
          new Error(
            'El stream de las gafas no arrancó a tiempo. Abre las patillas y mira al coche.',
          ),
        ),
      );
    }, timeoutMs);
  });
}

async function safeStopSession(sessionId: string) {
  try {
    await stopSession(sessionId);
  } catch (error) {
    log('stopSession', sessionId, errorMessage(error));
  }
}

async function teardownSession(sessionId: string) {
  log('teardown', sessionId);
  try {
    await removeInputsFromSession(sessionId);
  } catch {
    // ignore
  }
  try {
    await stopPhotoCapture(sessionId);
  } catch {
    // ignore
  }
  try {
    await removeCameraFromSession(sessionId);
  } catch {
    // ignore
  }
  await safeStopSession(sessionId);
}
