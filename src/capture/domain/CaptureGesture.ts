/** Gestos del botón de captura físico de las Ray-Ban Meta (DAT Inputs). */
export type CaptureGesture = 'shortPress' | 'hold' | 'doublePress';

export type StepCaptureHandler = {
  /** Identificador estable del paso activo (p. ej. matricula, danos, flanco-fl). */
  stepId: string;
  onGesture: (gesture: CaptureGesture) => void | Promise<void>;
};
