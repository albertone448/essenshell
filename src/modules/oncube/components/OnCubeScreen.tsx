import { ChevronRight, HelpCircle, MoreHorizontal, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { ConfirmDeleteModal } from '@/modules/oncube/components/ConfirmDeleteModal';
import { FullHistoryView } from '@/modules/oncube/components/FullHistoryView';
import { GlossaryModal } from '@/modules/oncube/components/GlossaryModal';
import { ManagePuzzlesModal } from '@/modules/oncube/components/ManagePuzzlesModal';
import { PuzzleDetailView } from '@/modules/oncube/components/PuzzleDetailView';
import { TimerModal } from '@/modules/oncube/components/TimerModal';
import { useOnCubeData } from '@/modules/oncube/hooks/useOnCubeData';
import { OnCubeIcon } from '@/modules/oncube/OnCubeIcon';
import { type OnCubeSolve } from '@/modules/oncube/types';
import { formatDurationMs, formatRelativeTimeEs } from '@/modules/oncube/utils/timeFormatUtils';
import { AppText, Button, EmptyState, SurfaceCard } from '@/shared/ui';

type SubView = 'list' | 'detail' | 'history';

/** Entry screen for OnCube managing puzzle list, puzzle detail, full history, and puzzle settings. */
export function OnCubeScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const isCompact = width < tokens.breakpoint.medium;

  const {
    overview,
    manageablePuzzles,
    loadingOverview,
    errorOverview,
    reloadOverview,
    selectedPuzzle,
    setSelectedPuzzleId,
    puzzleStats,
    solves,
    loadingDetail,
    loadingMore,
    errorDetail,
    reloadDetail,
    hasMoreSolves,
    loadMoreSolves,
    togglePuzzle,
    saveSolve,
    removeSolve,
  } = useOnCubeData();

  const [subView, setSubView] = useState<SubView>('list');
  const [manageOpen, setManageOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [solveToDelete, setSolveToDelete] = useState<OnCubeSolve | null>(null);
  const [deletingSolve, setDeletingSolve] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  const handleOpenPuzzle = (puzzleId: string) => {
    setSelectedPuzzleId(puzzleId);
    setSubView('detail');
    setTimerOpen(false);
  };

  const handleBackToList = () => {
    setSelectedPuzzleId(null);
    setSubView('list');
    setTimerOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!solveToDelete) {
      return;
    }
    setDeletingSolve(true);
    try {
      await removeSolve(solveToDelete.id);
      setSolveToDelete(null);
    } finally {
      setDeletingSolve(false);
    }
  };

  const floatingHelpStyle: ViewStyle =
    Platform.OS === 'web'
      ? ({
          position: 'fixed',
          right: tokens.space['6'],
          bottom: isCompact ? tokens.layout.bottomBarHeight + tokens.space['4'] : tokens.space['6'],
          zIndex: 30,
        } as unknown as ViewStyle)
      : {
          position: 'absolute',
          right: tokens.space['0'],
          bottom: tokens.space['2'],
          zIndex: 30,
        };

  const floatingHelpButton = !timerOpen ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Abrir guía y glosario de OnCube"
      onPress={() => setGlossaryOpen(true)}
      style={({ pressed }) => [
        styles.helpFab,
        floatingHelpStyle,
        {
          backgroundColor: pressed ? colors['brand-subtle'] : colors['surface-raised'],
          borderColor: colors['border-subtle'],
        },
      ]}
    >
      <HelpCircle
        size={tokens.icon.size.lg}
        strokeWidth={tokens.icon.strokeWidth}
        color={colors['brand-text']}
      />
    </Pressable>
  ) : null;

  if (selectedPuzzle && subView === 'history') {
    return (
      <View style={styles.screenRoot}>
        <FullHistoryView
          puzzle={selectedPuzzle}
          stats={puzzleStats}
          solves={solves}
          loading={loadingDetail}
          loadingMore={loadingMore}
          hasMore={hasMoreSolves}
          error={errorDetail}
          onBack={() => setSubView('detail')}
          onRetry={() => {
            void reloadDetail();
          }}
          onLoadMore={() => {
            void loadMoreSolves();
          }}
          onRequestDeleteSolve={setSolveToDelete}
        />

        {floatingHelpButton}

        <GlossaryModal visible={glossaryOpen} onClose={() => setGlossaryOpen(false)} />

        <ConfirmDeleteModal
          solve={solveToDelete}
          deleting={deletingSolve}
          onCancel={() => setSolveToDelete(null)}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
        />
      </View>
    );
  }

  if (selectedPuzzle && subView === 'detail') {
    return (
      <View style={styles.screenRoot}>
        <PuzzleDetailView
          puzzle={selectedPuzzle}
          stats={puzzleStats}
          solves={solves}
          loading={loadingDetail}
          error={errorDetail}
          onBack={handleBackToList}
          onRetry={() => {
            void reloadDetail();
          }}
          onOpenTimer={() => setTimerOpen(true)}
          onOpenHistory={() => setSubView('history')}
          onRequestDeleteSolve={setSolveToDelete}
        />

        {floatingHelpButton}

        <GlossaryModal visible={glossaryOpen} onClose={() => setGlossaryOpen(false)} />

        <TimerModal
          visible={timerOpen}
          puzzleId={selectedPuzzle.puzzle_id}
          puzzleName={selectedPuzzle.puzzle_name}
          onClose={() => setTimerOpen(false)}
          onSaveSolve={async (durationMs, scrambleText) => {
            await saveSolve(selectedPuzzle.puzzle_id, durationMs, scrambleText);
          }}
        />

        <ConfirmDeleteModal
          solve={solveToDelete}
          deleting={deletingSolve}
          onCancel={() => setSolveToDelete(null)}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screenRoot, styles.container]}>
      {/* Module header */}
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText variant="title-1">OnCube</AppText>
          <AppText variant="body-sm" tone="secondary">
            Elige un cubo para ver tus métricas o iniciar una sesión.
          </AppText>
        </View>

        {isCompact ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Más opciones de OnCube"
            onPress={() => setMobileMenuOpen(true)}
            style={({ pressed }) => [
              styles.overflowBtn,
              {
                backgroundColor: pressed ? colors['surface-sunken'] : colors.surface,
                borderColor: colors['border-subtle'],
              },
            ]}
          >
            <MoreHorizontal
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['text-primary']}
            />
          </Pressable>
        ) : (
          <Button
            label="Cubos"
            variant="secondary"
            icon={
              <SlidersHorizontal
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-primary']}
              />
            }
            onPress={() => setManageOpen(true)}
          />
        )}
      </View>

      {errorOverview ? (
        <SurfaceCard variant="sunken" style={styles.errorBanner}>
          <AppText variant="body-sm" tone="error" style={styles.flexOne}>
            {errorOverview}
          </AppText>
          <Button
            label="Reintentar"
            variant="secondary"
            onPress={() => {
              void reloadOverview();
            }}
          />
        </SurfaceCard>
      ) : null}

      {loadingOverview && overview.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : overview.length === 0 ? (
        <EmptyState
          title="No tienes cubos activos"
          description="Activa los cubos que quieras usar. Tus tiempos guardados se conservan intactos."
          icon={<OnCubeIcon size={tokens.icon.size.lg} color={colors['brand-text']} />}
          actionLabel="Gestionar cubos"
          onAction={() => setManageOpen(true)}
        />
      ) : (
        <View style={styles.grid}>
          {overview.map((puzzle) => (
            <Pressable
              key={puzzle.puzzle_id}
              accessibilityRole="button"
              accessibilityLabel={`Abrir cubo ${puzzle.puzzle_name}`}
              onPress={() => handleOpenPuzzle(puzzle.puzzle_id)}
              style={({ pressed }) => [
                styles.puzzleCardWrap,
                !isCompact ? styles.puzzleCardTwoCol : undefined,
                { opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <SurfaceCard style={styles.puzzleCard}>
                <View style={styles.puzzleCardHeader}>
                  <View style={styles.puzzleTitleRow}>
                    <View style={[styles.iconChip, { backgroundColor: colors['brand-subtle'] }]}>
                      <OnCubeIcon size={tokens.icon.size.md} color={colors['brand-text']} />
                    </View>
                    <View>
                      <AppText variant="title-2">{puzzle.puzzle_name}</AppText>
                      <AppText variant="caption" tone="secondary">
                        {puzzle.solve_count === 0
                          ? 'Sin tiempos aún'
                          : puzzle.solve_count === 1
                            ? '1 tiempo'
                            : `${puzzle.solve_count} tiempos`}
                      </AppText>
                    </View>
                  </View>

                  <ChevronRight
                    size={tokens.icon.size.md}
                    strokeWidth={tokens.icon.strokeWidth}
                    color={colors['text-tertiary']}
                  />
                </View>

                <View style={[styles.puzzleStatsRow, { borderTopColor: colors['border-subtle'] }]}>
                  <View style={styles.puzzleStatCol}>
                    <AppText variant="overline" tone="brand">
                      PB
                    </AppText>
                    <AppText variant="body-strong" style={styles.tabular}>
                      {puzzle.pb_ms !== null ? formatDurationMs(puzzle.pb_ms, { unit: true }) : '—'}
                    </AppText>
                  </View>

                  <View style={styles.puzzleStatCol}>
                    <AppText variant="overline" tone="secondary">
                      ÚLTIMO
                    </AppText>
                    <AppText variant="body-strong" style={styles.tabular}>
                      {puzzle.last_duration_ms !== null
                        ? formatDurationMs(puzzle.last_duration_ms, { unit: true })
                        : '—'}
                    </AppText>
                    {puzzle.last_created_at ? (
                      <AppText variant="caption" tone="tertiary">
                        {formatRelativeTimeEs(puzzle.last_created_at)}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </SurfaceCard>
            </Pressable>
          ))}
        </View>
      )}

      {/* Compact mobile overflow menu */}
      <Modal
        visible={mobileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMobileMenuOpen(false)}
      >
        <Pressable style={styles.menuBackdrop} onPress={() => setMobileMenuOpen(false)}>
          <Pressable
            style={[
              styles.menuSheet,
              {
                backgroundColor: colors['surface-raised'],
                borderColor: colors['border-subtle'],
              },
            ]}
            onPress={(event) => event.stopPropagation()}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gestionar cubos"
              onPress={() => {
                setMobileMenuOpen(false);
                setManageOpen(true);
              }}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed ? colors['surface-sunken'] : 'transparent',
                },
              ]}
            >
              <SlidersHorizontal
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-primary']}
              />
              <AppText variant="body">Cubos</AppText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {floatingHelpButton}

      <GlossaryModal visible={glossaryOpen} onClose={() => setGlossaryOpen(false)} />

      <ManagePuzzlesModal
        visible={manageOpen}
        puzzles={manageablePuzzles}
        onClose={() => setManageOpen(false)}
        onTogglePuzzle={togglePuzzle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    paddingBottom: tokens.layout.minTouchTarget + tokens.space['5'],
  },
  container: {
    gap: tokens.space['5'],
  },
  helpFab: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: tokens.shadow.md.color,
    shadowOffset: { width: tokens.shadow.md.x, height: tokens.shadow.md.y },
    shadowOpacity: 1,
    shadowRadius: tokens.shadow.md.blur,
    elevation: tokens.shadow.md.elevation,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  headerCopy: {
    flex: 1,
    gap: tokens.space['1'],
  },
  overflowBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
  },
  flexOne: {
    flex: 1,
  },
  loadingBox: {
    paddingVertical: tokens.space['10'],
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['4'],
  },
  puzzleCardWrap: {
    width: '100%',
  },
  puzzleCardTwoCol: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 260,
  },
  puzzleCard: {
    gap: tokens.space['4'],
  },
  puzzleCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  puzzleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
  },
  iconChip: {
    width: 40,
    height: 40,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puzzleStatsRow: {
    flexDirection: 'row',
    gap: tokens.space['4'],
    paddingTop: tokens.space['3'],
    borderTopWidth: tokens.border.hairline,
  },
  puzzleStatCol: {
    flex: 1,
    gap: tokens.space['0.5'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 28, 21, 0.35)',
    justifyContent: 'flex-end',
  },
  menuSheet: {
    borderTopLeftRadius: tokens.radius.xl,
    borderTopRightRadius: tokens.radius.xl,
    borderWidth: tokens.border.hairline,
    padding: tokens.space['4'],
    paddingBottom: tokens.space['6'],
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['3'],
    borderRadius: tokens.radius.md,
  },
});
