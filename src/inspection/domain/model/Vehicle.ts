import { type TireId } from '@/tires';

import { type TyrePosition, tireIdFromPosition } from '@/inspection/domain/model/TireSlot';

export type VehicleId = string;
export type TyreId = string;

export type VehicleTireStub = {
  tyreId: TyreId;
  position: TyrePosition;
};

/** Agregado de vehículo registrado en el backend. */
export type Vehicle = {
  id: VehicleId;
  plate: string | null;
  brand: string | null;
  model: string | null;
  vin: string | null;
  country: string | null;
  /** Datos técnicos crudos del lookup (plate API). */
  tech: Record<string, unknown>;
  tires: VehicleTireStub[];
};

/** Fila de listado con resumen del último informe. */
export type VehicleListItem = Vehicle & {
  createdAt: string;
  hasReport: boolean;
  reportGenerated: boolean;
  reportCount: number;
  latestReportStatus: string | null;
};

export type TireTyreIds = Record<TireId, TyreId | null>;

export function emptyTireTyreIds(): TireTyreIds {
  return { di: null, dd: null, ti: null, td: null };
}

export function tyreIdsByTireSlot(vehicle: Vehicle): TireTyreIds {
  const next = emptyTireTyreIds();
  for (const stub of vehicle.tires) {
    const slot = tireIdFromPosition(stub.position);
    if (slot) {
      next[slot] = stub.tyreId;
    }
  }
  return next;
}
