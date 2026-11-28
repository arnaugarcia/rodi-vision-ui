import { videoMedia } from '@/inspection/domain/model/MediaFile';
import { type InspectionReport } from '@/inspection/domain/model/Report';
import { type VehicleId } from '@/inspection/domain/model/Vehicle';
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';
import { type MediaCompressorPort } from '@/inspection/domain/ports/MediaCompressorPort';

export class SubmitWalkaroundReport {
  constructor(
    private readonly gateway: InspectionGateway,
    private readonly compressor: MediaCompressorPort,
  ) {}

  async execute(
    input: {
      vehicleId: VehicleId;
      videoUri: string;
      emailTo: string;
      timeoutMs?: number;
      intervalMs?: number;
    },
    onUpdate?: (status: InspectionReport) => void,
  ): Promise<{ reportId: string; status: InspectionReport }> {
    const compressedUri = await this.compressor.compressVideo(input.videoUri);
    const accepted = await this.gateway.submitWalkaroundVideo({
      vehicleId: input.vehicleId,
      video: videoMedia(compressedUri, 'inspeccion.mp4'),
      emailTo: input.emailTo,
    });

    const timeoutMs = input.timeoutMs ?? 180_000;
    const intervalMs = input.intervalMs ?? 2_000;
    const started = Date.now();

    for (;;) {
      const status = await this.gateway.getReport(input.vehicleId, accepted.reportId);
      onUpdate?.(status);

      const normalized = status.status.toLowerCase();
      if (normalized === 'ready' || normalized === 'failed') {
        return { reportId: accepted.reportId, status };
      }

      if (Date.now() - started > timeoutMs) {
        return { reportId: accepted.reportId, status };
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }
}
