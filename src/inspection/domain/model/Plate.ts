/** Matrícula española normalizada (sin espacios), p. ej. `1234ABC`. */
export type PlateText = string;

/** Formato actual (2000+): 4 dígitos + 3 letras. */
const MODERN_PLATE = /(\d{4})\s*([A-Z]{3})/i;

/** Formato provincial antiguo: letras + 4 dígitos + letras. */
const LEGACY_PLATE = /([A-Z]{1,2})\s*(\d{4})\s*([A-Z]{1,2})/i;

export function normalizePlate(raw: string): PlateText {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Extrae la matrícula más plausible del texto OCR.
 * Prioriza el formato moderno español; tolera ruido (E, ESP, saltos de línea).
 */
export function extractPlateFromOcrText(text: string): PlateText | null {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (!compact) {
    return null;
  }

  const modern = compact.match(MODERN_PLATE);
  if (modern) {
    return normalizePlate(`${modern[1]}${modern[2]}`);
  }

  const legacy = compact.match(LEGACY_PLATE);
  if (legacy) {
    return normalizePlate(`${legacy[1]}${legacy[2]}${legacy[3]}`);
  }

  // OCR a veces concatena todo: "E1234ABCESP" → buscar patrón dentro.
  const collapsed = normalizePlate(compact);
  const modernInside = collapsed.match(/(\d{4}[A-Z]{3})/);
  if (modernInside) {
    return modernInside[1];
  }

  const legacyInside = collapsed.match(/([A-Z]{1,2}\d{4}[A-Z]{1,2})/);
  if (legacyInside && legacyInside[1].length >= 6 && legacyInside[1].length <= 8) {
    return legacyInside[1];
  }

  return null;
}

export function isPlausiblePlate(plate: string): boolean {
  const value = normalizePlate(plate);
  return (
    /^\d{4}[A-Z]{3}$/i.test(value) ||
    (/^[A-Z]{1,2}\d{4}[A-Z]{1,2}$/i.test(value) && value.length >= 6 && value.length <= 8)
  );
}
