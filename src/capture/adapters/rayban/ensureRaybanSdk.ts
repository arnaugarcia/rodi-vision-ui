import { configure } from '@chrisgocode/expo-meta-wearables-dat';

let configured = false;
let configuring: Promise<void> | null = null;

function isBenignConfigureError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /already configured/i.test(message);
}

/** Idempotente: el nativo rechaza un segundo configure(). */
export async function ensureRaybanSdk(): Promise<void> {
  if (configured) {
    return;
  }
  if (configuring) {
    await configuring;
    return;
  }

  configuring = (async () => {
    try {
      await configure();
    } catch (error) {
      if (!isBenignConfigureError(error)) {
        throw error;
      }
    }
    configured = true;
  })();

  try {
    await configuring;
  } finally {
    configuring = null;
  }
}
