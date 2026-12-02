import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveIndicatorState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Debounced autosave hook (600 ms) with safe flush on blur, key change, or unmount,
 * plus monotonic request sequencing to avoid out-of-order status overwrites.
 */
export function useDebouncedSave(params: {
  /** Stable key identifying the target entity (e.g. "mantra:2026-12-01" or "entry:fieldId:date"). */
  entityKey: string;
  serverValue: string;
  disabled?: boolean;
  delayMs?: number;
  onSave: (value: string) => Promise<void>;
}) {
  const { entityKey, serverValue, disabled = false, delayMs = 600, onSave } = params;

  const [draft, setDraft] = useState(serverValue);
  const [status, setStatus] = useState<SaveIndicatorState>('idle');

  const draftRef = useRef(serverValue);
  const lastSavedRef = useRef(serverValue);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const onSaveRef = useRef(onSave);
  const prevKeyRef = useRef(entityKey);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const executeSave = useCallback(async (valueToSave: string) => {
    if (valueToSave === lastSavedRef.current) {
      return;
    }
    const seq = ++seqRef.current;
    setStatus('saving');
    try {
      await onSaveRef.current(valueToSave);
      if (seq === seqRef.current) {
        lastSavedRef.current = valueToSave;
        setStatus('saved');
        if (savedBadgeTimerRef.current) {
          clearTimeout(savedBadgeTimerRef.current);
        }
        savedBadgeTimerRef.current = setTimeout(() => {
          setStatus((curr) => (curr === 'saved' ? 'idle' : curr));
        }, 1800);
      }
    } catch {
      if (seq === seqRef.current) {
        setStatus('error');
      }
    }
  }, []);

  const flushNow = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!disabled && draftRef.current !== lastSavedRef.current) {
      void executeSave(draftRef.current);
    }
  }, [disabled, executeSave]);

  // Reset local buffer when switching entityKey (e.g. changing selected day or month)
  useEffect(() => {
    if (prevKeyRef.current !== entityKey) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      prevKeyRef.current = entityKey;
      draftRef.current = serverValue;
      lastSavedRef.current = serverValue;
      setDraft(serverValue);
      setStatus('idle');
    } else if (serverValue !== lastSavedRef.current && draftRef.current === lastSavedRef.current) {
      draftRef.current = serverValue;
      lastSavedRef.current = serverValue;
      setDraft(serverValue);
    }
  }, [entityKey, serverValue]);

  // Flush pending edits on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (savedBadgeTimerRef.current) {
        clearTimeout(savedBadgeTimerRef.current);
      }
      if (!disabled && draftRef.current !== lastSavedRef.current) {
        void onSaveRef.current(draftRef.current);
      }
    };
  }, [disabled]);

  const handleChange = useCallback(
    (nextValue: string) => {
      if (disabled) {
        return;
      }
      draftRef.current = nextValue;
      setDraft(nextValue);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void executeSave(draftRef.current);
      }, delayMs);
    },
    [disabled, delayMs, executeSave],
  );

  return {
    value: draft,
    status,
    onChangeText: handleChange,
    onBlur: flushNow,
    flushNow,
    retry: () => void executeSave(draftRef.current),
  };
}
