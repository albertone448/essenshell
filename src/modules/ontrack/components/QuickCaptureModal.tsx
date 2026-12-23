import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckSquare,
  Mic,
  Pencil,
  Repeat,
  Sparkles,
  Square,
  Tag,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { resolveCategorySwatch } from '@/modules/ontrack/components/colorHelpers';
import { useVoiceRecorder } from '@/modules/ontrack/hooks/useVoiceRecorder';
import { interpretOnTrackQuickCapture } from '@/modules/ontrack/services/quickCaptureService';
import { type OnTrackItemKind, type OnTrackType } from '@/modules/ontrack/types';
import { formatAlertConfigEs } from '@/modules/ontrack/utils/alertUtils';
import { formatDateHeadingEs, formatTime12hEs } from '@/modules/ontrack/utils/dateUtils';
import { type OnTrackQuickCaptureDraft } from '@/modules/ontrack/utils/quickCaptureUtils';
import { classifyCadence, formatRRuleEs } from '@/modules/ontrack/utils/rruleUtils';
import { AppText, Button, StatusBadge, SurfaceCard, TextField } from '@/shared/ui';

export interface QuickCaptureModalProps {
  visible: boolean;
  activeTypes: readonly OnTrackType[];
  todayIso: string;
  defaultAlertTime: string;
  onClose: () => void;
  onSaveDraft: (draft: OnTrackQuickCaptureDraft) => Promise<void>;
  onEditInForm: (draft: OnTrackQuickCaptureDraft) => void;
  onOpenManualForm: () => void;
}

const MAX_RECORDING_MS = 45_000;

function formatRecordingTimer(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Natural-language quick capture modal for OnTrack (voice + text on Android and Web).
 * Always enforces a human-in-the-loop preview step before persisting to Supabase.
 */
export function QuickCaptureModal({
  visible,
  activeTypes,
  todayIso,
  defaultAlertTime,
  onClose,
  onSaveDraft,
  onEditInForm,
  onOpenManualForm,
}: QuickCaptureModalProps) {
  const { width } = useWindowDimensions();
  const { colors, colorScheme, reduceMotion } = useTheme();
  const isDesktop = width >= tokens.breakpoint.medium;

  const recorder = useVoiceRecorder();
  const [inputText, setInputText] = useState('');
  const [interpreting, setInterpreting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<OnTrackQuickCaptureDraft | null>(null);
  const [typePickerOpen, setTypePickerOpen] = useState(false);

  const autoStoppedRef = useRef(false);

  const handleClose = useCallback(() => {
    if (saving || interpreting) {
      return;
    }
    void recorder.cancelRecording();
    onClose();
  }, [interpreting, onClose, recorder, saving]);

  const handleInterpretText = useCallback(async () => {
    const trimmed = inputText.trim();
    if (!trimmed || interpreting) {
      return;
    }
    setErrorMessage(null);
    recorder.clearError();
    setInterpreting(true);
    try {
      const nextDraft = await interpretOnTrackQuickCapture({
        text: trimmed,
        activeTypes,
        todayIso,
      });
      setDraft(nextDraft);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No pudimos interpretar tu solicitud. Intenta de nuevo o usa el formulario manual.',
      );
    } finally {
      setInterpreting(false);
    }
  }, [activeTypes, inputText, interpreting, recorder, todayIso]);

  const handleStopAndInterpretVoice = useCallback(async () => {
    if (interpreting) {
      return;
    }
    setErrorMessage(null);
    const clip = await recorder.stopRecording();
    if (!clip) {
      return;
    }

    setInterpreting(true);
    try {
      const nextDraft = await interpretOnTrackQuickCapture({
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        text: inputText.trim() || undefined,
        activeTypes,
        todayIso,
      });
      setDraft(nextDraft);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No pudimos interpretar el audio. Intenta de nuevo o escribe tu solicitud.',
      );
    } finally {
      setInterpreting(false);
    }
  }, [activeTypes, inputText, interpreting, recorder, todayIso]);

  // Auto-stop recording cleanly if user reaches the 45-second speech cap.
  useEffect(() => {
    if (
      recorder.isRecording &&
      recorder.durationMs >= MAX_RECORDING_MS &&
      !autoStoppedRef.current
    ) {
      autoStoppedRef.current = true;
      void handleStopAndInterpretVoice();
    }
    if (!recorder.isRecording) {
      autoStoppedRef.current = false;
    }
  }, [handleStopAndInterpretVoice, recorder.durationMs, recorder.isRecording]);

  const handleStartVoice = useCallback(async () => {
    if (interpreting || saving) {
      return;
    }
    setErrorMessage(null);
    await recorder.startRecording();
  }, [interpreting, recorder, saving]);

  const handleCancelVoice = useCallback(async () => {
    await recorder.cancelRecording();
  }, [recorder]);

  const handleToggleKind = (nextKind: OnTrackItemKind) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextDate = nextKind === 'event' && prev.dueDate === null ? todayIso : prev.dueDate;
      return {
        ...prev,
        kind: nextKind,
        dueDate: nextDate,
      };
    });
  };

  const handleSelectType = (nextTypeId: string | null) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        typeId: nextTypeId,
      };
    });
    setTypePickerOpen(false);
  };

  const handleConfirmSave = async () => {
    if (!draft || saving) {
      return;
    }
    setErrorMessage(null);
    setSaving(true);
    try {
      await onSaveDraft(draft);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No pudimos guardar el elemento. Intenta de nuevo.',
      );
    } finally {
      setSaving(false);
    }
  };

  const matchedType = draft?.typeId
    ? (activeTypes.find((t) => t.id === draft.typeId) ?? null)
    : null;

  const typeSwatch = matchedType ? resolveCategorySwatch(matchedType.color, colorScheme) : null;
  const activeError = errorMessage ?? recorder.error;
  const isBusy = interpreting || saving;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={handleClose}
    >
      <View style={[styles.backdrop, isDesktop ? styles.backdropCenter : styles.backdropBottom]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar captura rápida"
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
        />

        <View
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            {
              backgroundColor: colors['surface-raised'],
              borderColor: colors['border-subtle'],
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors['border-subtle'] }]}>
            <View style={styles.headerTitleGroup}>
              <View style={[styles.headerBadge, { backgroundColor: colors['brand-subtle'] }]}>
                <Sparkles
                  size={tokens.icon.size.sm}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['brand-text']}
                />
              </View>
              <View style={styles.headerCopy}>
                <AppText variant="title-2">
                  {draft ? 'Revisa antes de guardar' : 'Captura rápida'}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {draft ? 'OnTrack · Confirmación' : 'Dicta o escribe para OnTrack'}
                </AppText>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              disabled={isBusy}
              onPress={handleClose}
              style={styles.closeBtn}
            >
              <X
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-secondary']}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {activeError ? (
              <SurfaceCard variant="sunken" style={styles.errorCard}>
                <AppText variant="body-sm" tone="error">
                  {activeError}
                </AppText>
              </SurfaceCard>
            ) : null}

            {/* Step 1: Voice or Text input */}
            {!draft ? (
              <View style={styles.stepStack}>
                {/* Voice capture control */}
                {recorder.isSupported ? (
                  recorder.isRecording ? (
                    <SurfaceCard
                      variant="sunken"
                      style={[styles.recordingCard, { borderColor: colors.error }]}
                    >
                      <View style={styles.recordingStatusRow}>
                        <View style={[styles.recordingDot, { backgroundColor: colors.error }]} />
                        <AppText variant="body-strong">Escuchando…</AppText>
                        <AppText variant="caption" tone="secondary" style={styles.tabular}>
                          {formatRecordingTimer(recorder.durationMs)}
                        </AppText>
                      </View>
                      {recorder.inputLabel ? (
                        <AppText variant="caption" tone="tertiary" numberOfLines={1}>
                          Micrófono: {recorder.inputLabel}
                        </AppText>
                      ) : null}
                      <View style={styles.recordingActions}>
                        <Button
                          label="Cancelar"
                          variant="secondary"
                          onPress={() => void handleCancelVoice()}
                          style={styles.flexOne}
                        />
                        <Button
                          label="Interpretar"
                          variant="primary"
                          icon={
                            <Square
                              size={tokens.icon.size.sm}
                              strokeWidth={tokens.icon.strokeWidth}
                              color={colors['text-on-brand']}
                            />
                          }
                          onPress={() => void handleStopAndInterpretVoice()}
                          style={styles.flexOne}
                        />
                      </View>
                    </SurfaceCard>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Grabar nota de voz"
                      disabled={isBusy}
                      onPress={() => void handleStartVoice()}
                      style={({ pressed }) => [
                        styles.voiceTrigger,
                        {
                          backgroundColor: pressed ? colors['brand-subtle'] : colors.surface,
                          borderColor: colors.brand,
                          opacity: isBusy ? 0.6 : 1,
                        },
                      ]}
                    >
                      <View style={[styles.micCircle, { backgroundColor: colors.brand }]}>
                        <Mic
                          size={tokens.icon.size.md}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={colors['text-on-brand']}
                        />
                      </View>
                      <View style={styles.flexOne}>
                        <AppText variant="body-strong">Dictar con voz</AppText>
                        <AppText variant="caption" tone="secondary">
                          Toca para grabar y luego detén para interpretar
                        </AppText>
                      </View>
                    </Pressable>
                  )
                ) : null}

                {/* Text input */}
                <TextField
                  label="O escríbelo en una frase"
                  value={inputText}
                  onChangeText={(next) => {
                    setInputText(next);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Ej. Pedir Coca-Cola mañana a las 8"
                  multiline
                  numberOfLines={3}
                  maxLength={600}
                  editable={!isBusy && !recorder.isRecording}
                  style={styles.textArea}
                />

                {interpreting ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color={colors.brand} />
                    <AppText variant="body-sm" tone="secondary">
                      Interpretando con IA…
                    </AppText>
                  </View>
                ) : null}

                <View style={styles.primaryActions}>
                  <Button
                    label="Interpretar"
                    variant="primary"
                    loading={interpreting}
                    disabled={recorder.isRecording || !inputText.trim()}
                    icon={
                      <Sparkles
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-on-brand']}
                      />
                    }
                    onPress={() => void handleInterpretText()}
                  />
                  <Button
                    label="Usar formulario manual"
                    variant="text"
                    disabled={isBusy || recorder.isRecording}
                    onPress={() => {
                      onClose();
                      onOpenManualForm();
                    }}
                  />
                </View>
              </View>
            ) : (
              /* Step 2: Human-in-the-loop preview */
              <View style={styles.stepStack}>
                {/* Quick Tarea / Evento toggle */}
                <View
                  style={[
                    styles.kindSwitchRow,
                    {
                      backgroundColor: colors['surface-sunken'],
                      borderColor: colors['border-subtle'],
                    },
                  ]}
                >
                  {(
                    [
                      { value: 'task', label: 'Tarea', Icon: CheckSquare },
                      { value: 'event', label: 'Evento', Icon: Calendar },
                    ] as const
                  ).map(({ value, label, Icon }) => {
                    const selected = draft.kind === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        disabled={saving}
                        onPress={() => handleToggleKind(value)}
                        style={[
                          styles.kindOption,
                          selected
                            ? {
                                backgroundColor: colors['surface-raised'],
                                borderColor: colors.brand,
                              }
                            : undefined,
                        ]}
                      >
                        <Icon
                          size={tokens.icon.size.sm}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={selected ? colors['brand-text'] : colors['text-secondary']}
                        />
                        <AppText variant="label" tone={selected ? 'brand' : 'secondary'}>
                          {label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Interpreted item card */}
                <SurfaceCard style={styles.previewCard}>
                  <AppText variant="title-2">{draft.title}</AppText>

                  <View style={styles.metaList}>
                    {/* Date & Time */}
                    <View style={styles.metaRow}>
                      <Calendar
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-secondary']}
                      />
                      <AppText variant="body-sm" tone="secondary">
                        {draft.dueDate
                          ? `${formatDateHeadingEs(draft.dueDate, todayIso)}${
                              draft.dueTime
                                ? ` · ${formatTime12hEs(draft.dueTime)}`
                                : ' · Todo el día'
                            }`
                          : 'Sin fecha'}
                      </AppText>
                    </View>

                    {/* Type (tap to change inline in 1 tap) */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Cambiar tipo"
                      disabled={saving || activeTypes.length === 0}
                      onPress={() => setTypePickerOpen((prev) => !prev)}
                      style={styles.metaRow}
                    >
                      <Tag
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-secondary']}
                      />
                      {matchedType && typeSwatch ? (
                        <View style={styles.typePill}>
                          <View style={[styles.typeDot, { backgroundColor: typeSwatch.strong }]} />
                          <AppText variant="body-sm">{matchedType.name}</AppText>
                        </View>
                      ) : (
                        <AppText variant="body-sm" tone="tertiary">
                          Sin tipo
                        </AppText>
                      )}
                      {activeTypes.length > 0 ? (
                        <AppText variant="caption" tone="brand" style={styles.changeTypeHint}>
                          Cambiar
                        </AppText>
                      ) : null}
                    </Pressable>

                    {typePickerOpen && activeTypes.length > 0 ? (
                      <View style={styles.typeChipsWrap}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleSelectType(null)}
                          style={[
                            styles.typeChip,
                            {
                              backgroundColor:
                                draft.typeId === null ? colors['brand-subtle'] : colors.surface,
                              borderColor:
                                draft.typeId === null ? colors.brand : colors['border-subtle'],
                            },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            tone={draft.typeId === null ? 'brand' : 'secondary'}
                          >
                            Sin tipo
                          </AppText>
                        </Pressable>
                        {activeTypes.map((typeItem) => {
                          const swatch = resolveCategorySwatch(typeItem.color, colorScheme);
                          const selected = draft.typeId === typeItem.id;
                          return (
                            <Pressable
                              key={typeItem.id}
                              accessibilityRole="button"
                              onPress={() => handleSelectType(typeItem.id)}
                              style={[
                                styles.typeChip,
                                {
                                  backgroundColor: selected ? swatch.tint : colors.surface,
                                  borderColor: selected ? swatch.strong : colors['border-subtle'],
                                },
                              ]}
                            >
                              <View style={[styles.typeDot, { backgroundColor: swatch.strong }]} />
                              <AppText variant="caption">{typeItem.name}</AppText>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}

                    {/* Recurrence */}
                    {draft.rrule ? (
                      <View style={styles.metaRow}>
                        <Repeat
                          size={tokens.icon.size.sm}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={colors['text-secondary']}
                        />
                        <AppText variant="body-sm" tone="secondary" style={styles.flexOne}>
                          {formatRRuleEs(draft.rrule)}
                        </AppText>
                        <StatusBadge
                          label={classifyCadence(draft.rrule) === 'routine' ? 'Rutina' : 'Puntual'}
                          variant={classifyCadence(draft.rrule) === 'routine' ? 'neutral' : 'info'}
                        />
                      </View>
                    ) : null}

                    {/* Alerts */}
                    {draft.alertsConfig.length > 0 ? (
                      <View style={styles.metaRow}>
                        <Bell
                          size={tokens.icon.size.sm}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={colors['text-secondary']}
                        />
                        <AppText variant="body-sm" tone="secondary" style={styles.flexOne}>
                          {draft.alertsConfig
                            .map((a) => formatAlertConfigEs(a, defaultAlertTime))
                            .join(' · ')}
                        </AppText>
                      </View>
                    ) : null}
                  </View>

                  {draft.notes ? (
                    <View
                      style={[
                        styles.notesBox,
                        {
                          backgroundColor: colors['surface-sunken'],
                          borderColor: colors['border-subtle'],
                        },
                      ]}
                    >
                      <AppText variant="caption" tone="tertiary">
                        Notas
                      </AppText>
                      <AppText variant="body-sm">{draft.notes}</AppText>
                    </View>
                  ) : null}
                </SurfaceCard>

                {draft.transcript ? (
                  <AppText variant="caption" tone="tertiary">
                    Escuchado: “{draft.transcript}”
                  </AppText>
                ) : null}

                <View style={styles.previewActions}>
                  <Button
                    label="Guardar"
                    variant="primary"
                    loading={saving}
                    icon={
                      <Check
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-on-brand']}
                      />
                    }
                    onPress={() => void handleConfirmSave()}
                  />
                  <View style={styles.secondaryRow}>
                    <Button
                      label="Volver"
                      variant="text"
                      disabled={saving}
                      icon={
                        <ArrowLeft
                          size={tokens.icon.size.sm}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={colors['text-secondary']}
                        />
                      }
                      onPress={() => {
                        setErrorMessage(null);
                        setTypePickerOpen(false);
                        setDraft(null);
                      }}
                      style={styles.flexOne}
                    />
                    <Button
                      label="Editar"
                      variant="secondary"
                      disabled={saving}
                      icon={
                        <Pencil
                          size={tokens.icon.size.sm}
                          strokeWidth={tokens.icon.strokeWidth}
                          color={colors['text-primary']}
                        />
                      }
                      onPress={() => {
                        const current = draft;
                        onClose();
                        onEditInForm(current);
                      }}
                      style={styles.flexOne}
                    />
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.5)',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space['4'],
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxHeight: '88%',
    borderWidth: tokens.border.hairline,
    overflow: 'hidden',
  },
  sheetDesktop: {
    maxWidth: 520,
    borderRadius: tokens.radius.lg,
  },
  sheetMobile: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.space['5'],
    paddingVertical: tokens.space['4'],
    borderBottomWidth: tokens.border.hairline,
    gap: tokens.space['3'],
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    flex: 1,
  },
  headerBadge: {
    width: 36,
    height: 36,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
    gap: tokens.space['0.5'],
  },
  closeBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.full,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: tokens.space['5'],
    paddingTop: tokens.space['4'],
    paddingBottom: tokens.space['6'],
    gap: tokens.space['4'],
  },
  errorCard: {
    padding: tokens.space['3'],
  },
  stepStack: {
    gap: tokens.space['4'],
  },
  voiceTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    padding: tokens.space['3'],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    minHeight: 64,
  },
  micCircle: {
    width: 44,
    height: 44,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingCard: {
    gap: tokens.space['3'],
    borderWidth: tokens.border.strong,
  },
  recordingStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: tokens.radius.full,
  },
  recordingActions: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space['2'],
    paddingVertical: tokens.space['1'],
  },
  primaryActions: {
    gap: tokens.space['2'],
  },
  kindSwitchRow: {
    flexDirection: 'row',
    padding: tokens.space['1'],
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    gap: tokens.space['1'],
  },
  kindOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space['2'],
    minHeight: 40,
    borderRadius: tokens.radius.sm,
    borderWidth: tokens.border.hairline,
    borderColor: 'transparent',
  },
  previewCard: {
    gap: tokens.space['3'],
  },
  metaList: {
    gap: tokens.space['2'],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  typeDot: {
    width: 8,
    height: 8,
    borderRadius: tokens.radius.full,
  },
  changeTypeHint: {
    marginLeft: 'auto',
  },
  typeChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
    paddingLeft: tokens.space['6'],
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
    minHeight: 32,
  },
  notesBox: {
    padding: tokens.space['3'],
    borderRadius: tokens.radius.sm,
    borderWidth: tokens.border.hairline,
    gap: tokens.space['1'],
  },
  previewActions: {
    gap: tokens.space['2'],
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  flexOne: {
    flex: 1,
  },
});
