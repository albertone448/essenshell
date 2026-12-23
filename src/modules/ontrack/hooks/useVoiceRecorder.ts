import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useRef, useState } from 'react';

import {
  type UseVoiceRecorderReturn,
  type VoiceRecordingResult,
} from '@/modules/ontrack/hooks/useVoiceRecorder.types';

/**
 * Native (Android / iOS) voice recorder using expo-audio (LOW_QUALITY .m4a for compact speech)
 * and expo-file-system to read the recorded clip as base64.
 */
export function useVoiceRecorder(): UseVoiceRecorderReturn {
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef(false);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const cleanupTempFile = useCallback((uri: string | null) => {
    if (!uri) {
      return;
    }
    try {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Best-effort cleanup of cache file.
    }
  }, []);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Necesitamos permiso de micrófono para grabar tu voz. También puedes escribir.');
        return false;
      }

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
      activeRef.current = true;
      return true;
    } catch {
      activeRef.current = false;
      setError('No pudimos iniciar el micrófono. Intenta de nuevo o escribe tu solicitud.');
      return false;
    }
  }, [recorder]);

  const stopRecording = useCallback(async (): Promise<VoiceRecordingResult | null> => {
    if (!activeRef.current && !recorderState.isRecording) {
      return null;
    }

    activeRef.current = false;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        setError('No se capturó audio. Intenta grabar de nuevo.');
        return null;
      }

      const file = new File(uri);
      const audioBase64 = await file.base64();
      cleanupTempFile(uri);

      if (!audioBase64) {
        setError('El audio quedó vacío. Intenta grabar de nuevo.');
        return null;
      }

      return {
        audioBase64,
        mimeType: 'audio/mp4',
      };
    } catch {
      setError('No pudimos procesar el audio grabado. Intenta de nuevo.');
      return null;
    } finally {
      try {
        await setAudioModeAsync({ allowsRecording: false });
      } catch {
        // Ignore audio mode reset failure.
      }
    }
  }, [cleanupTempFile, recorder, recorderState.isRecording]);

  const cancelRecording = useCallback(async (): Promise<void> => {
    if (!activeRef.current && !recorderState.isRecording) {
      return;
    }
    activeRef.current = false;
    try {
      await recorder.stop();
      cleanupTempFile(recorder.uri);
    } catch {
      // Ignore cancellation errors.
    } finally {
      try {
        await setAudioModeAsync({ allowsRecording: false });
      } catch {
        // Ignore audio mode reset failure.
      }
    }
  }, [cleanupTempFile, recorder, recorderState.isRecording]);

  return {
    isRecording: recorderState.isRecording,
    durationMs: recorderState.durationMillis,
    isSupported: true,
    inputLabel: null,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
    clearError,
  };
}
