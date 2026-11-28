/**
 * Guía hablada del informe. El audio se sintetiza en el teléfono;
 * iOS puede enrutarlo a las Ray-Ban por Bluetooth A2DP.
 */
export interface VoiceGuidePort {
  speak(text: string): Promise<void>;
  stop(): Promise<void>;
}
