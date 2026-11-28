import { type TireId } from '@/tires';

/** Posiciones de neumático del bounded context (alineadas con la API). */
export type TyrePosition =
  | 'FRONT_LEFT'
  | 'FRONT_RIGHT'
  | 'REAR_LEFT'
  | 'REAR_RIGHT'
  | 'SPARE';

export const TIRE_TO_POSITION: Record<TireId, TyrePosition> = {
  di: 'FRONT_LEFT',
  dd: 'FRONT_RIGHT',
  ti: 'REAR_LEFT',
  td: 'REAR_RIGHT',
};

export const POSITION_TO_TIRE: Partial<Record<TyrePosition, TireId>> = {
  FRONT_LEFT: 'di',
  FRONT_RIGHT: 'dd',
  REAR_LEFT: 'ti',
  REAR_RIGHT: 'td',
};

export function tireIdFromPosition(position: TyrePosition): TireId | null {
  return POSITION_TO_TIRE[position] ?? null;
}
