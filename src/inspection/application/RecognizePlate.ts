import { type PlateText } from '@/inspection/domain/model/Plate';
import { type PlateOcrPort } from '@/inspection/domain/ports/PlateOcrPort';

export class RecognizePlate {
  constructor(private readonly ocr: PlateOcrPort) {}

  execute(imageUri: string): Promise<PlateText> {
    return this.ocr.recognizePlate(imageUri);
  }
}
