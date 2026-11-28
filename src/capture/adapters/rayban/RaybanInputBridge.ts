import { RaybanSessionActor } from '@/capture/adapters/rayban/RaybanSessionActor';
import { type StepCaptureRegistry } from '@/capture/application/StepCaptureRegistry';

/**
 * Fachada: mediador de pasos ↔ actor de sesión Ray-Ban.
 * La FSM vive en RaybanSessionActor; aquí solo se cablea el deseo activo.
 */
export class RaybanInputBridge {
  private unsubscribeActive: (() => void) | null = null;
  private readonly session: RaybanSessionActor;

  constructor(
    private readonly registry: StepCaptureRegistry,
    session: RaybanSessionActor = new RaybanSessionActor(),
  ) {
    this.session = session;
  }

  start() {
    if (this.unsubscribeActive) {
      return;
    }

    this.session.start((gesture) => {
      void this.registry.dispatch(gesture);
    });

    this.unsubscribeActive = this.registry.onActiveChange((active) => {
      this.session.setDesiredActive(active);
    });
  }

  async stop() {
    this.unsubscribeActive?.();
    this.unsubscribeActive = null;
    await this.session.stop();
  }

  getSessionId() {
    return this.session.getSessionId();
  }

  async ensureArmedSession(): Promise<string> {
    return this.session.ensureReadySession();
  }

  async ensureStreamSession(): Promise<string> {
    return this.session.ensureStreamSession();
  }

  async restorePhotoMode(): Promise<void> {
    await this.session.restorePhotoMode();
  }
}
