import { type TireId } from '@/tires';
import { TIRES } from '@/tires';

export function promptMatricula() {
  return 'Paso 1. Matrícula. Mira la placa con las gafas y pulsa el botón de captura.';
}

export function promptDanos() {
  return 'Paso 2. Daños. Graba un vídeo rodeando el vehículo. Pulsación corta en las gafas para iniciar o parar.';
}

export function promptFlanco(tireId: TireId) {
  const tire = TIRES.find((item) => item.id === tireId);
  const label = tire?.label ?? 'neumático';
  return `Paso 3. Flanco ${label}. Mira el flanco con las gafas y pulsa el botón de captura.`;
}

export function promptFlancosMap() {
  return 'Paso 3. Flancos. Elige un neumático en el esquema y fotografía su flanco.';
}
