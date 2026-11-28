import {
  Configuration,
  HealthApi,
  ReportsApi,
  TyresApi,
  VehiclesApi,
} from '@/inspection/adapters/http/generated';
import { loggingMiddleware } from '@/inspection/adapters/http/loggingMiddleware';

const DEFAULT_API_URL = 'https://web-seminar-controller-polyester.trycloudflare.com';

export function resolveApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  return (fromEnv || DEFAULT_API_URL).replace(/\/$/, '');
}

export type GeneratedClients = {
  health: HealthApi;
  vehicles: VehiclesApi;
  tyres: TyresApi;
  reports: ReportsApi;
};

export function createGeneratedClients(basePath = resolveApiBaseUrl()): GeneratedClients {
  const configuration = new Configuration({
    basePath,
    middleware: __DEV__ ? [loggingMiddleware] : [],
  });
  return {
    health: new HealthApi(configuration),
    vehicles: new VehiclesApi(configuration),
    tyres: new TyresApi(configuration),
    reports: new ReportsApi(configuration),
  };
}
