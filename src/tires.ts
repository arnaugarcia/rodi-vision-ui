export type TireId = 'di' | 'dd' | 'ti' | 'td';

export type TireDef = {
  id: TireId;
  short: string;
  label: string;
  /** Centro del marcador sobre el dibujo (0–1). Frente a la izquierda. */
  x: number;
  y: number;
};

/**
 * Vista cenital con el morro a la izquierda.
 * Arriba del dibujo = lado derecho del coche; abajo = lado izquierdo.
 */
export const TIRES: TireDef[] = [
  { id: 'dd', short: 'DD', label: 'Delantero derecho', x: 0.16, y: 0.22 },
  { id: 'di', short: 'DI', label: 'Delantero izquierdo', x: 0.16, y: 0.78 },
  { id: 'td', short: 'TD', label: 'Trasero derecho', x: 0.84, y: 0.22 },
  { id: 'ti', short: 'TI', label: 'Trasero izquierdo', x: 0.84, y: 0.78 },
];

export const CAR_TOP_ASPECT = 740 / 340;
