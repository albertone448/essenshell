type OnTrackListener = () => void;

const listeners = new Set<OnTrackListener>();

/** Notifies mounted OnTrack views to refresh after an external creation (e.g. Quick Capture FAB). */
export function notifyOnTrackDataChanged(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Subscribes to OnTrack mutation events; returns an unsubscribe cleanup function. */
export function subscribeOnTrackDataChanged(listener: OnTrackListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
