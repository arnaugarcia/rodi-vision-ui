import { isPlausiblePlate, normalizePlate } from '@/inspection/domain/model/Plate';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { type Vehicle } from '@/inspection/domain/model/Vehicle';
import { type InspectionGateway } from '@/inspection/domain/ports/InspectionGateway';

export class RegisterVehicle {
  constructor(private readonly gateway: InspectionGateway) {}

  execute(input: { plate: string }): Promise<Vehicle> {
    const plate = normalizePlate(input.plate);
    if (!isPlausiblePlate(plate)) {
      throw new InspectionError(
        'La matrícula no tiene un formato válido. Ejemplo: 1234ABC.',
        'VALIDATION',
      );
    }
    return this.gateway.registerVehicle({ plate });
  }
}
