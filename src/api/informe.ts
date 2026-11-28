import { type TirePhotos } from '@/state/informe';
import { TIRES } from '@/tires';

export type SubmitInformeInput = {
  email: string;
  plateUri: string | null;
  damageVideoUri: string | null;
  tirePhotos: TirePhotos;
};

export type SubmitInformeResult = {
  id?: string;
};

type UploadFile = {
  uri: string;
  name: string;
  type: string;
};

function fileFromUri(uri: string, name: string, type: string): UploadFile {
  return { uri, name, type };
}

function guessImageType(uri: string) {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) {
    return 'image/png';
  }
  if (lower.includes('.heic') || lower.includes('.heif')) {
    return 'image/heic';
  }
  return 'image/jpeg';
}

function guessVideoType(uri: string) {
  const lower = uri.toLowerCase();
  if (lower.includes('.mov')) {
    return 'video/quicktime';
  }
  return 'video/mp4';
}

/**
 * Envía el informe al backend. El servidor es quien manda el email al cliente.
 * Configura `EXPO_PUBLIC_API_URL` (p. ej. https://api.ejemplo.com).
 */
export async function submitInforme(input: SubmitInformeInput): Promise<SubmitInformeResult> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!baseUrl) {
    throw new Error('API_URL_MISSING');
  }

  const form = new FormData();
  form.append('email', input.email.trim());

  if (input.plateUri) {
    form.append(
      'plate',
      fileFromUri(input.plateUri, 'matricula.jpg', guessImageType(input.plateUri)) as unknown as Blob,
    );
  }

  if (input.damageVideoUri) {
    form.append(
      'damageVideo',
      fileFromUri(
        input.damageVideoUri,
        'danos-360.mp4',
        guessVideoType(input.damageVideoUri),
      ) as unknown as Blob,
    );
  }

  for (const tire of TIRES) {
    const uri = input.tirePhotos[tire.id];
    if (!uri) {
      continue;
    }
    form.append(
      `tire_${tire.id}`,
      fileFromUri(uri, `flanco-${tire.id}.jpg`, guessImageType(uri)) as unknown as Blob,
    );
  }

  const response = await fetch(`${baseUrl}/informes`, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return (await response.json()) as SubmitInformeResult;
  }

  return {};
}
