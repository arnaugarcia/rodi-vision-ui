import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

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
  applyVehicleRegistration: (vehicle: Vehicle, plateUri: string) => void;
  setTireAnalysis: (id: TireId, analysis: TyreAnalysisResult) => void;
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

  const setTirePhoto = useCallback((id: TireId, uri: string | null) => {
    setTirePhotos((current) => ({ ...current, [id]: uri }));
  }, []);

  const applyVehicleRegistration = useCallback((registered: Vehicle, registeredPlateUri: string) => {
    setVehicle(registered);
    setTyreIds(tyreIdsByTireSlot(registered));
    setPlateUri(registeredPlateUri);
    setTireAnalyses({});
  }, []);

  const setTireAnalysis = useCallback((id: TireId, analysis: TyreAnalysisResult) => {
    setTireAnalyses((current) => ({ ...current, [id]: analysis }));
  }, []);

  const reset = useCallback(() => {
    setPlateUri(null);
    setDamageVideoUri(null);
    setTirePhotos(emptyTires());
    setVehicle(null);
    setTyreIds(emptyTireTyreIds());
    setTireAnalyses({});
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
      applyVehicleRegistration,
      setTireAnalysis,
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
      applyVehicleRegistration,
      setTireAnalysis,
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
