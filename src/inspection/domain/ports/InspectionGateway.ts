import { type MediaFile } from '@/inspection/domain/model/MediaFile';
import {
  type InspectionReport,
  type ReportAccepted,
  type ReportId,
} from '@/inspection/domain/model/Report';
import { type TyreAnalysisResult } from '@/inspection/domain/model/Tyre';
import { type TyreId, type Vehicle, type VehicleId } from '@/inspection/domain/model/Vehicle';

/**
 * Puerto de salida (driven): el núcleo habla de inspección, no de HTTP/OpenAPI.
 */
export interface InspectionGateway {
  health(): Promise<boolean>;

  /** Registra el vehículo por matrícula (OCR local). No sube la foto. */
  registerVehicle(input: { plate: string }): Promise<Vehicle>;

  getVehicle(vehicleId: VehicleId): Promise<Vehicle>;

  analyzeTyre(input: {
    vehicleId: VehicleId;
    tyreId: TyreId;
    sidewallPhoto: MediaFile;
  }): Promise<TyreAnalysisResult>;

  listTyres(vehicleId: VehicleId): Promise<TyreAnalysisResult[]>;

  /**
   * Sube el vídeo 360. Con `generateReport: false` solo analiza (Whisper/findings);
   * el PDF se pide luego con `generateWalkaroundReport`.
   */
  submitWalkaroundVideo(input: {
    vehicleId: VehicleId;
    video: MediaFile;
    emailTo?: string;
    generateReport?: boolean;
  }): Promise<ReportAccepted>;

  /** Genera PDF + email cuando `canGenerateReport` es true. */
  generateWalkaroundReport(input: {
    vehicleId: VehicleId;
    reportId: ReportId;
    emailTo?: string;
  }): Promise<ReportAccepted>;

  getReport(vehicleId: VehicleId, reportId: ReportId): Promise<InspectionReport>;
}
