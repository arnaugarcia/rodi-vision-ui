import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { type TireId, TIRES } from '@/tires';

export type TirePhotos = Record<TireId, string | null>;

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
  reset: () => void;
};

const InformeContext = createContext<InformeValue | null>(null);

export function InformeProvider({ children }: { children: ReactNode }) {
  const [plateUri, setPlateUri] = useState<string | null>(null);
  const [damageVideoUri, setDamageVideoUri] = useState<string | null>(null);
  const [tirePhotos, setTirePhotos] = useState<TirePhotos>(emptyTires);

  const setTirePhoto = useCallback((id: TireId, uri: string | null) => {
    setTirePhotos((current) => ({ ...current, [id]: uri }));
  }, []);

  const reset = useCallback(() => {
    setPlateUri(null);
    setDamageVideoUri(null);
    setTirePhotos(emptyTires());
  }, []);

  const tiresComplete = TIRES.every((tire) => Boolean(tirePhotos[tire.id]));

  const value = useMemo(
    () => ({
      plateUri,
      setPlateUri,
      damageVideoUri,
      setDamageVideoUri,
      tirePhotos,
      setTirePhoto,
      tiresComplete,
      reset,
    }),
    [plateUri, damageVideoUri, tirePhotos, setTirePhoto, tiresComplete, reset],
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
