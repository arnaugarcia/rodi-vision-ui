import { type MediaFile } from '@/inspection/domain/model/MediaFile';
import {
  type InspectionReport,
  type ReportAccepted,
  type ReportId,
} from '@/inspection/domain/model/Report';
import { type TyreAnalysisResult } from '@/inspection/domain/model/Tyre';
import {
  type TyreId,
  type Vehicle,
  type VehicleId,
  type VehicleListItem,
} from '@/inspection/domain/model/Vehicle';

/**
 * Puerto de salida (driven): el núcleo habla de inspección, no de HTTP/OpenAPI.
 */
export interface InspectionGateway {
  health(): Promise<boolean>;

  /** Registra el vehículo por matrícula (OCR local). No sube la foto. */
  registerVehicle(input: { plate: string }): Promise<Vehicle>;

  /** Lista vehículos registrados (más recientes primero). */
  listVehicles(): Promise<VehicleListItem[]>;

  getVehicle(vehicleId: VehicleId): Promise<Vehicle>;

  /** Borra vehículo + neumáticos + informes asociados. */
  deleteVehicle(vehicleId: VehicleId): Promise<void>;

  analyzeTyre(input: {
    vehicleId: VehicleId;
    tyreId: TyreId;
    sidewallPhoto: MediaFile;
  }): Promise<TyreAnalysisResult>;

  listTyres(vehicleId: VehicleId): Promise<TyreAnalysisResult[]>;

  /**
   * Sube el vídeo 360: siempre analiza solo (Whisper/findings).
   * El PDF se pide luego con `generateWalkaroundReport` cuando `canGenerateReport`.
   */
  submitWalkaroundVideo(input: {
    vehicleId: VehicleId;
    video: MediaFile;
    emailTo?: string;
  }): Promise<ReportAccepted>;

  /** Genera PDF + email cuando `canGenerateReport` es true. */
  generateWalkaroundReport(input: {
    vehicleId: VehicleId;
    reportId: ReportId;
    emailTo?: string;
  }): Promise<ReportAccepted>;

  getReport(vehicleId: VehicleId, reportId: ReportId): Promise<InspectionReport>;
}
