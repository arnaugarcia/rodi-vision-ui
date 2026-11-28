import { compress, compressImage, getMetadata } from 'expo-image-and-video-compressor';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { MAX_UPLOAD_BYTES } from '@/inspection/domain/mediaLimits';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { normalizeFileUri } from '@/inspection/domain/model/MediaFile';
import { type MediaCompressorPort } from '@/inspection/domain/ports/MediaCompressorPort';

function fileSizeBytes(uri: string): number {
  const file = new File(normalizeFileUri(uri));
  return typeof file.size === 'number' ? file.size : 0;
}

/**
 * Comprime imagen/vídeo on-device hasta quedar por debajo de MAX_UPLOAD_BYTES.
 */
export class ExpoMediaCompressor implements MediaCompressorPort {
  async compressImage(uri: string): Promise<string> {
    const source = normalizeFileUri(uri);
    // Ray-Ban HQ puede ser HEIC con nombre `.jpg`. La API exige JPEG real.
    const jpegSource = await ensureJpeg(source);
    const initial = fileSizeBytes(jpegSource);
    if (initial > 0 && initial <= MAX_UPLOAD_BYTES) {
      return jpegSource;
    }

    const widths = [960, 720, 640, 480, 360, 240, 180, 120];
    const qualities = [0.55, 0.4, 0.28, 0.18, 0.12, 0.08, 0.05];

    let bestUri = jpegSource;
    let bestSize = initial > 0 ? initial : Number.POSITIVE_INFINITY;

    for (const width of widths) {
      for (const quality of qualities) {
        const context = ImageManipulator.manipulate(jpegSource, { maxWidth: width });
        context.resize({ width });
        const rendered = await context.renderAsync();
        const saved = await rendered.saveAsync({
          compress: quality,
          format: SaveFormat.JPEG,
        });
        const size = fileSizeBytes(saved.uri);
        if (__DEV__) {
          console.warn('[MediaCompress] image', width, quality, size);
        }
        if (size > 0 && size < bestSize) {
          bestSize = size;
          bestUri = saved.uri;
        }
        if (size > 0 && size <= MAX_UPLOAD_BYTES) {
          return saved.uri;
        }
      }
    }

    // Fallback del paquete nativo (a veces reduce más el JPEG).
    try {
      const nativeUri = await compressImage(bestUri, {
        maxWidth: 160,
        maxHeight: 160,
        quality: 0.05,
        output: 'jpg',
      });
      const size = fileSizeBytes(nativeUri);
      if (size > 0 && size <= MAX_UPLOAD_BYTES) {
        return normalizeFileUri(nativeUri);
      }
      if (size > 0 && size < bestSize) {
        bestUri = nativeUri;
        bestSize = size;
      }
    } catch {
      // Seguimos con el mejor JPEG local.
    }

    if (bestSize <= MAX_UPLOAD_BYTES) {
      return normalizeFileUri(bestUri);
    }

    throw new InspectionError(
      `La foto sigue pesando ${formatBytes(bestSize)} (máx. ${formatBytes(MAX_UPLOAD_BYTES)}). Acerca menos o repite con menos luz.`,
      'VALIDATION',
    );
  }

  async compressVideo(uri: string): Promise<string> {
    const source = normalizeFileUri(uri);
    const initial = fileSizeBytes(source);
    if (initial > 0 && initial <= MAX_UPLOAD_BYTES) {
      return source;
    }

    let meta: { duration?: number; size?: number } = {};
    try {
      meta = await getMetadata(source);
    } catch {
      meta = { size: initial };
    }

    const durationSec = Math.max(1, meta.duration ?? 8);
    // Objetivo con margen de contenedor/audio (~70 % del techo).
    const targetBitsPerSec = Math.floor((MAX_UPLOAD_BYTES * 8 * 0.7) / durationSec);
    // Cap razonable para inspección (no hace falta saturarlo al techo).
    const inspectionCap = 2_500_000;
    const baseBitrate = Math.min(inspectionCap, Math.max(250_000, targetBitsPerSec));

    const attempts: { maxSize: number; bitrate: number; codec: 'hevc' | 'h264' }[] = [
      { maxSize: 720, bitrate: baseBitrate, codec: 'h264' },
      { maxSize: 540, bitrate: Math.floor(baseBitrate * 0.7), codec: 'h264' },
      { maxSize: 480, bitrate: Math.floor(baseBitrate * 0.5), codec: 'h264' },
      { maxSize: 360, bitrate: Math.floor(baseBitrate * 0.35), codec: 'h264' },
      { maxSize: 240, bitrate: Math.floor(baseBitrate * 0.2), codec: 'h264' },
    ];

    let bestUri = source;
    let bestSize = initial > 0 ? initial : Number.POSITIVE_INFINITY;

    for (const attempt of attempts) {
      try {
        const out = await compress(source, {
          maxSize: attempt.maxSize,
          bitrate: attempt.bitrate,
          codec: attempt.codec,
          speed: 'balanced',
          minimumFileSizeForCompress: 0,
        });
        const size = fileSizeBytes(out);
        if (__DEV__) {
          console.warn('[MediaCompress] video', attempt, size);
        }
        if (size > 0 && size < bestSize) {
          bestSize = size;
          bestUri = out;
        }
        if (size > 0 && size <= MAX_UPLOAD_BYTES) {
          return normalizeFileUri(out);
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('[MediaCompress] video attempt failed', attempt, error);
        }
      }
    }

    if (bestSize <= MAX_UPLOAD_BYTES) {
      return normalizeFileUri(bestUri);
    }

    throw new InspectionError(
      `El vídeo sigue pesando ${formatBytes(bestSize)} (máx. ${formatBytes(MAX_UPLOAD_BYTES)}). Haz una vuelta más corta (pocos segundos).`,
      'VALIDATION',
    );
  }
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.ceil(bytes / 1024)} KB`;
}

async function isJpegFile(uri: string): Promise<boolean> {
  try {
    const bytes = await new File(normalizeFileUri(uri)).bytes();
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  } catch {
    return false;
  }
}

/** Re-encode a JPEG real (las gafas Meta a menudo entregan HEIC con extensión `.jpg`). */
async function ensureJpeg(uri: string): Promise<string> {
  if (await isJpegFile(uri)) {
    return uri;
  }
  if (__DEV__) {
    console.warn('[MediaCompress] re-encode non-JPEG → JPEG', uri);
  }
  const context = ImageManipulator.manipulate(uri, { maxWidth: 2048 });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    compress: 0.92,
    format: SaveFormat.JPEG,
  });
  return normalizeFileUri(saved.uri);
}
