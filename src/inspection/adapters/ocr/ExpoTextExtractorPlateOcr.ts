import { requireOptionalNativeModule } from 'expo-modules-core';

import { extractPlateFromOcrText, normalizePlate } from '@/inspection/domain/model/Plate';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { normalizeFileUri } from '@/inspection/domain/model/MediaFile';
import { type PlateOcrPort } from '@/inspection/domain/ports/PlateOcrPort';

type NativeTextExtractor = {
  isSupported?: boolean;
  extractTextFromImage: (uri: string) => Promise<string[]>;
};

/**
 * Carga opcional: si el binario no tiene el módulo (falta rebuild), no tumba el JS bundle.
 */
function getNativeModule(): NativeTextExtractor | null {
  return requireOptionalNativeModule<NativeTextExtractor>('ExpoTextExtractor');
}

/**
 * Adaptador: Apple Vision (iOS) / ML Kit (Android) vía ExpoTextExtractor.
 */
export class ExpoTextExtractorPlateOcr implements PlateOcrPort {
  isAvailable() {
    const native = getNativeModule();
    return Boolean(native?.extractTextFromImage);
  }

  async recognizePlate(imageUri: string): Promise<string> {
    const native = getNativeModule();
    if (!native?.extractTextFromImage) {
      throw new InspectionError(
        'Falta el módulo OCR nativo. Recompila la app con `npx expo run:ios`.',
        'UNAVAILABLE',
      );
    }

    const uri = normalizeFileUri(imageUri);
    let lines: string[];
    try {
      lines = await native.extractTextFromImage(uri);
    } catch (error) {
      throw new InspectionError(
        'No se ha podido leer el texto de la foto.',
        'UNEXPECTED',
        undefined,
        error,
      );
    }

    if (__DEV__) {
      console.warn('[PlateOCR] uri', uri);
      console.warn('[PlateOCR] lines', lines);
    }

    const joined = (lines ?? []).join('\n');
    const plate = extractPlateFromOcrText(joined);
    if (plate) {
      return plate;
    }

    for (const line of lines ?? []) {
      const candidate = normalizePlate(line);
      if (candidate.length >= 6 && candidate.length <= 8) {
        return candidate;
      }
    }

    throw new InspectionError(
      'No se ha podido reconocer la matrícula. Escríbela a mano o repite la foto.',
      'VALIDATION',
    );
  }
}
