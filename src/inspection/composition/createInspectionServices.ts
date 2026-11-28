import { OpenApiInspectionGateway } from '@/inspection/adapters/http/OpenApiInspectionGateway';
import { ExpoMediaCompressor } from '@/inspection/adapters/media/ExpoMediaCompressor';
import { ExpoTextExtractorPlateOcr } from '@/inspection/adapters/ocr/ExpoTextExtractorPlateOcr';
import { AnalyzeSidewall } from '@/inspection/application/AnalyzeSidewall';
import { RecognizePlate } from '@/inspection/application/RecognizePlate';
import { RegisterVehicle } from '@/inspection/application/RegisterVehicle';
import { SubmitWalkaroundReport } from '@/inspection/application/SubmitWalkaroundReport';
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';
import { type MediaCompressorPort } from '@/inspection/domain/ports/MediaCompressorPort';
import { type PlateOcrPort } from '@/inspection/domain/ports/PlateOcrPort';

export type InspectionServices = {
  gateway: InspectionGateway;
  plateOcr: PlateOcrPort;
  mediaCompressor: MediaCompressorPort;
  recognizePlate: RecognizePlate;
  registerVehicle: RegisterVehicle;
  analyzeSidewall: AnalyzeSidewall;
  submitWalkaroundReport: SubmitWalkaroundReport;
};

/** Composition root del bounded context Inspection. */
export function createInspectionServices(
  gateway: InspectionGateway = new OpenApiInspectionGateway(),
  plateOcr: PlateOcrPort = new ExpoTextExtractorPlateOcr(),
  mediaCompressor: MediaCompressorPort = new ExpoMediaCompressor(),
): InspectionServices {
  return {
    gateway,
    plateOcr,
    mediaCompressor,
    recognizePlate: new RecognizePlate(plateOcr),
    registerVehicle: new RegisterVehicle(gateway),
    analyzeSidewall: new AnalyzeSidewall(gateway, mediaCompressor),
    submitWalkaroundReport: new SubmitWalkaroundReport(gateway, mediaCompressor),
  };
}

let singleton: InspectionServices | null = null;

export function getInspectionServices(): InspectionServices {
  if (!singleton) {
    singleton = createInspectionServices();
  }
  return singleton;
}
