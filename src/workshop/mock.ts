import { type ImageSource } from 'expo-image';

import { type VehicleListItem } from '@/inspection/domain/model/Vehicle';

export type WorkshopStatus =
  | 'recepcionado'
  | 'diagnosis'
  | 'espera_piezas'
  | 'reparacion'
  | 'calidad'
  | 'listo';

export type WorkshopVehicle = VehicleListItem & {
  photo: ImageSource;
  workshopStatus: WorkshopStatus;
  bay: string;
  arrivedAt: string;
  estimatedReady: string;
  notes: string;
};

/** Fotos locales BMW Z4 (Wikimedia Commons). */
const BMW_Z4_PHOTOS: ImageSource[] = [
  require('../../assets/mock-cars/bmw-z4-1.jpg'),
  require('../../assets/mock-cars/bmw-z4-2.jpg'),
  require('../../assets/mock-cars/bmw-z4-3.jpg'),
  require('../../assets/mock-cars/bmw-z4-4.jpg'),
  require('../../assets/mock-cars/bmw-z4-5.jpg'),
  require('../../assets/mock-cars/bmw-z4-6.jpg'),
];

export type OperatorProfile = {
  name: string;
  role: string;
  center: string;
  employeeId: string;
  shift: string;
  email: string;
  phone: string;
  avatarUrl: string;
  certifications: string[];
  vehiclesToday: number;
  openWorkOrders: number;
};

export const WORKSHOP_STATUS_LABEL: Record<WorkshopStatus, string> = {
  recepcionado: 'Recepcionado',
  diagnosis: 'En diagnosis',
  espera_piezas: 'Espera de piezas',
  reparacion: 'En reparación',
  calidad: 'Control de calidad',
  listo: 'Listo para entrega',
};

export const WORKSHOP_STATUS_TONE: Record<WorkshopStatus, string> = {
  recepcionado: '#5B6B7C',
  diagnosis: '#2F6FED',
  espera_piezas: '#C47A00',
  reparacion: '#E65900',
  calidad: '#7A5AF8',
  listo: '#1FAE5B',
};

const STATUS_POOL: WorkshopStatus[] = [
  'recepcionado',
  'diagnosis',
  'espera_piezas',
  'reparacion',
  'calidad',
  'listo',
];

const MOCK_NOTES = [
  'Cliente espera llamada al mediodía.',
  'Revisar ruidos en tren delantero.',
  'Cambio de pastillas y discos pendientes.',
  'ITV próxima — revisar luces y frenos.',
  'Neumáticos con desgaste irregular.',
  'Presupuesto aprobado por WhatsApp.',
];

const MOCK_PLATES = [
  '1234 ABC',
  '5678 DEF',
  '9012 GHJ',
  '3456 KLM',
  '7890 NPR',
  '2468 STU',
];

const MOCK_CARS = [
  { brand: 'BMW', model: 'Z4 M40i' },
  { brand: 'BMW', model: 'Z4 sDrive20i' },
  { brand: 'BMW', model: 'Z4 sDrive30i' },
  { brand: 'BMW', model: 'Z4 M40i' },
  { brand: 'BMW', model: 'Z4 sDrive20i' },
  { brand: 'BMW', model: 'Z4 sDrive30i' },
];

function hashSeed(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pick<T>(seed: number, items: readonly T[]): T {
  return items[seed % items.length]!;
}

export function photoForVehicle(id: string): ImageSource {
  return pick(hashSeed(id), BMW_Z4_PHOTOS);
}

export function randomWorkshopStatus(id: string): WorkshopStatus {
  return pick(hashSeed(id), STATUS_POOL);
}

function formatDayOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function enrichWorkshopVehicle(item: VehicleListItem): WorkshopVehicle {
  const seed = hashSeed(item.id);
  return {
    ...item,
    plate: item.plate?.trim() || pick(seed, MOCK_PLATES),
    brand: item.brand || 'BMW',
    model: item.model || pick(seed, MOCK_CARS).model,
    photo: photoForVehicle(item.id),
    workshopStatus: randomWorkshopStatus(item.id),
    bay: `Box ${(seed % 6) + 1}`,
    arrivedAt: formatDayOffset(-(seed % 3)),
    estimatedReady: formatDayOffset((seed % 4) + 1),
    notes: pick(seed, MOCK_NOTES),
  };
}

/** Vehículos de demo si la API falla o está vacía. */
export function mockWorkshopVehicles(): WorkshopVehicle[] {
  return MOCK_PLATES.map((plate, index) => {
    const id = `mock-${index + 1}`;
    const car = MOCK_CARS[index % MOCK_CARS.length]!;
    return enrichWorkshopVehicle({
      id,
      plate,
      brand: car.brand,
      model: car.model,
      vin: `VINMOCK${1000 + index}`,
      country: 'ES',
      tech: {},
      tires: [],
      createdAt: new Date(Date.now() - index * 36e5).toISOString(),
      hasReport: index % 2 === 0,
      reportGenerated: index % 3 === 0,
      reportCount: index % 3,
      latestReportStatus: index % 3 === 0 ? 'ready' : index % 2 === 0 ? 'analyzed' : null,
    });
  });
}

export const MOCK_OPERATOR: OperatorProfile = {
  name: 'Arnau García',
  role: 'Operario de recepción',
  center: 'Rodi Vision · HackEPS',
  employeeId: 'OP-2048',
  shift: 'Mañana · 08:00–15:00',
  email: 'arnau.garcia@rodi.demo',
  phone: '+34 600 123 456',
  avatarUrl: 'https://picsum.photos/seed/rodi-operator/240/240',
  certifications: ['Diagnosis OBD', 'Neumáticos / TPMS', 'Ray-Ban Meta DAT'],
  vehiclesToday: 7,
  openWorkOrders: 3,
};
