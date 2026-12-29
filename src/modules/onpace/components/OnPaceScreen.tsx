import {
  ChevronLeft,
  ChevronRight,
  Lock,
  MoreHorizontal,
  SlidersHorizontal,
} from 'lucide-react-native';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { DailyReflectionsCard } from '@/modules/onpace/components/DailyReflectionsCard';
import { HabitMatrixGrid, HabitMatrixLabels } from '@/modules/onpace/components/HabitMatrix';
import { ManageHabitsFieldsModal } from '@/modules/onpace/components/ManageHabitsFieldsModal';
import { MantraCard } from '@/modules/onpace/components/MantraCard';
import { MonthlyGoalsCard } from '@/modules/onpace/components/MonthlyGoalsCard';
import { PulseChart, PulseChartYAxis } from '@/modules/onpace/components/PulseChart';
import { TodayMobileView } from '@/modules/onpace/components/TodayMobileView';
import { useOnPaceMonth } from '@/modules/onpace/hooks/useOnPaceMonth';
import {
  computeInitialMatrixScrollX,
  formatMonthTitleEs,
  getDaysInMonth,
} from '@/modules/onpace/utils/monthUtils';
import { buildMonthlyPulseSeries } from '@/modules/onpace/utils/pulseUtils';
import { AppText, Button, StatusBadge, SurfaceCard } from '@/shared/ui';

const DESKTOP_LABEL_WIDTH = 128;
const DESKTOP_MIN_CELL_STEP = 22;
const MOBILE_LABEL_WIDTH = 112;
const MOBILE_CELL_STEP = 32;
const HOVER_SCROLL_ID = 'onpace-hover-scroll';

/**
 * Main OnPace screen:
 * - >= 600 px: open two-page monthly journal (left ~66%: Pulse + Matrix + Daily Reflections; right ~34%: Mantra + Goals)
 * - < 600 px: segmented [Hoy | Mes] flow with quick 48x48dp daily logging and synchronized horizontal monthly matrix.
 */
export function OnPaceScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const data = useOnPaceMonth();

  const isMobile = width < tokens.breakpoint.medium;
  const [mobileTab, setMobileTab] = useState<'today' | 'month'>('today');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [desktopGridWidth, setDesktopGridWidth] = useState(0);
  const [mobileViewportWidth, setMobileViewportWidth] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const mobileMatrixScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const desktopMatrixScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastAutoScrollKeyRef = useRef<string | null>(null);

  // On web, keep horizontal scrollbars hidden at rest and reveal a thin themed bar on hover.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }
    const styleId = 'essenshell-onpace-hover-scrollbar';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const thumb = colors['border-strong'];
    styleEl.textContent = `
      #${HOVER_SCROLL_ID} {
        scrollbar-width: thin;
        scrollbar-color: transparent transparent;
      }
      #${HOVER_SCROLL_ID}:hover {
        scrollbar-color: ${thumb} transparent;
      }
      #${HOVER_SCROLL_ID}::-webkit-scrollbar {
        height: 6px;
      }
      #${HOVER_SCROLL_ID}::-webkit-scrollbar-track {
        background: transparent;
      }
      #${HOVER_SCROLL_ID}::-webkit-scrollbar-thumb {
        background-color: transparent;
        border-radius: 999px;
      }
      #${HOVER_SCROLL_ID}:hover::-webkit-scrollbar-thumb {
        background-color: ${thumb};
      }
    `;
  }, [colors]);

  const snapshot = data.snapshot;
  const habits = useMemo(() => snapshot?.habits ?? [], [snapshot]);
  const logs = useMemo(() => snapshot?.logs ?? [], [snapshot]);

  const pulseSeries = useMemo(
    () =>
      buildMonthlyPulseSeries({
        monthStartIso: data.monthStart,
        todayIso: data.todayIso,
        logs,
        visibleHabitsCount: habits.length,
        periodsByHabit: data.periodsByHabit,
      }),
    [data.monthStart, data.todayIso, logs, habits.length, data.periodsByHabit],
  );

  const daysInMonth = getDaysInMonth(data.monthStart);
  const mobileGridWidth = daysInMonth * MOBILE_CELL_STEP;
  const desktopMinGridWidth = daysInMonth * DESKTOP_MIN_CELL_STEP;
  const desktopNeedsScroll = desktopGridWidth > 0 && desktopGridWidth < desktopMinGridWidth;
  const effectiveDesktopGridWidth = desktopNeedsScroll ? desktopMinGridWidth : desktopGridWidth;
  const readOnlyMonth = !data.isCurrentMonth;

  // Auto-scroll overflowing monthly matrices so today's column starts in view for the current month.
  useEffect(() => {
    if (data.loading || !snapshot) {
      return;
    }

    if (isMobile) {
      if (mobileTab !== 'month') {
        lastAutoScrollKeyRef.current = null;
        return;
      }
      if (mobileViewportWidth <= 0) {
        return;
      }
      const key = `mobile:${data.monthStart}:${mobileViewportWidth}`;
      if (lastAutoScrollKeyRef.current === key) {
        return;
      }
      const targetX = computeInitialMatrixScrollX({
        monthStartIso: data.monthStart,
        todayIso: data.todayIso,
        daysInMonth,
        contentWidth: mobileGridWidth,
        viewportWidth: mobileViewportWidth,
      });
      lastAutoScrollKeyRef.current = key;
      const frame = requestAnimationFrame(() => {
        mobileMatrixScrollRef.current?.scrollTo({ x: targetX, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }

    if (desktopNeedsScroll && desktopGridWidth > 0) {
      const key = `desktop:${data.monthStart}:${desktopGridWidth}`;
      if (lastAutoScrollKeyRef.current === key) {
        return;
      }
      const targetX = computeInitialMatrixScrollX({
        monthStartIso: data.monthStart,
        todayIso: data.todayIso,
        daysInMonth,
        contentWidth: effectiveDesktopGridWidth,
        viewportWidth: desktopGridWidth,
      });
      lastAutoScrollKeyRef.current = key;
      const frame = requestAnimationFrame(() => {
        desktopMatrixScrollRef.current?.scrollTo({ x: targetX, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [
    data.loading,
    data.monthStart,
    data.todayIso,
    daysInMonth,
    desktopGridWidth,
    desktopNeedsScroll,
    effectiveDesktopGridWidth,
    isMobile,
    mobileGridWidth,
    mobileTab,
    mobileViewportWidth,
    snapshot,
  ]);

  const handleToggleHabit = async (habitId: string, logDate: string) => {
    setActionError(null);
    try {
      await data.toggleHabit(habitId, logDate);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No pudimos actualizar el hábito.');
    }
  };

  const renderMonthNavigator = () => (
    <View style={styles.monthNav}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mes anterior"
        onPress={data.goPrevMonth}
        style={[
          styles.navIconBtn,
          { backgroundColor: colors.surface, borderColor: colors['border-subtle'] },
        ]}
      >
        <ChevronLeft size={tokens.icon.size.md} color={colors['text-primary']} />
      </Pressable>

      <AppText variant="title-3" style={styles.monthTitle}>
        {formatMonthTitleEs(data.monthStart)}
      </AppText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mes siguiente"
        disabled={!data.canGoNext}
        onPress={data.goNextMonth}
        style={[
          styles.navIconBtn,
          {
            backgroundColor: colors.surface,
            borderColor: colors['border-subtle'],
            opacity: data.canGoNext ? 1 : 0.35,
          },
        ]}
      >
        <ChevronRight size={tokens.icon.size.md} color={colors['text-primary']} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Single unified module header */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <AppText variant="title-1">OnPace</AppText>
            {readOnlyMonth ? (
              <StatusBadge
                variant="neutral"
                label="Solo lectura"
                icon={<Lock size={12} color={colors['text-secondary']} />}
              />
            ) : null}
          </View>
          <AppText variant="body-sm" tone="secondary">
            Hábitos diarios y registro mensual
          </AppText>
        </View>

        {!isMobile ? (
          <View style={styles.desktopHeaderActions}>
            {renderMonthNavigator()}
            <Button
              label="Hábitos y campos"
              variant="secondary"
              icon={<SlidersHorizontal size={tokens.icon.size.sm} color={colors['text-primary']} />}
              onPress={() => setManageOpen(true)}
            />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Opciones de OnPace"
            accessibilityState={{ expanded: mobileMenuOpen }}
            onPress={() => setMobileMenuOpen((prev) => !prev)}
            style={[
              styles.mobileMenuBtn,
              {
                backgroundColor: mobileMenuOpen ? colors['brand-subtle'] : colors.surface,
                borderColor: mobileMenuOpen ? colors.brand : colors['border-subtle'],
              },
            ]}
          >
            <MoreHorizontal
              size={tokens.icon.size.md}
              color={mobileMenuOpen ? colors['brand-text'] : colors['text-primary']}
            />
          </Pressable>
        )}
      </View>

      {isMobile && mobileMenuOpen ? (
        <SurfaceCard style={styles.mobileMenuCard}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMobileMenuOpen(false);
              setManageOpen(true);
            }}
            style={styles.mobileMenuItem}
          >
            <SlidersHorizontal size={tokens.icon.size.sm} color={colors['brand-text']} />
            <AppText variant="label">Hábitos y campos</AppText>
          </Pressable>
        </SurfaceCard>
      ) : null}

      {/* Mobile controls bar: < Mes Año > + [Hoy | Mes] toggle */}
      {isMobile ? (
        <View style={styles.controlsBar}>
          {renderMonthNavigator()}
          <View style={styles.segmentRow}>
            <Button
              label="Hoy"
              variant={mobileTab === 'today' ? 'primary' : 'secondary'}
              onPress={() => setMobileTab('today')}
            />
            <Button
              label="Mes"
              variant={mobileTab === 'month' ? 'primary' : 'secondary'}
              onPress={() => setMobileTab('month')}
            />
          </View>
        </View>
      ) : null}

      {/* Error banner */}
      {data.error || actionError ? (
        <SurfaceCard
          style={[
            styles.errorBanner,
            { backgroundColor: colors['error-subtle'], borderColor: colors.error },
          ]}
        >
          <AppText variant="body-sm" tone="error" style={styles.errorText}>
            {data.error ?? actionError}
          </AppText>
          <Button
            label="Reintentar"
            variant="secondary"
            onPress={() => {
              setActionError(null);
              void data.refresh();
            }}
          />
        </SurfaceCard>
      ) : null}

      {/* Loading skeletons */}
      {data.loading || !snapshot ? (
        <View style={styles.skeletonWrap}>
          {[0, 1, 2].map((idx) => (
            <View
              key={idx}
              style={[
                styles.skeletonCard,
                {
                  backgroundColor: colors['surface-sunken'],
                  borderColor: colors['border-subtle'],
                },
              ]}
            />
          ))}
        </View>
      ) : isMobile ? (
        mobileTab === 'today' ? (
          <TodayMobileView
            todayIso={data.todayIso}
            selectedDayIso={data.selectedDayIso}
            isCurrentMonth={data.isCurrentMonth}
            habits={habits}
            periodsByHabit={data.periodsByHabit}
            loggedKeySet={data.loggedKeySet}
            reflectionFields={snapshot.reflectionFields}
            reflectionEntries={snapshot.reflectionEntries}
            onSelectDay={data.setSelectedDayIso}
            onToggleHabit={(habitId, iso) => void handleToggleHabit(habitId, iso)}
            onSaveReflection={data.saveReflection}
          />
        ) : (
          <View style={styles.mobileMonthStack}>
            <MantraCard
              monthStart={data.monthStart}
              mantra={snapshot.mantra}
              readOnly={readOnlyMonth}
              onSave={data.saveMantra}
            />

            {/* Synchronized PulseChart + HabitMatrix inside a single horizontal ScrollView */}
            <SurfaceCard style={styles.sheetCard}>
              <View style={styles.matrixFrame}>
                <View style={styles.fixedLeftColumn}>
                  <PulseChartYAxis maxCount={pulseSeries.maxCount} width={MOBILE_LABEL_WIDTH} />
                  <HabitMatrixLabels habits={habits} width={MOBILE_LABEL_WIDTH} />
                </View>

                <ScrollView
                  ref={mobileMatrixScrollRef}
                  nativeID={HOVER_SCROLL_ID}
                  horizontal
                  showsHorizontalScrollIndicator={Platform.OS === 'web'}
                  onLayout={(e) => {
                    const measured = Math.floor(e.nativeEvent.layout.width);
                    if (measured > 0 && measured !== mobileViewportWidth) {
                      setMobileViewportWidth(measured);
                    }
                  }}
                >
                  <View>
                    <PulseChart series={pulseSeries} gridWidth={mobileGridWidth} />
                    <HabitMatrixGrid
                      monthStart={data.monthStart}
                      todayIso={data.todayIso}
                      selectedDayIso={data.selectedDayIso}
                      habits={habits}
                      periodsByHabit={data.periodsByHabit}
                      loggedKeySet={data.loggedKeySet}
                      gridWidth={mobileGridWidth}
                      onSelectDay={(iso) => {
                        data.setSelectedDayIso(iso);
                        setMobileTab('today');
                      }}
                      onToggleHabit={(habitId, iso) => void handleToggleHabit(habitId, iso)}
                    />
                  </View>
                </ScrollView>
              </View>
            </SurfaceCard>

            <MonthlyGoalsCard
              goals={snapshot.goals}
              goalItems={snapshot.goalItems}
              readOnly={readOnlyMonth}
              onCreateGoal={data.createGoal}
              onDeleteGoal={data.deleteGoal}
              onAddGoalItem={data.addGoalItem}
              onSaveGoalItem={data.saveGoalItem}
              onDeleteGoalItem={data.deleteGoalItem}
            />
          </View>
        )
      ) : (
        /* Tablet & Desktop (>= 600 px): Open two-page journal */
        <View style={styles.desktopSplit}>
          <View style={styles.leftColumn}>
            <SurfaceCard style={styles.sheetCard}>
              <View style={styles.matrixFrame}>
                <View style={styles.fixedLeftColumn}>
                  <PulseChartYAxis maxCount={pulseSeries.maxCount} width={DESKTOP_LABEL_WIDTH} />
                  <HabitMatrixLabels habits={habits} width={DESKTOP_LABEL_WIDTH} />
                </View>

                <View
                  style={styles.desktopGridFlex}
                  onLayout={(e) => {
                    const measured = Math.floor(e.nativeEvent.layout.width);
                    if (measured > 0 && measured !== desktopGridWidth) {
                      setDesktopGridWidth(measured);
                    }
                  }}
                >
                  {desktopGridWidth > 0 ? (
                    desktopNeedsScroll ? (
                      <ScrollView
                        ref={desktopMatrixScrollRef}
                        nativeID={HOVER_SCROLL_ID}
                        horizontal
                        showsHorizontalScrollIndicator={Platform.OS === 'web'}
                      >
                        <View>
                          <PulseChart series={pulseSeries} gridWidth={effectiveDesktopGridWidth} />
                          <HabitMatrixGrid
                            monthStart={data.monthStart}
                            todayIso={data.todayIso}
                            selectedDayIso={data.selectedDayIso}
                            habits={habits}
                            periodsByHabit={data.periodsByHabit}
                            loggedKeySet={data.loggedKeySet}
                            gridWidth={effectiveDesktopGridWidth}
                            onSelectDay={data.setSelectedDayIso}
                            onToggleHabit={(habitId, iso) => void handleToggleHabit(habitId, iso)}
                          />
                        </View>
                      </ScrollView>
                    ) : (
                      <>
                        <PulseChart series={pulseSeries} gridWidth={effectiveDesktopGridWidth} />
                        <HabitMatrixGrid
                          monthStart={data.monthStart}
                          todayIso={data.todayIso}
                          selectedDayIso={data.selectedDayIso}
                          habits={habits}
                          periodsByHabit={data.periodsByHabit}
                          loggedKeySet={data.loggedKeySet}
                          gridWidth={effectiveDesktopGridWidth}
                          onSelectDay={data.setSelectedDayIso}
                          onToggleHabit={(habitId, iso) => void handleToggleHabit(habitId, iso)}
                        />
                      </>
                    )
                  ) : null}
                </View>
              </View>
            </SurfaceCard>

            <DailyReflectionsCard
              selectedDayIso={data.selectedDayIso}
              todayIso={data.todayIso}
              fields={snapshot.reflectionFields}
              entries={snapshot.reflectionEntries}
              onSave={data.saveReflection}
            />
          </View>

          <View style={styles.rightColumn}>
            <MantraCard
              monthStart={data.monthStart}
              mantra={snapshot.mantra}
              readOnly={readOnlyMonth}
              onSave={data.saveMantra}
            />

            <MonthlyGoalsCard
              goals={snapshot.goals}
              goalItems={snapshot.goalItems}
              readOnly={readOnlyMonth}
              onCreateGoal={data.createGoal}
              onDeleteGoal={data.deleteGoal}
              onAddGoalItem={data.addGoalItem}
              onSaveGoalItem={data.saveGoalItem}
              onDeleteGoalItem={data.deleteGoalItem}
            />
          </View>
        </View>
      )}

      {snapshot ? (
        <ManageHabitsFieldsModal
          visible={manageOpen}
          allHabits={snapshot.allHabits}
          allFields={snapshot.allReflectionFields}
          onClose={() => setManageOpen(false)}
          onCreateHabit={data.createHabit}
          onRenameHabit={data.renameHabit}
          onArchiveHabit={data.archiveHabit}
          onRestoreHabit={data.restoreHabit}
          onReorderHabits={data.reorderHabits}
          onCreateField={data.createField}
          onRenameField={data.renameField}
          onArchiveField={data.archiveField}
          onRestoreField={data.restoreField}
          onReorderFields={data.reorderFields}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['5'],
    paddingBottom: tokens.space['8'],
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  titleBlock: {
    gap: tokens.space['0.5'],
    flex: 1,
    minWidth: 220,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    flexWrap: 'wrap',
  },
  mobileMenuBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileMenuCard: {
    padding: tokens.space['2'],
  },
  mobileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['3'],
  },
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  navIconBtn: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    minWidth: 140,
    textAlign: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['3'],
  },
  errorText: {
    flex: 1,
    minWidth: 180,
  },
  skeletonWrap: {
    gap: tokens.space['4'],
  },
  skeletonCard: {
    height: 120,
    borderRadius: tokens.radius.lg,
    borderWidth: tokens.border.hairline,
    opacity: 0.6,
  },
  desktopHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.space['3'],
  },
  desktopSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space['5'],
  },
  leftColumn: {
    flex: 66,
    gap: tokens.space['4'],
  },
  rightColumn: {
    flex: 34,
    gap: tokens.space['4'],
  },
  mobileMonthStack: {
    gap: tokens.space['4'],
  },
  sheetCard: {
    padding: tokens.space['4'],
  },
  matrixFrame: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  fixedLeftColumn: {
    flexShrink: 0,
  },
  desktopGridFlex: {
    flex: 1,
    minWidth: 0,
  },
});
