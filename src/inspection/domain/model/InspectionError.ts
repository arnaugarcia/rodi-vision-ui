/** Error de infraestructura / API expuesto al dominio de aplicación. */
export class InspectionError extends Error {
  constructor(
    message: string,
    readonly code: 'NETWORK' | 'VALIDATION' | 'NOT_FOUND' | 'UNAVAILABLE' | 'UNEXPECTED',
    readonly status?: number,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'InspectionError';
  }
}
