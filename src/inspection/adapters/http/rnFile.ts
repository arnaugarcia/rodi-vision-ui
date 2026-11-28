import { File } from 'expo-file-system';

import { type MediaFile, normalizeFileUri } from '@/inspection/domain/model/MediaFile';

/**
 * Expo winter `fetch` no admite el FormData de RN (`{ uri, name, type }`).
 * Hay que pasar un Blob / objeto con `bytes()` — p. ej. `File` de expo-file-system.
 * @see https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/#uploading-files-using-expofetch
 */
export function toUploadBlob(file: MediaFile): Blob {
  const uri = normalizeFileUri(file.uri);
  const expoFile = new File(uri);
  return {
    name: file.name,
    type: file.mimeType,
    bytes: () => expoFile.bytes(),
  } as unknown as Blob;
}
