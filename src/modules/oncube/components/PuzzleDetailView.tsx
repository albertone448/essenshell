import { ArrowLeft, History, Timer, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import {
  type OnCubePuzzleOverview,
  type OnCubePuzzleStats,
  type OnCubeSolve,
} from '@/modules/oncube/types';
import { computeAo5Ms } from '@/modules/oncube/utils/statsUtils';
import { formatDurationMs, formatRelativeTimeEs } from '@/modules/oncube/utils/timeFormatUtils';
import { AppText, Button, SurfaceCard } from '@/shared/ui';

export interface PuzzleDetailViewProps {
  puzzle: OnCubePuzzleOverview;
  stats: OnCubePuzzleStats;
  solves: readonly OnCubeSolve[];
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onRetry: () => void;
  onOpenTimer: () => void;
  onOpenHistory: () => void;
  onRequestDeleteSolve: (solve: OnCubeSolve) => void;
}

/** Clean single-screen view for a selected puzzle: PB, Ao5, Start timer, and latest 5 solves. */
export function PuzzleDetailView({
  puzzle,
  stats,
  solves,
  loading,
  error,
  onBack,
  onRetry,
  onOpenTimer,
  onOpenHistory,
  onRequestDeleteSolve,
}: PuzzleDetailViewProps) {
  const { colors } = useTheme();

  const recentFive = solves.slice(0, 5);
  const ao5Ms = computeAo5Ms(solves.map((item) => item.duration_ms));

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver a cubos"
          onPress={onBack}
          style={({ pressed }) => [
            styles.backButton,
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
          <AppText variant="label">Cubos</AppText>
        </Pressable>
      </View>

      <View style={styles.titleBlock}>
        <AppText variant="title-1">{puzzle.puzzle_name}</AppText>
        <AppText variant="body-sm" tone="secondary">
          {stats.solve_count === 0
            ? 'Sin tiempos registrados'
            : stats.solve_count === 1
              ? '1 tiempo guardado'
              : `${stats.solve_count} tiempos guardados`}
        </AppText>
      </View>

      {error ? (
        <SurfaceCard variant="sunken" style={styles.errorBanner}>
          <AppText variant="body-sm" tone="error" style={styles.flexOne}>
            {error}
          </AppText>
          <Button label="Reintentar" variant="secondary" onPress={onRetry} />
        </SurfaceCard>
      ) : null}

      {/* PB & Ao5 cards */}
      <View style={styles.metricsRow}>
        <SurfaceCard style={styles.metricCard}>
          <AppText variant="overline" tone="brand">
            PB
          </AppText>
          <AppText variant="title-1" style={styles.tabular}>
            {stats.pb_ms !== null ? formatDurationMs(stats.pb_ms, { unit: true }) : '—'}
          </AppText>
          <AppText variant="caption" tone="secondary">
            Mejor tiempo
          </AppText>
        </SurfaceCard>

        <SurfaceCard style={styles.metricCard}>
          <AppText variant="overline" tone="brand">
            AO5
          </AppText>
          <AppText variant="title-1" style={styles.tabular}>
            {ao5Ms !== null ? formatDurationMs(ao5Ms, { unit: true }) : '—'}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {ao5Ms !== null ? 'Últimos 5 sin mejor ni peor' : 'Requiere 5 tiempos'}
          </AppText>
        </SurfaceCard>
      </View>

      {/* Primary CTA */}
      <Button
        label="Tomar tiempo"
        variant="primary"
        fullWidth
        icon={
          <Timer
            size={tokens.icon.size.md}
            strokeWidth={tokens.icon.strokeWidth}
            color={colors['text-on-brand']}
          />
        }
        onPress={onOpenTimer}
      />

      {/* Quick history (latest 5) */}
      <SurfaceCard style={styles.historyCard}>
        <View style={styles.historyHeader}>
          <AppText variant="title-3">Últimos tiempos</AppText>
          {stats.solve_count > 0 ? (
            <Button
              label="Ver historial completo"
              variant="text"
              icon={
                <History
                  size={tokens.icon.size.sm}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['brand-text']}
                />
              }
              onPress={onOpenHistory}
            />
          ) : null}
        </View>

        {loading && recentFive.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : recentFive.length === 0 ? (
          <AppText variant="body-sm" tone="secondary">
            Aún no tienes tiempos en {puzzle.puzzle_name}. Pulsa &quot;Tomar tiempo&quot; para
            empezar tu sesión.
          </AppText>
        ) : (
          <View style={styles.solveList}>
            {recentFive.map((solve, index) => {
              const isPb = stats.pb_ms !== null && solve.duration_ms === stats.pb_ms;
              return (
                <View
                  key={solve.id}
                  style={[
                    styles.solveRow,
                    index > 0
                      ? {
                          borderTopWidth: tokens.border.hairline,
                          borderTopColor: colors['border-subtle'],
                        }
                      : undefined,
                  ]}
                >
                  <View style={styles.solveInfo}>
                    <View style={styles.solveTimeRow}>
                      <AppText variant="body-strong" style={styles.tabular}>
                        {formatDurationMs(solve.duration_ms, { unit: true })}
                      </AppText>
                      {isPb ? (
                        <View style={[styles.pbBadge, { backgroundColor: colors['brand-subtle'] }]}>
                          <AppText variant="caption" tone="brand">
                            PB
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    <AppText variant="caption" tone="secondary">
                      {formatRelativeTimeEs(solve.created_at)}
                    </AppText>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar tiempo ${formatDurationMs(solve.duration_ms, { unit: true })}`}
                    onPress={() => onRequestDeleteSolve(solve)}
                    style={({ pressed }) => [
                      styles.deleteBtn,
                      {
                        backgroundColor: pressed ? colors['error-subtle'] : 'transparent',
                      },
                    ]}
                  >
                    <Trash2
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-tertiary']}
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['5'],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['2'],
    marginLeft: -tokens.space['2'],
    borderRadius: tokens.radius.md,
  },
  titleBlock: {
    gap: tokens.space['1'],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
  },
  flexOne: {
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: tokens.space['3'],
  },
  metricCard: {
    flex: 1,
    gap: tokens.space['1'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  historyCard: {
    gap: tokens.space['3'],
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  loadingBox: {
    paddingVertical: tokens.space['6'],
    alignItems: 'center',
  },
  solveList: {
    gap: tokens.space['0'],
  },
  solveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: tokens.space['3'],
    gap: tokens.space['3'],
  },
  solveInfo: {
    flex: 1,
    gap: tokens.space['0.5'],
  },
  solveTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  pbBadge: {
    paddingHorizontal: tokens.space['2'],
    paddingVertical: tokens.space['0.5'],
    borderRadius: tokens.radius.full,
  },
  deleteBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.md,
  },
});
