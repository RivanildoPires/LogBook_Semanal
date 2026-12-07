type Listener = () => void;

const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChanged(): void {
  for (const l of listeners) {
    try {
      l();
    } catch (error) {
      console.error('[dataEvents] listener failed', error);
    }
  }
}
