import { FetchError, ResponseError } from '@/inspection/adapters/http/generated';
import { InspectionError } from '@/inspection/domain/model/InspectionError';

function localizeDetail(detail: string): string {
  const lower = detail.toLowerCase();
  if (lower.includes('could not read a plate')) {
    return 'No se ha podido leer la matrícula. Acerca más la foto o vuelve a intentarlo.';
  }
  if (lower.includes('vehicle not found') || lower.includes('not found')) {
    return 'No se ha encontrado el vehículo o el recurso en el servidor.';
  }
  if (lower.includes('failed to parse') && lower.includes('form')) {
    return 'El servidor no ha podido leer el fichero subido. Vuelve a capturar e inténtalo de nuevo.';
  }
  if (lower.includes('not a valid image') || lower.includes('invalid image')) {
    return 'La foto no es un JPEG válido (p. ej. HEIC de las gafas). Vuelve a capturar e inténtalo de nuevo.';
  }
  return detail;
}

async function detailFromResponse(response: Response): Promise<string | null> {
  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await response.clone().json()) as Record<string, unknown>;
      if (typeof body.detail === 'string') {
        return localizeDetail(body.detail);
      }
      if (Array.isArray(body.detail) && body.detail[0] && typeof body.detail[0] === 'object') {
        const first = body.detail[0] as { msg?: string };
        if (first.msg) {
          return localizeDetail(first.msg);
        }
      }
      if (typeof body.message === 'string') {
        return localizeDetail(body.message);
      }
    }
    const text = (await response.clone().text()).trim();
    return text ? localizeDetail(text) : null;
  } catch {
    return null;
  }
}

export async function mapHttpError(error: unknown): Promise<InspectionError> {
  if (error instanceof InspectionError) {
    return error;
  }

  if (error instanceof ResponseError) {
    const status = error.response.status;
    const detail = (await detailFromResponse(error.response)) ?? error.message;
    const code =
      status === 404
        ? 'NOT_FOUND'
        : status === 400 || status === 422
          ? 'VALIDATION'
          : status === 503
            ? 'UNAVAILABLE'
            : 'UNEXPECTED';
    return new InspectionError(detail || `HTTP ${status}`, code, status, error);
  }

  if (error instanceof FetchError) {
    return new InspectionError(
      error.cause?.message || error.message || 'Error de red',
      'NETWORK',
      undefined,
      error,
    );
  }

  if (error instanceof Error) {
    return new InspectionError(error.message, 'NETWORK', undefined, error);
  }

  return new InspectionError('Error desconocido de inspección', 'UNEXPECTED', undefined, error);
}
