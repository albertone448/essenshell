import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type UseVoiceRecorderReturn,
  type VoiceRecordingResult,
} from '@/modules/ontrack/hooks/useVoiceRecorder.types';

function pickSupportedWebMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'audio/webm';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('No pudimos leer el audio grabado.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Web / PWA voice recorder using the native MediaRecorder API.
 * Keeps microphone tracks strictly released on stop, cancel, or unmount.
 */
export function useVoiceRecorder(): UseVoiceRecorderReturn {
  const isSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [inputLabel, setInputLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('audio/webm');
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop errors.
        }
      }
      releaseStream();
    };
  }, [releaseStream, stopTimer]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!isSupported) {
      setError('Tu navegador no permite grabar audio aquí. Escribe tu solicitud en el campo.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const audioTrack = stream.getAudioTracks()[0];
      setInputLabel(audioTrack?.label?.trim() || null);
      const mimeType = pickSupportedWebMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      streamRef.current = stream;
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      mimeTypeRef.current = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.start();
      startedAtRef.current = Date.now();
      setDurationMs(0);
      setIsRecording(true);

      stopTimer();
      timerRef.current = setInterval(() => {
        setDurationMs(Date.now() - startedAtRef.current);
      }, 200);

      return true;
    } catch (err) {
      releaseStream();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Permiso de micrófono denegado en el navegador. También puedes escribir.');
      } else if (name === 'NotFoundError') {
        setError('No detectamos un micrófono conectado. Escribe tu solicitud en el campo.');
      } else {
        setError('No pudimos iniciar el micrófono. Intenta de nuevo o escribe tu solicitud.');
      }
      return false;
    }
  }, [isSupported, releaseStream, stopTimer]);

  const stopRecording = useCallback(async (): Promise<VoiceRecordingResult | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopTimer();
      releaseStream();
      setIsRecording(false);
      return null;
    }

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        stopTimer();
        releaseStream();
        mediaRecorderRef.current = null;
        setIsRecording(false);

        try {
          const baseMime = mimeTypeRef.current.split(';')[0] || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: baseMime });
          chunksRef.current = [];
          if (blob.size === 0) {
            setError('El audio quedó vacío. Intenta grabar de nuevo.');
            resolve(null);
            return;
          }
          const audioBase64 = await blobToBase64(blob);
          resolve({ audioBase64, mimeType: baseMime });
        } catch {
          setError('No pudimos procesar el audio grabado. Intenta de nuevo.');
          resolve(null);
        }
      };

      try {
        recorder.stop();
      } catch {
        stopTimer();
        releaseStream();
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setError('No pudimos detener la grabación. Intenta de nuevo.');
        resolve(null);
      }
    });
  }, [releaseStream, stopTimer]);

  const cancelRecording = useCallback(async (): Promise<void> => {
    stopTimer();
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    chunksRef.current = [];

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        // Ignore cancellation errors.
      }
    }

    releaseStream();
    setIsRecording(false);
    setDurationMs(0);
  }, [releaseStream, stopTimer]);

  return {
    isRecording,
    durationMs,
    isSupported,
    inputLabel,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    clearError,
  };
}
