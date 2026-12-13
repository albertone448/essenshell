import { ArrowLeft, Check, RefreshCw, Trash2 } from 'lucide-react-native';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tokens, useTheme } from '@/core/theme';
import { generateScramble } from '@/modules/oncube/utils/scrambleUtils';
import { formatDurationMs } from '@/modules/oncube/utils/timeFormatUtils';
import { AppText, Button, SurfaceCard } from '@/shared/ui';

type TimerPhase = 'idle' | 'holding' | 'running' | 'stopped' | 'saving';

const IGNORED_STOP_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape']);

function nowHighResMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

interface LiveClockDisplayProps {
  running: boolean;
  startTimeMs: number | null;
  staticDurationMs: number;
  color: string;
}

/**
 * Isolated 60fps clock readout driven by requestAnimationFrame and performance.now().
 * Keeping rAF state inside this memoized leaf prevents re-rendering the parent modal while running.
 */
const LiveClockDisplay = memo(function LiveClockDisplay({
  running,
  startTimeMs,
  staticDurationMs,
  color,
}: LiveClockDisplayProps) {
  const [liveMs, setLiveMs] = useState(0);

  useEffect(() => {
    if (!running || startTimeMs === null) {
      return;
    }

    let rafId: number | null = null;
    const tick = () => {
      setLiveMs(Math.max(0, Math.round(nowHighResMs() - startTimeMs)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [running, startTimeMs]);

  const shownMs = running ? liveMs : staticDurationMs;

  return (
    <Text
      accessibilityRole="text"
      accessibilityLabel={`Tiempo ${formatDurationMs(shownMs, { unit: true })}`}
      style={[
        styles.clockText,
        {
          color,
        },
      ]}
    >
      {formatDurationMs(shownMs)}
    </Text>
  );
});

export interface TimerModalProps {
  visible: boolean;
  puzzleId: string;
  puzzleName: string;
  ao5Ms?: number | null;
  onClose: () => void;
  onSaveSolve: (durationMs: number, scramble: string) => Promise<void>;
}

/**
 * Full-screen local cubing timer supporting touch (press-hold -> release to start -> tap to stop)
 * and web keyboard (hold Space -> release to start -> any key to stop), with continuous
 * Save/Discard flow and safe retry on network failure.
 */
export function TimerModal({
  visible,
  puzzleId,
  puzzleName,
  ao5Ms = null,
  onClose,
  onSaveSolve,
}: TimerModalProps) {
  const { colors, reduceMotion } = useTheme();

  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [scramble, setScramble] = useState<string>(() => generateScramble(puzzleId));
  const [startTimeMs, setStartTimeMs] = useState<number | null>(null);
  const [finalDurationMs, setFinalDurationMs] = useState<number>(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);

  const phaseRef = useRef<TimerPhase>('idle');
  const startTimeRef = useRef<number | null>(null);
  const ignoreNextReleaseRef = useRef<boolean>(false);

  const setPhaseSynced = useCallback((next: TimerPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const resetForNextAttempt = useCallback(
    (savedLabel: string | null) => {
      startTimeRef.current = null;
      ignoreNextReleaseRef.current = false;
      setStartTimeMs(null);
      setFinalDurationMs(0);
      setSaveError(null);
      setLastSavedLabel(savedLabel);
      setScramble(generateScramble(puzzleId));
      setPhaseSynced('idle');
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const activeEl = document.activeElement as HTMLElement | null;
        activeEl?.blur?.();
      }
    },
    [puzzleId, setPhaseSynced],
  );

  // Reset session state whenever the modal opens for a puzzle and clear initial button focus on web.
  useEffect(() => {
    if (!visible) {
      return;
    }
    const timer = setTimeout(() => {
      resetForNextAttempt(null);
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const activeEl = document.activeElement as HTMLElement | null;
        activeEl?.blur?.();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, puzzleId, resetForNextAttempt]);

  const handleEnterHold = useCallback(() => {
    if (phaseRef.current !== 'idle') {
      return;
    }
    setSaveError(null);
    setLastSavedLabel(null);
    setPhaseSynced('holding');
  }, [setPhaseSynced]);

  const handleStartFromHold = useCallback(() => {
    if (phaseRef.current !== 'holding') {
      return;
    }
    const now = nowHighResMs();
    startTimeRef.current = now;
    setStartTimeMs(now);
    setFinalDurationMs(0);
    setPhaseSynced('running');
  }, [setPhaseSynced]);

  const handleStopRunning = useCallback(() => {
    if (phaseRef.current !== 'running' || startTimeRef.current === null) {
      return;
    }
    const elapsed = Math.max(1, Math.round(nowHighResMs() - startTimeRef.current));
    startTimeRef.current = null;
    ignoreNextReleaseRef.current = true;
    setStartTimeMs(null);
    setFinalDurationMs(elapsed);
    setSaveError(null);
    setPhaseSynced('stopped');
  }, [setPhaseSynced]);

  const handleClose = useCallback(() => {
    if (phaseRef.current === 'saving') {
      return;
    }
    startTimeRef.current = null;
    ignoreNextReleaseRef.current = false;
    setStartTimeMs(null);
    setPhaseSynced('idle');
    onClose();
  }, [onClose, setPhaseSynced]);

  const handleTouchPressIn = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'running') {
      handleStopRunning();
      return;
    }
    if (current === 'idle') {
      handleEnterHold();
    }
  }, [handleEnterHold, handleStopRunning]);

  const handleTouchPressOut = useCallback(() => {
    if (ignoreNextReleaseRef.current) {
      ignoreNextReleaseRef.current = false;
      return;
    }
    if (phaseRef.current === 'holding') {
      handleStartFromHold();
    }
  }, [handleStartFromHold]);

  // Web keyboard controls in capture phase so Space never triggers focused buttons (e.g. Back).
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const current = phaseRef.current;
      const isSpace = event.code === 'Space' || event.key === ' ';

      if (current === 'running') {
        if (IGNORED_STOP_KEYS.has(event.key)) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        handleStopRunning();
        return;
      }

      if (event.key === 'Escape' && (current === 'idle' || current === 'stopped')) {
        event.preventDefault();
        event.stopPropagation();
        handleClose();
        return;
      }

      if (isSpace && (current === 'idle' || current === 'holding')) {
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) {
          return;
        }
        if (current === 'idle') {
          if (typeof document !== 'undefined') {
            const activeEl = document.activeElement as HTMLElement | null;
            activeEl?.blur?.();
          }
          handleEnterHold();
        }
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const isSpace = event.code === 'Space' || event.key === ' ';

      if (ignoreNextReleaseRef.current) {
        ignoreNextReleaseRef.current = false;
        if (isSpace) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }

      if (isSpace && phaseRef.current === 'holding') {
        event.preventDefault();
        event.stopPropagation();
        handleStartFromHold();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [visible, handleClose, handleEnterHold, handleStartFromHold, handleStopRunning]);

  const handleRegenerateScramble = () => {
    if (phase !== 'idle') {
      return;
    }
    setScramble(generateScramble(puzzleId));
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const activeEl = document.activeElement as HTMLElement | null;
      activeEl?.blur?.();
    }
  };

  const handleSave = async () => {
    if (phase !== 'stopped' || finalDurationMs <= 0) {
      return;
    }

    setSaveError(null);
    setPhaseSynced('saving');
    try {
      await onSaveSolve(finalDurationMs, scramble);
      resetForNextAttempt(formatDurationMs(finalDurationMs, { unit: true }));
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'No pudimos guardar el tiempo. Revisa tu conexión e intenta de nuevo.',
      );
      setPhaseSynced('stopped');
    }
  };

  const handleDiscard = () => {
    if (phase !== 'stopped') {
      return;
    }
    resetForNextAttempt(null);
  };

  const isRunning = phase === 'running';
  const isHolding = phase === 'holding';
  const isStoppedOrSaving = phase === 'stopped' || phase === 'saving';
  const isLongScramble = scramble.length > 90;

  const clockColor = isHolding
    ? colors.success
    : isRunning
      ? colors['brand-text']
      : colors['text-primary'];

  const padBorderColor = isHolding
    ? colors.success
    : isRunning
      ? colors.brand
      : colors['border-subtle'];

  const padBackgroundColor = isHolding
    ? colors['success-subtle']
    : isRunning
      ? colors.surface
      : colors.surface;

  const hintText = isHolding
    ? 'Suelta para iniciar'
    : isRunning
      ? Platform.OS === 'web'
        ? 'Cualquier tecla o toque para detener'
        : 'Toca para detener'
      : Platform.OS === 'web'
        ? 'Mantén Space o presiona aquí y suelta para iniciar'
        : 'Mantén presionado y suelta para iniciar';

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'fade'}
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
        <View style={styles.shell}>
          {/* Top bar (hidden while holding/running to remove distractions) */}
          <View style={styles.topBar}>
            {!isRunning && !isHolding ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Volver al cubo"
                disabled={phase === 'saving'}
                onPress={handleClose}
                style={({ pressed }) => [
                  styles.backBtn,
                  {
                    backgroundColor: pressed ? colors['surface-sunken'] : 'transparent',
                  },
                ]}
              >
                <ArrowLeft
                  size={tokens.icon.size.md}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['text-primary']}
                />
                <AppText variant="label">Volver al cubo</AppText>
              </Pressable>
            ) : (
              <View style={styles.topBarPlaceholder} />
            )}

            <View style={styles.topPills}>
              {!isRunning && !isHolding ? (
                <View
                  style={[
                    styles.ao5Pill,
                    {
                      backgroundColor: colors['surface-sunken'],
                      borderColor: colors['border-subtle'],
                    },
                  ]}
                >
                  <AppText variant="caption" tone="secondary" style={styles.tabular}>
                    Ao5 · {ao5Ms !== null ? formatDurationMs(ao5Ms, { unit: true }) : '—'}
                  </AppText>
                </View>
              ) : null}

              <View
                style={[
                  styles.puzzlePill,
                  {
                    backgroundColor: colors['brand-subtle'],
                  },
                ]}
              >
                <AppText variant="caption" tone="brand">
                  {puzzleName}
                </AppText>
              </View>
            </View>
          </View>

          {/* Scramble block (hidden while holding/running) */}
          <View style={styles.scrambleSection}>
            {!isRunning && !isHolding ? (
              <SurfaceCard style={styles.scrambleCard}>
                <View style={styles.scrambleHeader}>
                  <AppText variant="overline" tone="brand">
                    SCRAMBLE
                  </AppText>
                  {phase === 'idle' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Regenerar scramble"
                      onPress={handleRegenerateScramble}
                      style={({ pressed }) => [
                        styles.regenBtn,
                        {
                          backgroundColor: pressed ? colors['surface-sunken'] : 'transparent',
                        },
                      ]}
                    >
                      <RefreshCw
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['brand-text']}
                      />
                      <AppText variant="caption" tone="brand">
                        Otro scramble
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  style={isLongScramble ? styles.scrambleScroll : undefined}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={isLongScramble}
                >
                  <AppText
                    variant={isLongScramble ? 'body-strong' : 'title-3'}
                    selectable
                    style={isLongScramble ? styles.scrambleTextCompact : styles.scrambleText}
                  >
                    {scramble}
                  </AppText>
                </ScrollView>
              </SurfaceCard>
            ) : null}
          </View>

          {/* Interactive timer pad */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isRunning
                ? 'Detener cronómetro'
                : isHolding
                  ? 'Soltar para iniciar cronómetro'
                  : 'Mantener presionado para iniciar cronómetro'
            }
            disabled={isStoppedOrSaving}
            onPressIn={handleTouchPressIn}
            onPressOut={handleTouchPressOut}
            style={[
              styles.timerPad,
              {
                backgroundColor: padBackgroundColor,
                borderColor: padBorderColor,
              },
            ]}
          >
            <LiveClockDisplay
              running={isRunning}
              startTimeMs={startTimeMs}
              staticDurationMs={finalDurationMs}
              color={clockColor}
            />

            {!isStoppedOrSaving ? (
              <AppText
                variant="body-sm"
                tone={isHolding ? 'success' : 'secondary'}
                style={styles.hintText}
              >
                {hintText}
              </AppText>
            ) : (
              <AppText variant="body-sm" tone="secondary" style={styles.hintText}>
                Guarda o descarta para continuar
              </AppText>
            )}

            {phase === 'idle' && lastSavedLabel ? (
              <AppText variant="caption" tone="tertiary" style={styles.savedNote}>
                Guardado: {lastSavedLabel}
              </AppText>
            ) : null}
          </Pressable>

          {/* Post-solve Save / Discard controls */}
          <View style={styles.footer}>
            {saveError ? (
              <SurfaceCard variant="sunken" style={styles.errorCard}>
                <AppText variant="body-sm" tone="error">
                  {saveError}
                </AppText>
              </SurfaceCard>
            ) : null}

            {isStoppedOrSaving ? (
              <View style={styles.actionRow}>
                <Button
                  label="Descartar"
                  variant="secondary"
                  disabled={phase === 'saving'}
                  icon={
                    <Trash2
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-primary']}
                    />
                  }
                  style={styles.actionBtn}
                  onPress={handleDiscard}
                />
                <Button
                  label="Guardar"
                  variant="primary"
                  loading={phase === 'saving'}
                  icon={
                    <Check
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-on-brand']}
                    />
                  }
                  style={styles.actionBtn}
                  onPress={() => {
                    void handleSave();
                  }}
                />
              </View>
            ) : (
              <View style={styles.footerSpacer} />
            )}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: tokens.space['4'],
    paddingVertical: tokens.space['4'],
    gap: tokens.space['4'],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: tokens.layout.minTouchTarget,
  },
  topBarPlaceholder: {
    height: tokens.layout.minTouchTarget,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['2'],
    marginLeft: -tokens.space['2'],
    borderRadius: tokens.radius.md,
  },
  topPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  ao5Pill: {
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  puzzlePill: {
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
    borderRadius: tokens.radius.full,
  },
  scrambleSection: {
    minHeight: 96,
    justifyContent: 'center',
  },
  scrambleCard: {
    gap: tokens.space['2'],
  },
  scrambleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    minHeight: 36,
    paddingHorizontal: tokens.space['2'],
    borderRadius: tokens.radius.sm,
  },
  scrambleScroll: {
    maxHeight: 112,
  },
  scrambleText: {
    fontFamily: tokens.font.family.mono,
    lineHeight: 28,
  },
  scrambleTextCompact: {
    fontFamily: tokens.font.family.mono,
    lineHeight: 24,
  },
  timerPad: {
    flex: 1,
    minHeight: 240,
    borderRadius: tokens.radius.xl,
    borderWidth: tokens.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.space['5'],
    paddingVertical: tokens.space['6'],
    gap: tokens.space['3'],
  },
  clockText: {
    fontFamily: tokens.font.family.mono,
    fontSize: 64,
    lineHeight: 74,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  hintText: {
    textAlign: 'center',
  },
  savedNote: {
    marginTop: tokens.space['1'],
  },
  footer: {
    gap: tokens.space['3'],
    minHeight: tokens.layout.minTouchTarget + tokens.space['2'],
    justifyContent: 'flex-end',
  },
  errorCard: {
    padding: tokens.space['3'],
  },
  actionRow: {
    flexDirection: 'row',
    gap: tokens.space['3'],
  },
  actionBtn: {
    flex: 1,
  },
  footerSpacer: {
    height: tokens.layout.minTouchTarget,
  },
});
