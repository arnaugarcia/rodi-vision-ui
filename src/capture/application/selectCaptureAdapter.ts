import { type CapturePort } from '@/capture/domain/CapturePort';
import { type CaptureKind, type CaptureSource } from '@/capture/domain/types';

type SelectInput = {
  preferred: CaptureSource;
  kind: CaptureKind;
  phone: CapturePort;
  rayban: CapturePort;
};

/**
 * Elige adaptador: Ray-Ban si está preferido y soporta el tipo de captura; si no, teléfono.
 */
export function selectCaptureAdapter({ preferred, kind, phone, rayban }: SelectInput): CapturePort {
  if (preferred === 'rayban' && rayban.supports(kind)) {
    return rayban;
  }
  return phone;
}
