import {
  type AnalyzeResponse as AnalyzeResponseDto,
  type FindingDto,
  type RegisterVehicleResponse as RegisterVehicleResponseDto,
  type ReportAcceptedResponse as ReportAcceptedResponseDto,
  type ReportStatusResponse as ReportStatusResponseDto,
  type TyreAnalysisDto,
  type TyrePosition as GeneratedTyrePosition,
  type TyreRecordResponse as TyreRecordResponseDto,
  type VehicleDto,
  type VehicleRecordResponse as VehicleRecordResponseDto,
  type VehicleTireSlotDto,
} from '@/inspection/adapters/http/generated';
import { type Finding, type InspectionReport, type ReportAccepted } from '@/inspection/domain/model/Report';
import { type TyrePosition } from '@/inspection/domain/model/TireSlot';
import {
  type MissingField,
  type TyreAnalysis,
  type TyreAnalysisResult,
} from '@/inspection/domain/model/Tyre';
import {
  type Vehicle,
  type VehicleListItem,
  type VehicleTireStub,
} from '@/inspection/domain/model/Vehicle';

function asPosition(value: GeneratedTyrePosition | string): TyrePosition {
  return value as TyrePosition;
}

function mapTireStubs(tires: VehicleTireSlotDto[] | undefined): VehicleTireStub[] {
  if (!tires?.length) {
    return [];
  }
  return tires
    .map((item) => {
      if (!item?.tyreId || !item.position) {
        return null;
      }
      return { tyreId: item.tyreId, position: asPosition(item.position) };
    })
    .filter((item): item is VehicleTireStub => item != null);
}

function mapVehiclePayload(id: string, vehicle: VehicleDto): Vehicle {
  return {
    id,
    plate: vehicle.plate ?? null,
    brand: vehicle.brand ?? null,
    model: vehicle.model ?? null,
    vin: vehicle.vin ?? null,
    country: vehicle.country ?? null,
    tech: vehicle as unknown as Record<string, unknown>,
    tires: mapTireStubs(vehicle.tires),
  };
}

export function mapRegisterVehicle(dto: RegisterVehicleResponseDto): Vehicle {
  return mapVehiclePayload(dto.id, dto.vehicle);
}

export function mapVehicleRecord(dto: VehicleRecordResponseDto): Vehicle {
  return mapVehiclePayload(dto.id, dto.vehicle);
}

export function mapVehicleListItem(dto: VehicleRecordResponseDto): VehicleListItem {
  return {
    ...mapVehiclePayload(dto.id, dto.vehicle),
    createdAt: dto.createdAt,
    hasReport: Boolean(dto.hasReport),
    reportGenerated: Boolean(dto.reportGenerated),
    reportCount: dto.reportCount ?? 0,
    latestReportStatus: dto.latestReport?.status ?? null,
  };
}

function mapAnalysisData(dto: TyreAnalysisDto): TyreAnalysis {
  return {
    brand: dto.brand ?? null,
    model: dto.model ?? null,
    width: dto.width ?? null,
    aspectRatio: dto.aspectRatio ?? null,
    construction: dto.construction ?? null,
    rimDiameter: dto.rimDiameter ?? null,
    loadIndex: dto.loadIndex ?? null,
    speedIndex: dto.speedIndex ?? null,
    dot: dto.dot
      ? { week: dto.dot.week ?? null, year: dto.dot.year ?? null }
      : null,
    treadDepth: dto.treadDepth
      ? {
          inner: dto.treadDepth.inner ?? null,
          center: dto.treadDepth.center ?? null,
          outer: dto.treadDepth.outer ?? null,
        }
      : null,
    recommendations: dto.recommendations ?? [],
  };
}

export function mapAnalyzeResponse(
  dto: AnalyzeResponseDto,
  complete: boolean,
): TyreAnalysisResult {
  return {
    tyreId: dto.tyreId,
    vehicleId: dto.vehicleId,
    position: asPosition(dto.position),
    data: mapAnalysisData(dto.data),
    missing: (dto.missing ?? []) as MissingField[],
    complete,
  };
}

export function mapTyreRecord(dto: TyreRecordResponseDto): TyreAnalysisResult {
  return mapAnalyzeResponse(dto, (dto.missing?.length ?? 0) === 0);
}

function mapFinding(dto: FindingDto): Finding {
  return {
    kind: dto.kind,
    text: dto.text,
    timestampSec: dto.timestampSec,
    severity: dto.severity ?? null,
  };
}

export function mapReportAccepted(dto: ReportAcceptedResponseDto): ReportAccepted {
  return {
    reportId: dto.reportId,
    status: dto.status,
    emailTo: dto.emailTo,
    message: dto.message,
  };
}

export function mapReportStatus(dto: ReportStatusResponseDto): InspectionReport {
  return {
    reportId: dto.reportId,
    vehicleId: dto.vehicleId ?? null,
    status: dto.status,
    kilometers: dto.kilometers ?? null,
    findings: (dto.findings ?? []).map(mapFinding),
    transcript: dto.transcript ?? '',
    emailTo: dto.emailTo ?? null,
    emailSent: Boolean(dto.emailSent),
    pdfReady: Boolean(dto.pdfReady),
    videoUrl: dto.videoUrl ?? null,
    videoUploaded: Boolean(dto.videoUploaded),
    canGenerateReport: Boolean(dto.canGenerateReport),
    error: dto.error ?? null,
  };
}
