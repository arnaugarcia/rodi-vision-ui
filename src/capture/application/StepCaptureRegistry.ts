import { type CaptureGesture, type StepCaptureHandler } from '@/capture/domain/CaptureGesture';

/**
 * Registro del paso activo: el adaptador Ray-Ban despacha gestos del botón aquí.
 * Solo notifica arm/disarm cuando pasa de inactivo↔activo (no al cambiar de paso).
 */
export class StepCaptureRegistry {
  private handler: StepCaptureHandler | null = null;
  private listeners = new Set<(active: boolean) => void>();

  get active() {
    return this.handler;
  }

  setActive(handler: StepCaptureHandler | null) {
    const wasActive = this.handler != null;
    this.handler = handler;
    const isActive = handler != null;
    if (wasActive === isActive) {
      return;
    }
    for (const listener of this.listeners) {
      listener(isActive);
    }
  }

  onActiveChange(listener: (active: boolean) => void) {
    this.listeners.add(listener);
    listener(this.handler != null);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async dispatch(gesture: CaptureGesture) {
    const current = this.handler;
    if (!current) {
      return;
    }
    await current.onGesture(gesture);
  }
}
