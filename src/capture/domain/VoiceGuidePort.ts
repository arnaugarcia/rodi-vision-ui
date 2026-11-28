/**
 * Guía hablada del informe (ElevenLabs Alma o fallback expo-speech).
 * El audio se reproduce en el teléfono; iOS lo enruta a las Ray-Ban por A2DP
 * cuando están emparejadas como dispositivo de audio Bluetooth.
 */
export interface VoiceGuidePort {
  speak(text: string): Promise<void>;
  stop(): Promise<void>;
}
