import { recordOutboundMedia } from '@/debug/outboundMedia';
import { imageMedia } from '@/inspection/domain/model/MediaFile';
import { type TyreAnalysisResult } from '@/inspection/domain/model/Tyre';
import { type TyreId, type VehicleId } from '@/inspection/domain/model/Vehicle';
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';
import { type MediaCompressorPort } from '@/inspection/domain/ports/MediaCompressorPort';

export class AnalyzeSidewall {
  constructor(
    private readonly gateway: InspectionGateway,
    private readonly compressor: MediaCompressorPort,
  ) {}

  async execute(input: {
    vehicleId: VehicleId;
    tyreId: TyreId;
    photoUri: string;
  }): Promise<TyreAnalysisResult> {
    const compressedUri = await this.compressor.compressImage(input.photoUri);
    const photo = imageMedia(compressedUri, 'flanco.jpg');
    recordOutboundMedia({
      label: `Flanco ${input.tyreId}`,
      kind: 'image',
      uri: photo.uri,
      mimeType: photo.mimeType,
    });
    return this.gateway.analyzeTyre({
      vehicleId: input.vehicleId,
      tyreId: input.tyreId,
      sidewallPhoto: photo,
    });
  }
}
