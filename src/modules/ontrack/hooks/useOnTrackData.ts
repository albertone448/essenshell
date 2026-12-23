import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/core/auth';
import { subscribeOnTrackDataChanged } from '@/modules/ontrack/services/ontrackEvents';
import {
  archiveType,
  createItemOrSeries,
  type CreateOnTrackInput,
  createType,
  deleteCalendarSubscription,
  deleteItem,
  deleteSeriesAndFuturePending,
  fetchOnTrackSnapshot,
  restoreType,
  setTaskStatus,
  syncCalendarSubscription,
  type SyncSubscriptionResponse,
  toggleCalendarSubscriptionEnabled,
  updateSeriesFutureOccurrences,
  updateStandaloneItem,
  updateType,
  upsertCalendarSubscription,
  type UpsertSubscriptionInput,
  type UpsertTypeInput,
} from '@/modules/ontrack/services/ontrackRepository';
import {
  type OnTrackAlertConfig,
  type OnTrackCalendarSubscription,
  type OnTrackItem,
  type OnTrackSeries,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { DEFAULT_ALERT_TIME } from '@/modules/ontrack/utils/alertUtils';
import { getTodayIsoInTimezone, normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';

export function useOnTrackData() {
  const { user, profile } = useAuth();
  const timezone = profile?.timezone || 'America/Costa_Rica';
  const defaultAlertTime = normalizeTimeHHMM(profile?.default_alert_time) ?? DEFAULT_ALERT_TIME;
  const todayIso = useMemo(() => getTodayIsoInTimezone(timezone), [timezone]);

  const [types, setTypes] = useState<OnTrackType[]>([]);
  const [series, setSeries] = useState<OnTrackSeries[]>([]);
  const [items, setItems] = useState<OnTrackItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<OnTrackCalendarSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const snapshot = await fetchOnTrackSnapshot(user.id);
      setTypes(snapshot.types);
      setSeries(snapshot.series);
      setItems(snapshot.items);
      setSubscriptions(snapshot.subscriptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar tus datos de OnTrack.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let isMounted = true;
    if (!user) {
      return;
    }

    async function loadInitial(userId: string) {
      try {
        const snapshot = await fetchOnTrackSnapshot(userId);
        if (!isMounted) {
          return;
        }
        setTypes(snapshot.types);
        setSeries(snapshot.series);
        setItems(snapshot.items);
        setSubscriptions(snapshot.subscriptions);
        setError(null);
      } catch (err) {
        if (!isMounted) {
          return;
        }
        setError(err instanceof Error ? err.message : 'No pudimos cargar tus datos de OnTrack.');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadInitial(user.id);

    return () => {
      isMounted = false;
    };
  }, [user]);

  useEffect(() => {
    return subscribeOnTrackDataChanged(() => {
      void refresh();
    });
  }, [refresh]);

  const typesById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);
  const subscriptionsById = useMemo(
    () => new Map(subscriptions.map((s) => [s.id, s])),
    [subscriptions],
  );
  const activeTypes = useMemo(() => types.filter((t) => !t.archived_at), [types]);
  const archivedTypes = useMemo(() => types.filter((t) => Boolean(t.archived_at)), [types]);

  const handleCreate = useCallback(
    async (draft: Omit<CreateOnTrackInput, 'userId' | 'timezone' | 'defaultAlertTime'>) => {
      if (!user) return;
      await createItemOrSeries({
        ...draft,
        userId: user.id,
        timezone,
        defaultAlertTime,
      });
      await refresh();
    },
    [user, timezone, defaultAlertTime, refresh],
  );

  const handleUpdateItem = useCallback(
    async (
      item: OnTrackItem,
      updates: {
        title: string;
        notes: string | null;
        typeId: string | null;
        dueDate: string | null;
        dueTime: string | null;
        alertsConfig: OnTrackAlertConfig[];
      },
    ) => {
      await updateStandaloneItem({
        item,
        ...updates,
        timezone,
        defaultAlertTime,
      });
      await refresh();
    },
    [timezone, defaultAlertTime, refresh],
  );

  const handleDeleteItem = useCallback(
    async (itemId: string) => {
      await deleteItem(itemId);
      await refresh();
    },
    [refresh],
  );

  const handleSetTaskStatus = useCallback(
    async (item: OnTrackItem, nextStatus: 'pending' | 'completed' | 'omitted') => {
      // Optimistic local status update for snappy UX
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                status: nextStatus,
                completed_at: nextStatus === 'completed' ? nowIso : null,
                omitted_at: nextStatus === 'omitted' ? nowIso : null,
                updated_at: nowIso,
              }
            : row,
        ),
      );
      try {
        await setTaskStatus({ item, nextStatus, timezone, defaultAlertTime });
        await refresh();
      } catch (err) {
        await refresh();
        throw err;
      }
    },
    [timezone, defaultAlertTime, refresh],
  );

  const handleCreateType = useCallback(
    async (input: Omit<UpsertTypeInput, 'userId'>) => {
      if (!user) return;
      await createType({ ...input, userId: user.id });
      await refresh();
    },
    [user, refresh],
  );

  const handleUpdateType = useCallback(
    async (input: Omit<UpsertTypeInput, 'userId'>, propagateToPending: boolean) => {
      if (!user) return;
      await updateType({
        input: { ...input, userId: user.id },
        propagateToPending,
        timezone,
        defaultAlertTime,
      });
      await refresh();
    },
    [user, timezone, defaultAlertTime, refresh],
  );

  const handleArchiveType = useCallback(
    async (typeId: string) => {
      await archiveType(typeId);
      await refresh();
    },
    [refresh],
  );

  const handleRestoreType = useCallback(
    async (typeId: string) => {
      await restoreType(typeId);
      await refresh();
    },
    [refresh],
  );

  const handleUpdateSeries = useCallback(
    async (
      targetSeries: OnTrackSeries,
      updates: {
        title: string;
        notes: string | null;
        typeId: string | null;
        rrule: string;
        dtstart?: string;
        dueTime: string | null;
        alertsConfig: OnTrackAlertConfig[];
      },
    ) => {
      await updateSeriesFutureOccurrences({
        series: targetSeries,
        ...updates,
        timezone,
        defaultAlertTime,
      });
      await refresh();
    },
    [timezone, defaultAlertTime, refresh],
  );

  const handleDeleteSeries = useCallback(
    async (seriesId: string) => {
      await deleteSeriesAndFuturePending(seriesId, todayIso);
      await refresh();
    },
    [todayIso, refresh],
  );

  const handleSaveSubscription = useCallback(
    async (
      input: Omit<UpsertSubscriptionInput, 'userId'>,
    ): Promise<SyncSubscriptionResponse | null> => {
      if (!user) return null;
      const saved = await upsertCalendarSubscription({ ...input, userId: user.id });
      const syncResult = await syncCalendarSubscription(saved.id);
      await refresh();
      return syncResult;
    },
    [user, refresh],
  );

  const handleToggleSubscription = useCallback(
    async (subscriptionId: string, enabled: boolean) => {
      await toggleCalendarSubscriptionEnabled(subscriptionId, enabled);
      await refresh();
    },
    [refresh],
  );

  const handleSyncSubscription = useCallback(
    async (subscriptionId: string): Promise<SyncSubscriptionResponse> => {
      const result = await syncCalendarSubscription(subscriptionId);
      await refresh();
      return result;
    },
    [refresh],
  );

  const handleDeleteSubscription = useCallback(
    async (subscriptionId: string) => {
      await deleteCalendarSubscription(subscriptionId, todayIso);
      await refresh();
    },
    [todayIso, refresh],
  );

  return {
    userId: user?.id ?? null,
    timezone,
    defaultAlertTime,
    todayIso,
    types,
    activeTypes,
    archivedTypes,
    typesById,
    series,
    items,
    subscriptions,
    subscriptionsById,
    loading,
    error,
    refresh,
    createItemOrSeries: handleCreate,
    updateItem: handleUpdateItem,
    deleteItem: handleDeleteItem,
    setTaskStatus: handleSetTaskStatus,
    createType: handleCreateType,
    updateType: handleUpdateType,
    archiveType: handleArchiveType,
    restoreType: handleRestoreType,
    updateSeries: handleUpdateSeries,
    deleteSeries: handleDeleteSeries,
    saveSubscription: handleSaveSubscription,
    toggleSubscription: handleToggleSubscription,
    syncSubscription: handleSyncSubscription,
    deleteSubscription: handleDeleteSubscription,
  };
}
