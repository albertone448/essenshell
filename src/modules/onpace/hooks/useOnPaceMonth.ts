import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/core/auth';
import {
  addMonthlyGoalItem,
  archiveHabit,
  archiveReflectionField,
  createHabit,
  createMonthlyGoal,
  createReflectionField,
  deleteMonthlyGoal,
  deleteMonthlyGoalItem,
  fetchOnPaceMonthSnapshot,
  renameHabit,
  renameReflectionField,
  reorderHabits,
  reorderReflectionFields,
  restoreHabit,
  restoreReflectionField,
  saveMonthlyGoalItemContent,
  saveMonthlyMantra,
  saveReflectionEntry,
  toggleHabitLog,
} from '@/modules/onpace/services/onpaceRepository';
import { type OnPaceMonthSnapshot } from '@/modules/onpace/types';
import {
  canNavigateNextMonth,
  getDayState,
  groupPeriodsByHabit,
  isHabitActiveOnDate,
  shiftMonthStart,
  toMonthEndIso,
  toMonthStartIso,
} from '@/modules/onpace/utils/monthUtils';
import { getTodayIsoInTimezone } from '@/modules/ontrack/utils/dateUtils';

export function useOnPaceMonth() {
  const { user, profile } = useAuth();
  const timezone = profile?.timezone || 'America/Costa_Rica';
  const todayIso = useMemo(() => getTodayIsoInTimezone(timezone), [timezone]);
  const currentMonthStart = useMemo(() => toMonthStartIso(todayIso), [todayIso]);

  const [monthStart, setMonthStart] = useState(currentMonthStart);
  const [selectedDayIso, setSelectedDayIso] = useState(todayIso);
  const [snapshot, setSnapshot] = useState<OnPaceMonthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const next = await fetchOnPaceMonthSnapshot({
        userId: user.id,
        monthStartIso: monthStart,
        todayIso,
      });
      setSnapshot(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar tus datos de OnPace.');
    } finally {
      setLoading(false);
    }
  }, [user, monthStart, todayIso]);

  useEffect(() => {
    let isMounted = true;
    if (!user) {
      return;
    }

    async function load() {
      try {
        const next = await fetchOnPaceMonthSnapshot({
          userId: user!.id,
          monthStartIso: monthStart,
          todayIso,
        });
        if (!isMounted) return;
        setSnapshot(next);
        setError(null);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'No pudimos cargar tus datos de OnPace.');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      isMounted = false;
    };
  }, [user, monthStart, todayIso]);

  const isCurrentMonth = monthStart === currentMonthStart;
  const canGoNext = canNavigateNextMonth(monthStart, todayIso);

  const goPrevMonth = useCallback(() => {
    const nextMonth = shiftMonthStart(monthStart, -1);
    setLoading(true);
    setMonthStart(nextMonth);
    setSelectedDayIso(toMonthEndIso(nextMonth));
  }, [monthStart]);

  const goNextMonth = useCallback(() => {
    if (!canNavigateNextMonth(monthStart, todayIso)) {
      return;
    }
    const nextMonth = shiftMonthStart(monthStart, 1);
    setLoading(true);
    setMonthStart(nextMonth);
    setSelectedDayIso(nextMonth === currentMonthStart ? todayIso : toMonthEndIso(nextMonth));
  }, [monthStart, todayIso, currentMonthStart]);

  const periodsByHabit = useMemo(
    () => groupPeriodsByHabit(snapshot?.habitPeriods ?? []),
    [snapshot?.habitPeriods],
  );

  const loggedKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const log of snapshot?.logs ?? []) {
      set.add(`${log.habit_id}:${log.log_date}`);
    }
    return set;
  }, [snapshot]);

  const handleToggleHabit = useCallback(
    async (habitId: string, logDate: string) => {
      if (!user || !snapshot) return;
      if (getDayState(logDate, todayIso) !== 'editable') {
        return;
      }
      if (!isHabitActiveOnDate(periodsByHabit.get(habitId), logDate)) {
        return;
      }

      const key = `${habitId}:${logDate}`;
      const currentlyChecked = loggedKeySet.has(key);
      const nextChecked = !currentlyChecked;

      // Optimistic toggle so the matrix cell and pulse chart update instantaneously
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nextLogs = nextChecked
          ? [
              ...prev.logs,
              {
                user_id: user.id,
                habit_id: habitId,
                log_date: logDate,
                created_at: new Date().toISOString(),
              },
            ]
          : prev.logs.filter((l) => !(l.habit_id === habitId && l.log_date === logDate));
        return { ...prev, logs: nextLogs };
      });

      try {
        await toggleHabitLog({ userId: user.id, habitId, logDate, nextChecked });
      } catch (err) {
        await refresh();
        throw err;
      }
    },
    [user, snapshot, todayIso, periodsByHabit, loggedKeySet, refresh],
  );

  const handleSaveReflection = useCallback(
    async (fieldId: string, entryDate: string, content: string) => {
      if (!user) return;
      await saveReflectionEntry({ userId: user.id, fieldId, entryDate, content });
      setSnapshot((prev) => {
        if (!prev) return prev;
        const exists = prev.reflectionEntries.some(
          (e) => e.field_id === fieldId && e.entry_date === entryDate,
        );
        const nowIso = new Date().toISOString();
        const nextEntries = exists
          ? prev.reflectionEntries.map((e) =>
              e.field_id === fieldId && e.entry_date === entryDate
                ? { ...e, content, updated_at: nowIso }
                : e,
            )
          : [
              ...prev.reflectionEntries,
              {
                user_id: user.id,
                field_id: fieldId,
                entry_date: entryDate,
                content,
                created_at: nowIso,
                updated_at: nowIso,
              },
            ];
        return { ...prev, reflectionEntries: nextEntries };
      });
    },
    [user],
  );

  const handleSaveMantra = useCallback(
    async (mantra: string) => {
      if (!user) return;
      await saveMonthlyMantra({ userId: user.id, monthStart, mantra });
      setSnapshot((prev) => (prev ? { ...prev, mantra } : prev));
    },
    [user, monthStart],
  );

  const handleCreateGoal = useCallback(
    async (title: string, targetCount: number | null) => {
      if (!user) return;
      const position = snapshot?.goals.length ?? 0;
      await createMonthlyGoal({ userId: user.id, monthStart, title, targetCount, position });
      await refresh();
    },
    [user, monthStart, snapshot, refresh],
  );

  const handleDeleteGoal = useCallback(
    async (goalId: string) => {
      await deleteMonthlyGoal(goalId);
      await refresh();
    },
    [refresh],
  );

  const handleAddGoalItem = useCallback(
    async (goalId: string) => {
      if (!user || !snapshot) return;
      const currentItems = snapshot.goalItems.filter((i) => i.goal_id === goalId);
      const inserted = await addMonthlyGoalItem({
        userId: user.id,
        goalId,
        monthStart,
        position: currentItems.length,
      });
      setSnapshot((prev) => (prev ? { ...prev, goalItems: [...prev.goalItems, inserted] } : prev));
    },
    [user, snapshot, monthStart],
  );

  const handleSaveGoalItem = useCallback(async (itemId: string, content: string) => {
    await saveMonthlyGoalItemContent(itemId, content);
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            goalItems: prev.goalItems.map((item) =>
              item.id === itemId ? { ...item, content } : item,
            ),
          }
        : prev,
    );
  }, []);

  const handleDeleteGoalItem = useCallback(async (itemId: string) => {
    await deleteMonthlyGoalItem(itemId);
    setSnapshot((prev) =>
      prev ? { ...prev, goalItems: prev.goalItems.filter((item) => item.id !== itemId) } : prev,
    );
  }, []);

  // --- Management actions ---
  const handleCreateHabit = useCallback(
    async (name: string) => {
      if (!user) return;
      const position = snapshot?.allHabits.filter((h) => !h.archived_at).length ?? 0;
      await createHabit({ userId: user.id, name, startedOn: todayIso, position });
      await refresh();
    },
    [user, snapshot, todayIso, refresh],
  );

  const handleRenameHabit = useCallback(
    async (habitId: string, name: string) => {
      await renameHabit(habitId, name);
      await refresh();
    },
    [refresh],
  );

  const handleArchiveHabit = useCallback(
    async (habitId: string) => {
      await archiveHabit(habitId);
      await refresh();
    },
    [refresh],
  );

  const handleRestoreHabit = useCallback(
    async (habitId: string) => {
      await restoreHabit(habitId);
      await refresh();
    },
    [refresh],
  );

  const handleReorderHabits = useCallback(
    async (orderedIds: readonly string[]) => {
      await reorderHabits(orderedIds);
      await refresh();
    },
    [refresh],
  );

  const handleCreateField = useCallback(
    async (name: string) => {
      if (!user) return;
      const position = snapshot?.allReflectionFields.filter((f) => !f.archived_at).length ?? 0;
      await createReflectionField({ userId: user.id, name, position });
      await refresh();
    },
    [user, snapshot, refresh],
  );

  const handleRenameField = useCallback(
    async (fieldId: string, name: string) => {
      await renameReflectionField(fieldId, name);
      await refresh();
    },
    [refresh],
  );

  const handleArchiveField = useCallback(
    async (fieldId: string) => {
      await archiveReflectionField(fieldId);
      await refresh();
    },
    [refresh],
  );

  const handleRestoreField = useCallback(
    async (fieldId: string) => {
      await restoreReflectionField(fieldId);
      await refresh();
    },
    [refresh],
  );

  const handleReorderFields = useCallback(
    async (orderedIds: readonly string[]) => {
      await reorderReflectionFields(orderedIds);
      await refresh();
    },
    [refresh],
  );

  return {
    todayIso,
    monthStart,
    isCurrentMonth,
    canGoNext,
    selectedDayIso,
    setSelectedDayIso,
    goPrevMonth,
    goNextMonth,
    snapshot,
    periodsByHabit,
    loggedKeySet,
    loading,
    error,
    refresh,
    toggleHabit: handleToggleHabit,
    saveReflection: handleSaveReflection,
    saveMantra: handleSaveMantra,
    createGoal: handleCreateGoal,
    deleteGoal: handleDeleteGoal,
    addGoalItem: handleAddGoalItem,
    saveGoalItem: handleSaveGoalItem,
    deleteGoalItem: handleDeleteGoalItem,
    createHabit: handleCreateHabit,
    renameHabit: handleRenameHabit,
    archiveHabit: handleArchiveHabit,
    restoreHabit: handleRestoreHabit,
    reorderHabits: handleReorderHabits,
    createField: handleCreateField,
    renameField: handleRenameField,
    archiveField: handleArchiveField,
    restoreField: handleRestoreField,
    reorderFields: handleReorderFields,
  };
}
