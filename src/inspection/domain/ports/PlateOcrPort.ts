import { type PlateText } from '@/inspection/domain/model/Plate';

/**
 * Puerto de OCR on-device: lee texto de una imagen local sin subirla.
 */
export interface PlateOcrPort {
  isAvailable(): boolean;
  recognizePlate(imageUri: string): Promise<PlateText>;
}
