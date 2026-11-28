/** Archivo local (URI de React Native) listo para subir. */
export type MediaFile = {
  uri: string;
  name: string;
  mimeType: string;
};

/** RN/iOS: FormData necesita `file://` (las capturas DAT a veces vienen como path absoluto). */
export function normalizeFileUri(uri: string): string {
  const trimmed = uri.trim();
  if (!trimmed) {
    return trimmed;
  }
  if (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://') ||
    trimmed.startsWith('assets-library://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return `file://${trimmed}`;
}

export function imageMedia(uri: string, name = 'photo.jpg'): MediaFile {
  const normalized = normalizeFileUri(uri);
  const lower = normalized.toLowerCase();
  const mimeType = lower.includes('.png')
    ? 'image/png'
    : lower.includes('.heic') || lower.includes('.heif')
      ? 'image/heic'
      : 'image/jpeg';
  return { uri: normalized, name, mimeType };
}

export function videoMedia(uri: string, name = 'video.mp4'): MediaFile {
  const normalized = normalizeFileUri(uri);
  const lower = normalized.toLowerCase();
  const mimeType = lower.includes('.mov')
    ? 'video/quicktime'
    : lower.includes('.webm')
      ? 'video/webm'
      : lower.includes('.m4v')
        ? 'video/x-m4v'
        : 'video/mp4';
  return { uri: normalized, name, mimeType };
}
