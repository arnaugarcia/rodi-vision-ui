import { recordOutboundMedia } from '@/debug/outboundMedia';
import { videoMedia } from '@/inspection/domain/model/MediaFile';
import {
  type InspectionReport,
  type ReportAccepted,
} from '@/inspection/domain/model/Report';
import { type VehicleId } from '@/inspection/domain/model/Vehicle';
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';
import { type MediaCompressorPort } from '@/inspection/domain/ports/MediaCompressorPort';

function isTerminalReadyOrFailed(status: InspectionReport) {
  const normalized = status.status.toLowerCase();
  return normalized === 'ready' || normalized === 'failed';
}

function isAnalyzed(status: InspectionReport) {
  if (status.canGenerateReport) {
    return true;
  }
  return status.status.toLowerCase() === 'analyzed';
}

export class SubmitWalkaroundReport {
  constructor(
    private readonly gateway: InspectionGateway,
    private readonly compressor: MediaCompressorPort,
  ) {}

  /**
   * Comprime y sube el 360 sin generar PDF (`generateReport=false`).
   * El análisis (Whisper/findings) corre en servidor; el informe se pide aparte.
   */
  async upload(input: {
    vehicleId: VehicleId;
    videoUri: string;
    emailTo?: string;
  }): Promise<ReportAccepted> {
    const compressedUri = await this.compressor.compressVideo(input.videoUri);
    const video = videoMedia(compressedUri, 'inspeccion.mp4');
    recordOutboundMedia({
      label: 'Vídeo 360 walkaround',
      kind: 'video',
      uri: video.uri,
      mimeType: video.mimeType,
    });
    return this.gateway.submitWalkaroundVideo({
      vehicleId: input.vehicleId,
      video,
      emailTo: input.emailTo,
      generateReport: false,
    });
  }

  /** Espera a que el vídeo esté analizado y se pueda generar el PDF. */
  async waitForAnalyzed(
    input: {
      vehicleId: VehicleId;
      reportId: string;
      timeoutMs?: number;
      intervalMs?: number;
    },
    onUpdate?: (status: InspectionReport) => void,
  ): Promise<InspectionReport> {
    const timeoutMs = input.timeoutMs ?? 180_000;
    const intervalMs = input.intervalMs ?? 2_000;
    const started = Date.now();

    for (;;) {
      const status = await this.gateway.getReport(input.vehicleId, input.reportId);
      onUpdate?.(status);

      if (isAnalyzed(status) || isTerminalReadyOrFailed(status)) {
        return status;
      }

      if (Date.now() - started > timeoutMs) {
        return status;
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  /** PDF + email una vez `canGenerateReport`. */
  async generate(input: {
    vehicleId: VehicleId;
    reportId: string;
    emailTo?: string;
  }): Promise<ReportAccepted> {
    return this.gateway.generateWalkaroundReport({
      vehicleId: input.vehicleId,
      reportId: input.reportId,
      emailTo: input.emailTo,
    });
  }

  /** Espera PDF listo / fallo tras `generate`. */
  async waitForReport(
    input: {
      vehicleId: VehicleId;
      reportId: string;
      timeoutMs?: number;
      intervalMs?: number;
    },
    onUpdate?: (status: InspectionReport) => void,
  ): Promise<InspectionReport> {
    const timeoutMs = input.timeoutMs ?? 180_000;
    const intervalMs = input.intervalMs ?? 2_000;
    const started = Date.now();

    for (;;) {
      const status = await this.gateway.getReport(input.vehicleId, input.reportId);
      onUpdate?.(status);

      if (isTerminalReadyOrFailed(status)) {
        return status;
      }

      if (Date.now() - started > timeoutMs) {
        return status;
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  async execute(
    input: {
      vehicleId: VehicleId;
      videoUri: string;
      emailTo?: string;
      timeoutMs?: number;
      intervalMs?: number;
    },
    onUpdate?: (status: InspectionReport) => void,
  ): Promise<{ reportId: string; status: InspectionReport }> {
    const accepted = await this.upload({
      vehicleId: input.vehicleId,
      videoUri: input.videoUri,
      emailTo: input.emailTo,
    });
    const analyzed = await this.waitForAnalyzed(
      {
        vehicleId: input.vehicleId,
        reportId: accepted.reportId,
        timeoutMs: input.timeoutMs,
        intervalMs: input.intervalMs,
      },
      onUpdate,
    );
    if (analyzed.status.toLowerCase() === 'failed' || !isAnalyzed(analyzed)) {
      return { reportId: accepted.reportId, status: analyzed };
    }
    await this.generate({
      vehicleId: input.vehicleId,
      reportId: accepted.reportId,
      emailTo: input.emailTo,
    });
    const status = await this.waitForReport(
      {
        vehicleId: input.vehicleId,
        reportId: accepted.reportId,
        timeoutMs: input.timeoutMs,
        intervalMs: input.intervalMs,
      },
      onUpdate,
    );
    return { reportId: accepted.reportId, status };
  }
}
