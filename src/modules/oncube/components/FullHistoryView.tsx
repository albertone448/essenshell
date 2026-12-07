import { ArrowLeft, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import {
  type OnCubePuzzleOverview,
  type OnCubePuzzleStats,
  type OnCubeSolve,
} from '@/modules/oncube/types';
import { computeAo5Ms, computeMo3Ms } from '@/modules/oncube/utils/statsUtils';
import { formatDurationMs, formatRelativeTimeEs } from '@/modules/oncube/utils/timeFormatUtils';
import { AppText, Button, SurfaceCard } from '@/shared/ui';

export interface FullHistoryViewProps {
  puzzle: OnCubePuzzleOverview;
  stats: OnCubePuzzleStats;
  solves: readonly OnCubeSolve[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  onBack: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onRequestDeleteSolve: (solve: OnCubeSolve) => void;
}

/** Full solve history view displaying PB, Ao5, Mo3, paginated solves with scrambles, and deletion. */
export function FullHistoryView({
  puzzle,
  stats,
  solves,
  loading,
  loadingMore,
  hasMore,
  error,
  onBack,
  onRetry,
  onLoadMore,
  onRequestDeleteSolve,
}: FullHistoryViewProps) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const isCompact = width < tokens.breakpoint.medium;

  const durations = solves.map((item) => item.duration_ms);
  const ao5Ms = computeAo5Ms(durations);
  const mo3Ms = computeMo3Ms(durations);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Volver a ${puzzle.puzzle_name}`}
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
          <AppText variant="label">{puzzle.puzzle_name}</AppText>
        </Pressable>
      </View>

      <View style={styles.titleBlock}>
        <AppText variant="title-1">Historial · {puzzle.puzzle_name}</AppText>
        <AppText variant="body-sm" tone="secondary">
          {stats.solve_count === 0
            ? 'Sin tiempos guardados'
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

      {/* PB, Ao5, Mo3 summary cards */}
      <View style={[styles.metricsGrid, isCompact ? styles.metricsStack : undefined]}>
        <SurfaceCard style={styles.metricCard}>
          <AppText variant="overline" tone="brand">
            PB
          </AppText>
          <AppText variant="title-2" style={styles.tabular}>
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
          <AppText variant="title-2" style={styles.tabular}>
            {ao5Ms !== null ? formatDurationMs(ao5Ms, { unit: true }) : '—'}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {ao5Ms !== null ? 'Últimos 5 sin mejor ni peor' : 'Requiere 5 tiempos'}
          </AppText>
        </SurfaceCard>

        <SurfaceCard style={styles.metricCard}>
          <AppText variant="overline" tone="brand">
            MO3
          </AppText>
          <AppText variant="title-2" style={styles.tabular}>
            {mo3Ms !== null ? formatDurationMs(mo3Ms, { unit: true }) : '—'}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {mo3Ms !== null ? 'Promedio últimos 3' : 'Requiere 3 tiempos'}
          </AppText>
        </SurfaceCard>
      </View>

      {/* Solves list with scrambles */}
      <SurfaceCard style={styles.listCard}>
        {loading && solves.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : solves.length === 0 ? (
          <AppText variant="body-sm" tone="secondary">
            Todavía no hay tiempos registrados para {puzzle.puzzle_name}.
          </AppText>
        ) : (
          <View style={styles.list}>
            {solves.map((solve, index) => {
              const isPb = stats.pb_ms !== null && solve.duration_ms === stats.pb_ms;
              const solveNumber = Math.max(1, stats.solve_count - index);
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
                    <View style={styles.solveMetaRow}>
                      <AppText variant="caption" tone="tertiary" style={styles.tabular}>
                        #{solveNumber}
                      </AppText>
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
                      <AppText variant="caption" tone="secondary">
                        · {formatRelativeTimeEs(solve.created_at)}
                      </AppText>
                    </View>

                    <AppText variant="caption" tone="secondary" selectable style={styles.scramble}>
                      {solve.scramble}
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

        {hasMore ? (
          <View style={styles.loadMoreRow}>
            <Button
              label="Cargar más"
              variant="secondary"
              loading={loadingMore}
              onPress={onLoadMore}
            />
          </View>
        ) : null}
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
  metricsGrid: {
    flexDirection: 'row',
    gap: tokens.space['3'],
  },
  metricsStack: {
    flexWrap: 'wrap',
  },
  metricCard: {
    flex: 1,
    minWidth: 100,
    gap: tokens.space['1'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  listCard: {
    gap: tokens.space['3'],
  },
  loadingBox: {
    paddingVertical: tokens.space['6'],
    alignItems: 'center',
  },
  list: {
    gap: tokens.space['0'],
  },
  solveRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: tokens.space['3'],
    gap: tokens.space['3'],
  },
  solveInfo: {
    flex: 1,
    gap: tokens.space['1'],
  },
  solveMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  pbBadge: {
    paddingHorizontal: tokens.space['2'],
    paddingVertical: tokens.space['0.5'],
    borderRadius: tokens.radius.full,
  },
  scramble: {
    fontFamily: tokens.font.family.mono,
  },
  deleteBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radius.md,
  },
  loadMoreRow: {
    alignItems: 'center',
    paddingTop: tokens.space['2'],
  },
});
