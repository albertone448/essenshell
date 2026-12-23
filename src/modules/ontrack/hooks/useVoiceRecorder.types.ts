export interface VoiceRecordingResult {
  audioBase64: string;
  mimeType: string;
}

export interface UseVoiceRecorderReturn {
  isRecording: boolean;
  durationMs: number;
  isSupported: boolean;
  inputLabel: string | null;
  error: string | null;
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<VoiceRecordingResult | null>;
  cancelRecording: () => Promise<void>;
  clearError: () => void;
}
