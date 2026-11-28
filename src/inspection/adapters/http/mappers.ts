import {
  type AnalyzeResponse as AnalyzeResponseDto,
  type FindingDto,
  type RegisterVehicleResponse as RegisterVehicleResponseDto,
  type ReportAcceptedResponse as ReportAcceptedResponseDto,
  type ReportStatusResponse as ReportStatusResponseDto,
  type TyreAnalysisDto,
  type TyrePosition as GeneratedTyrePosition,
  type TyreRecordResponse as TyreRecordResponseDto,
  type VehicleRecordResponse as VehicleRecordResponseDto,
} from '@/inspection/adapters/http/generated';
import { type Finding, type InspectionReport, type ReportAccepted } from '@/inspection/domain/model/Report';
import { type TyrePosition } from '@/inspection/domain/model/TireSlot';
import {
  type MissingField,
  type TyreAnalysis,
  type TyreAnalysisResult,
} from '@/inspection/domain/model/Tyre';
import { type Vehicle, type VehicleTireStub } from '@/inspection/domain/model/Vehicle';

function asPosition(value: GeneratedTyrePosition | string): TyrePosition {
  return value as TyrePosition;
}

function mapTireStubs(raw: unknown): VehicleTireStub[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }
  const tires = (raw as { tires?: unknown }).tires;
  if (!Array.isArray(tires)) {
    return [];
  }
  return tires
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }
      const record = item as Record<string, unknown>;
      const tyreId = typeof record.tyreId === 'string' ? record.tyreId : null;
      const position = typeof record.position === 'string' ? asPosition(record.position) : null;
      if (!tyreId || !position) {
        return null;
      }
      return { tyreId, position };
    })
    .filter((item): item is VehicleTireStub => item != null);
}

function mapVehiclePayload(id: string, vehicle: Record<string, unknown>): Vehicle {
  return {
    id,
    plate: typeof vehicle.plate === 'string' ? vehicle.plate : null,
    brand: typeof vehicle.brand === 'string' ? vehicle.brand : null,
    model: typeof vehicle.model === 'string' ? vehicle.model : null,
    vin: typeof vehicle.vin === 'string' ? vehicle.vin : null,
    country: typeof vehicle.country === 'string' ? vehicle.country : null,
    tech: vehicle,
    tires: mapTireStubs(vehicle),
  };
}

export function mapRegisterVehicle(dto: RegisterVehicleResponseDto): Vehicle {
  return mapVehiclePayload(dto.id, (dto.vehicle ?? {}) as Record<string, unknown>);
}

export function mapVehicleRecord(dto: VehicleRecordResponseDto): Vehicle {
  return mapVehiclePayload(dto.id, (dto.vehicle ?? {}) as Record<string, unknown>);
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
    generateReport: Boolean(dto.generateReport),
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
