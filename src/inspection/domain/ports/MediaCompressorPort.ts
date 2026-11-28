/**
 * Comprime capturas locales antes de subirlas (< MAX_UPLOAD_BYTES).
 */
export interface MediaCompressorPort {
  compressImage(uri: string): Promise<string>;
  compressVideo(uri: string): Promise<string>;
}
