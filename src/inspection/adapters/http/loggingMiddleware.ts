import { type Middleware } from '@/inspection/adapters/http/generated';

/** Logs de request/response en desarrollo (no toca el body). */
export const loggingMiddleware: Middleware = {
  async pre(context) {
    if (__DEV__) {
      console.warn('[InspectionAPI]', context.init.method, context.url);
    }
    return context;
  },
  async post(context) {
    if (__DEV__) {
      console.warn(
        '[InspectionAPI]',
        context.response.status,
        context.init.method,
        context.url,
      );
    }
    return context.response;
  },
  async onError(context) {
    if (__DEV__) {
      console.warn('[InspectionAPI] network error', context.url, context.error);
    }
    return undefined;
  },
};
