import { type MissingField } from '@/inspection/domain/model/Tyre';

const LABELS: Record<MissingField, string> = {
  width: 'ancho',
  aspectRatio: 'perfil',
  construction: 'construcción (R)',
  rimDiameter: 'diámetro de llanta',
};

export function labelMissingFields(missing: MissingField[]): string {
  if (missing.length === 0) {
    return '';
  }
  const parts = missing.map((field) => LABELS[field] ?? field);
  if (parts.length === 1) {
    return parts[0];
  }
  if (parts.length === 2) {
    return `${parts[0]} y ${parts[1]}`;
  }
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}
