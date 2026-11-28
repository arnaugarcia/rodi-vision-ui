import { type VehicleId } from '@/inspection/domain/model/Vehicle';

export type ReportId = string;

/** pending → processing → analyzed → (generate) → ready | failed */
export type ReportStatusKind =
  | 'pending'
  | 'processing'
  | 'analyzed'
  | 'ready'
  | 'failed'
  | string;

export type Finding = {
  kind: string;
  text: string;
  timestampSec: number;
  severity: string | null;
};

export type InspectionReport = {
  reportId: ReportId;
  vehicleId: VehicleId | null;
  status: ReportStatusKind;
  kilometers: number | null;
  findings: Finding[];
  transcript: string;
  emailTo: string | null;
  emailSent: boolean;
  pdfReady: boolean;
  videoUrl: string | null;
  videoUploaded: boolean;
  canGenerateReport: boolean;
  error: string | null;
};

export type ReportAccepted = {
  reportId: ReportId;
  status: string;
  emailTo: string;
  message: string;
  generateReport: boolean;
};
