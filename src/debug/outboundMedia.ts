export type OutboundMediaKind = 'image' | 'video';

export type OutboundMediaItem = {
  id: string;
  label: string;
  kind: OutboundMediaKind;
  uri: string;
  mimeType: string;
  createdAt: number;
  note?: string;
};

type Listener = (items: OutboundMediaItem[]) => void;

const MAX_ITEMS = 24;

let items: OutboundMediaItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  const snapshot = items.slice();
  listeners.forEach((listener) => listener(snapshot));
}

/** Solo tiene efecto en __DEV__. Registra el fichero que se va a subir a la API. */
export function recordOutboundMedia(input: {
  label: string;
  kind: OutboundMediaKind;
  uri: string;
  mimeType: string;
  note?: string;
}): void {
  if (!__DEV__) {
    return;
  }
  const item: OutboundMediaItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label: input.label,
    kind: input.kind,
    uri: input.uri,
    mimeType: input.mimeType,
    createdAt: Date.now(),
    note: input.note,
  };
  items = [item, ...items].slice(0, MAX_ITEMS);
  emit();
}

export function getOutboundMedia(): OutboundMediaItem[] {
  return items.slice();
}

export function clearOutboundMedia(): void {
  items = [];
  emit();
}

export function subscribeOutboundMedia(listener: Listener): () => void {
  listeners.add(listener);
  listener(items.slice());
  return () => {
    listeners.delete(listener);
  };
}
