import * as Linking from 'expo-linking';
import {
  getPendingRegistrationRequests,
  handleUrl,
  respondToRegistrationRequest,
} from '@chrisgocode/expo-meta-wearables-dat';

import { ensureRaybanSdk } from '@/capture/adapters/rayban/ensureRaybanSdk';

/**
 * Meta AI vuelve a la app con rodivision://… tras registro/permisos.
 * Sin pasar esa URL a handleUrl(), requestPermission() nunca completa.
 */
export function bindMetaDeepLinks(onHandled?: () => void): () => void {
  let cancelled = false;

  const processUrl = async (url: string | null) => {
    if (!url || cancelled) {
      return;
    }
    try {
      await ensureRaybanSdk();
      const handled = await handleUrl(url);
      if (!handled || cancelled) {
        return;
      }

      // Si Meta AI inició el vínculo, aceptar pendientes para cerrar el flujo.
      try {
        const pending = await getPendingRegistrationRequests();
        for (const request of pending) {
          await respondToRegistrationRequest(request.requestId, true);
        }
      } catch {
        // ignore
      }

      onHandled?.();
    } catch {
      // URL no relacionada o error transitorio
    }
  };

  void Linking.getInitialURL().then((url) => {
    void processUrl(url);
  });

  const subscription = Linking.addEventListener('url', ({ url }) => {
    void processUrl(url);
  });

  return () => {
    cancelled = true;
    subscription.remove();
  };
}
