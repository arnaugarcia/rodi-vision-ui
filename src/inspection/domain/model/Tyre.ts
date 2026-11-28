import { type TyreId, type VehicleId } from '@/inspection/domain/model/Vehicle';
import { type TyrePosition } from '@/inspection/domain/model/TireSlot';

export type MissingField = 'width' | 'aspectRatio' | 'construction' | 'rimDiameter';

export type DotCode = {
  week: number | null;
  year: number | null;
};

export type TreadDepth = {
  inner: number | null;
  center: number | null;
  outer: number | null;
};

export type TyreAnalysis = {
  brand: string | null;
  model: string | null;
  width: number | null;
  aspectRatio: number | null;
  construction: string | null;
  rimDiameter: number | null;
  loadIndex: number | null;
  speedIndex: string | null;
  dot: DotCode | null;
  treadDepth: TreadDepth | null;
  recommendations: string[];
};

/** Resultado de analizar (o re-analizar) un flanco. */
export type TyreAnalysisResult = {
  tyreId: TyreId;
  vehicleId: VehicleId;
  position: TyrePosition;
  data: TyreAnalysis;
  missing: MissingField[];
  /** `true` si HTTP 200 (campos de talla completos). */
  complete: boolean;
};
