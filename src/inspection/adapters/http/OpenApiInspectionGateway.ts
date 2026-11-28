import {
  createGeneratedClients,
  type GeneratedClients,
} from '@/inspection/adapters/http/createGeneratedClients';
import { mapHttpError } from '@/inspection/adapters/http/httpErrors';
import {
  mapAnalyzeResponse,
  mapRegisterVehicle,
  mapReportAccepted,
  mapReportStatus,
  mapTyreRecord,
  mapVehicleListItem,
  mapVehicleRecord,
} from '@/inspection/adapters/http/mappers';
import { placeholderPlateUploadBlob } from '@/inspection/adapters/http/placeholderUpload';
import { toUploadBlob } from '@/inspection/adapters/http/rnFile';
import {
  ResponseError,
  type AnalyzeResponse,
} from '@/inspection/adapters/http/generated';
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
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';

/**
 * Adaptador HTTP: traduce el puerto de dominio al cliente OpenAPI generado.
 */
export class OpenApiInspectionGateway implements InspectionGateway {
  constructor(private readonly clients: GeneratedClients = createGeneratedClients()) {}

  async health(): Promise<boolean> {
    try {
      const result = await this.clients.health.healthApiHealthGet();
      return result?.status === 'ok';
    } catch {
      return false;
    }
  }

  async registerVehicle(input: { plate: string }): Promise<Vehicle> {
    try {
      if (__DEV__) {
        console.warn('[InspectionAPI] registerVehicle plate', input.plate);
      }
      // La API exige `file`; con `plate` no hace OCR remoto. Placeholder 1×1, sin la foto real.
      const dto = await this.clients.vehicles.registerVehicleApiVehiclesPost({
        file: placeholderPlateUploadBlob(),
        plate: input.plate,
      });
      return mapRegisterVehicle(dto);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async listVehicles(): Promise<VehicleListItem[]> {
    try {
      const list = await this.clients.vehicles.listVehiclesApiVehiclesGet({});
      return (list ?? []).map(mapVehicleListItem);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async getVehicle(vehicleId: VehicleId): Promise<Vehicle> {
    try {
      const dto = await this.clients.vehicles.getVehicleApiVehiclesVehicleIdGet({ vehicleId });
      return mapVehicleRecord(dto);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async deleteVehicle(vehicleId: VehicleId): Promise<void> {
    try {
      await this.clients.vehicles.deleteVehicleApiVehiclesVehicleIdDelete({ vehicleId });
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async analyzeTyre(input: {
    vehicleId: VehicleId;
    tyreId: TyreId;
    sidewallPhoto: MediaFile;
  }): Promise<TyreAnalysisResult> {
    try {
      if (__DEV__) {
        console.warn('[InspectionAPI] analyzeTyre file', input.sidewallPhoto.uri);
      }
      const raw = await this.clients.tyres.analyzeTyreApiVehiclesVehicleIdTyresAnalyzePostRaw({
        vehicleId: input.vehicleId,
        tyreId: input.tyreId,
        file: toUploadBlob(input.sidewallPhoto),
      });
      const status = raw.raw.status;
      if (status !== 200 && status !== 202) {
        throw new ResponseError(raw.raw, 'Analyze tyre failed');
      }
      const dto = (await raw.value()) as AnalyzeResponse;
      const complete = status === 200 && (dto.missing?.length ?? 0) === 0;
      return mapAnalyzeResponse(dto, complete);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async listTyres(vehicleId: VehicleId): Promise<TyreAnalysisResult[]> {
    try {
      const list = await this.clients.tyres.listVehicleTyresApiVehiclesVehicleIdTyresGet({
        vehicleId,
      });
      return (list ?? []).map(mapTyreRecord);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async submitWalkaroundVideo(input: {
    vehicleId: VehicleId;
    video: MediaFile;
    emailTo?: string;
  }): Promise<ReportAccepted> {
    try {
      if (__DEV__) {
        console.warn('[InspectionAPI] submitWalkaroundVideo (analyze-only)', input.video.uri);
      }
      const dto = await this.clients.reports.createVideoReportApiVehiclesVehicleIdReportsVideoPost({
        vehicleId: input.vehicleId,
        file: toUploadBlob(input.video),
        emailTo: input.emailTo ?? undefined,
      });
      return mapReportAccepted(dto);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async generateWalkaroundReport(input: {
    vehicleId: VehicleId;
    reportId: ReportId;
    emailTo?: string;
  }): Promise<ReportAccepted> {
    try {
      if (__DEV__) {
        console.warn(
          '[InspectionAPI] generateWalkaroundReport',
          input.reportId,
          'emailTo=',
          input.emailTo ?? '(default)',
        );
      }
      const dto = await this.clients.reports.generateReportApiVehiclesVehicleIdReportsReportIdPost({
        vehicleId: input.vehicleId,
        reportId: input.reportId,
        emailTo: input.emailTo ?? undefined,
      });
      return mapReportAccepted(dto);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }

  async getReport(vehicleId: VehicleId, reportId: ReportId): Promise<InspectionReport> {
    try {
      const dto = await this.clients.reports.getReportApiVehiclesVehicleIdReportsReportIdGet({
        vehicleId,
        reportId,
      });
      return mapReportStatus(dto);
    } catch (error) {
      throw await mapHttpError(error);
    }
  }
}
