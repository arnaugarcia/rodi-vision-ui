import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { type InspectionReport } from '@/inspection/domain/model/Report';
import { type TyreAnalysisResult } from '@/inspection/domain/model/Tyre';
import {
  emptyTireTyreIds,
  tyreIdsByTireSlot,
  type TireTyreIds,
  type Vehicle,
} from '@/inspection/domain/model/Vehicle';
import { type TireId, TIRES } from '@/tires';

export type TirePhotos = Record<TireId, string | null>;
export type TireAnalyses = Partial<Record<TireId, TyreAnalysisResult>>;

/** Subida+análisis del 360 (sin PDF) → generación de informe en envío. */
export type WalkaroundUploadPhase =
  | 'idle'
  | 'uploading'
  | 'analyzing'
  | 'analyzed'
  | 'generating'
  | 'ready'
  | 'failed';

export type WalkaroundUpload = {
  phase: WalkaroundUploadPhase;
  reportId: string | null;
  error: string | null;
  status: InspectionReport | null;
};

const emptyWalkaround = (): WalkaroundUpload => ({
  phase: 'idle',
  reportId: null,
  error: null,
  status: null,
});

const emptyTires = (): TirePhotos => ({
  di: null,
  dd: null,
  ti: null,
  td: null,
});

type InformeValue = {
  plateUri: string | null;
  setPlateUri: (uri: string | null) => void;
  damageVideoUri: string | null;
  setDamageVideoUri: (uri: string | null) => void;
  tirePhotos: TirePhotos;
  setTirePhoto: (id: TireId, uri: string | null) => void;
  tiresComplete: boolean;
  vehicle: Vehicle | null;
  tyreIds: TireTyreIds;
  tireAnalyses: TireAnalyses;
  walkaroundUpload: WalkaroundUpload;
  applyVehicleRegistration: (vehicle: Vehicle, plateUri: string) => void;
  setTireAnalysis: (id: TireId, analysis: TyreAnalysisResult) => void;
  /** Sube el 360 y espera análisis (sin PDF). */
  startWalkaroundUpload: (videoUri: string) => void;
  retryWalkaroundUpload: () => void;
  /** Genera PDF + email cuando el análisis ya está listo. */
  generateWalkaroundReport: (emailTo?: string) => void;
  reset: () => void;
};

const InformeContext = createContext<InformeValue | null>(null);

export function InformeProvider({ children }: { children: ReactNode }) {
  const [plateUri, setPlateUri] = useState<string | null>(null);
  const [damageVideoUri, setDamageVideoUri] = useState<string | null>(null);
  const [tirePhotos, setTirePhotos] = useState<TirePhotos>(emptyTires);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [tyreIds, setTyreIds] = useState<TireTyreIds>(emptyTireTyreIds);
  const [tireAnalyses, setTireAnalyses] = useState<TireAnalyses>({});
  const [walkaroundUpload, setWalkaroundUpload] = useState<WalkaroundUpload>(emptyWalkaround);
  const uploadGenerationRef = useRef(0);
  const generateGenerationRef = useRef(0);
  const vehicleIdRef = useRef<string | null>(null);
  const reportIdRef = useRef<string | null>(null);

  const setTirePhoto = useCallback((id: TireId, uri: string | null) => {
    setTirePhotos((current) => ({ ...current, [id]: uri }));
  }, []);

  const applyVehicleRegistration = useCallback((registered: Vehicle, registeredPlateUri: string) => {
    vehicleIdRef.current = registered.id;
    reportIdRef.current = null;
    setVehicle(registered);
    setTyreIds(tyreIdsByTireSlot(registered));
    setPlateUri(registeredPlateUri);
    setTireAnalyses({});
    setWalkaroundUpload(emptyWalkaround());
  }, []);

  const setTireAnalysis = useCallback((id: TireId, analysis: TyreAnalysisResult) => {
    setTireAnalyses((current) => ({ ...current, [id]: analysis }));
  }, []);

  const runWalkaroundUpload = useCallback(async (videoUri: string) => {
    const vehicleId = vehicleIdRef.current ?? vehicle?.id ?? null;
    if (vehicleId) {
      vehicleIdRef.current = vehicleId;
    }
    if (!vehicleId) {
      setWalkaroundUpload({
        phase: 'failed',
        reportId: null,
        error: 'Falta registrar el vehículo antes de subir el vídeo.',
        status: null,
      });
      return;
    }

    const generation = ++uploadGenerationRef.current;
    generateGenerationRef.current += 1;
    setWalkaroundUpload({
      phase: 'uploading',
      reportId: null,
      error: null,
      status: null,
    });
    reportIdRef.current = null;

    try {
      const services = getInspectionServices();
      const accepted = await services.submitWalkaroundReport.upload({
        vehicleId,
        videoUri,
      });
      if (generation !== uploadGenerationRef.current) {
        return;
      }
      reportIdRef.current = accepted.reportId;
      vehicleIdRef.current = vehicleId;
      setWalkaroundUpload({
        phase: 'analyzing',
        reportId: accepted.reportId,
        error: null,
        status: null,
      });

      const status = await services.submitWalkaroundReport.waitForAnalyzed(
        { vehicleId, reportId: accepted.reportId },
        (update) => {
          if (generation !== uploadGenerationRef.current) {
            return;
          }
          setWalkaroundUpload((current) => ({
            ...current,
            phase: 'analyzing',
            reportId: accepted.reportId,
            status: update,
          }));
        },
      );
      if (generation !== uploadGenerationRef.current) {
        return;
      }
      const normalized = status.status.toLowerCase();
      if (normalized === 'failed') {
        setWalkaroundUpload({
          phase: 'failed',
          reportId: accepted.reportId,
          error: status.error || 'El análisis del vídeo ha fallado.',
          status,
        });
        return;
      }
      if (!status.canGenerateReport && normalized !== 'analyzed') {
        setWalkaroundUpload({
          phase: 'failed',
          reportId: accepted.reportId,
          error: 'El análisis del vídeo no ha terminado a tiempo.',
          status,
        });
        return;
      }
      setWalkaroundUpload({
        phase: 'analyzed',
        reportId: accepted.reportId,
        error: null,
        status,
      });
    } catch (cause) {
      if (generation !== uploadGenerationRef.current) {
        return;
      }
      const message =
        cause instanceof InspectionError
          ? cause.message
          : 'No se ha podido subir el vídeo 360.';
      setWalkaroundUpload({
        phase: 'failed',
        reportId: null,
        error: message,
        status: null,
      });
    }
  }, [vehicle?.id]);

  const startWalkaroundUpload = useCallback(
    (videoUri: string) => {
      void runWalkaroundUpload(videoUri);
    },
    [runWalkaroundUpload],
  );

  const retryWalkaroundUpload = useCallback(() => {
    if (!damageVideoUri) {
      return;
    }
    void runWalkaroundUpload(damageVideoUri);
  }, [damageVideoUri, runWalkaroundUpload]);

  const generateWalkaroundReport = useCallback(async (emailTo?: string) => {
    const vehicleId = vehicleIdRef.current ?? vehicle?.id ?? null;
    const reportId = reportIdRef.current ?? walkaroundUpload.reportId;
    if (vehicleId) {
      vehicleIdRef.current = vehicleId;
    }
    if (reportId) {
      reportIdRef.current = reportId;
    }
    if (!vehicleId || !reportId) {
      setWalkaroundUpload((current) => ({
        ...current,
        phase: 'failed',
        error: 'No hay un vídeo analizado para generar el informe.',
      }));
      return;
    }

    const generation = ++generateGenerationRef.current;
    setWalkaroundUpload((current) => ({
      ...current,
      phase: 'generating',
      error: null,
    }));

    try {
      const services = getInspectionServices();
      await services.submitWalkaroundReport.generate({
        vehicleId,
        reportId,
        emailTo,
      });
      if (generation !== generateGenerationRef.current) {
        return;
      }

      const status = await services.submitWalkaroundReport.waitForReport(
        { vehicleId, reportId },
        (update) => {
          if (generation !== generateGenerationRef.current) {
            return;
          }
          setWalkaroundUpload((current) => ({
            ...current,
            phase: 'generating',
            reportId,
            status: update,
          }));
        },
      );
      if (generation !== generateGenerationRef.current) {
        return;
      }
      const normalized = status.status.toLowerCase();
      setWalkaroundUpload({
        phase: normalized === 'failed' ? 'failed' : normalized === 'ready' ? 'ready' : 'generating',
        reportId,
        error: normalized === 'failed' ? status.error || 'La generación del informe ha fallado.' : null,
        status,
      });
    } catch (cause) {
      if (generation !== generateGenerationRef.current) {
        return;
      }
      const message =
        cause instanceof InspectionError
          ? cause.message
          : 'No se ha podido generar el informe.';
      setWalkaroundUpload((current) => ({
        ...current,
        phase: 'failed',
        error: message,
      }));
    }
  }, [vehicle?.id, walkaroundUpload.reportId]);

  const reset = useCallback(() => {
    uploadGenerationRef.current += 1;
    generateGenerationRef.current += 1;
    vehicleIdRef.current = null;
    reportIdRef.current = null;
    setPlateUri(null);
    setDamageVideoUri(null);
    setTirePhotos(emptyTires());
    setVehicle(null);
    setTyreIds(emptyTireTyreIds());
    setTireAnalyses({});
    setWalkaroundUpload(emptyWalkaround());
  }, []);

  const tiresComplete = TIRES.every((tire) => {
    const analysis = tireAnalyses[tire.id];
    if (analysis) {
      return analysis.complete;
    }
    // Sin API / sin análisis: basta con la foto local.
    return Boolean(tirePhotos[tire.id]) && !vehicle;
  });

  const value = useMemo(
    () => ({
      plateUri,
      setPlateUri,
      damageVideoUri,
      setDamageVideoUri,
      tirePhotos,
      setTirePhoto,
      tiresComplete,
      vehicle,
      tyreIds,
      tireAnalyses,
      walkaroundUpload,
      applyVehicleRegistration,
      setTireAnalysis,
      startWalkaroundUpload,
      retryWalkaroundUpload,
      generateWalkaroundReport,
      reset,
    }),
    [
      plateUri,
      damageVideoUri,
      tirePhotos,
      setTirePhoto,
      tiresComplete,
      vehicle,
      tyreIds,
      tireAnalyses,
      walkaroundUpload,
      applyVehicleRegistration,
      setTireAnalysis,
      startWalkaroundUpload,
      retryWalkaroundUpload,
      generateWalkaroundReport,
      reset,
    ],
  );

  return <InformeContext.Provider value={value}>{children}</InformeContext.Provider>;
}

export function useInforme() {
  const value = useContext(InformeContext);
  if (!value) {
    throw new Error('useInforme debe usarse dentro de InformeProvider');
  }
  return value;
}
