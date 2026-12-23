import { Sparkles } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/core/auth';
import { tokens, useTheme } from '@/core/theme';
import { ItemFormModal, type ItemFormValues } from '@/modules/ontrack/components/ItemFormModal';
import { QuickCaptureModal } from '@/modules/ontrack/components/QuickCaptureModal';
import { notifyOnTrackDataChanged } from '@/modules/ontrack/services/ontrackEvents';
import {
  createItemOrSeries,
  fetchOnTrackSnapshot,
} from '@/modules/ontrack/services/ontrackRepository';
import { type OnTrackType } from '@/modules/ontrack/types';
import { DEFAULT_ALERT_TIME } from '@/modules/ontrack/utils/alertUtils';
import { getTodayIsoInTimezone, normalizeTimeHHMM } from '@/modules/ontrack/utils/dateUtils';
import { type OnTrackQuickCaptureDraft } from '@/modules/ontrack/utils/quickCaptureUtils';

export interface OnTrackQuickCaptureFabProps {
  onCreated?: () => void;
}

/**
 * Discreet floating action button exposed via ModuleDefinition.QuickAction.
 * Renders on Home and inside OnTrack only when OnTrack is enabled, with zero coupling in core/.
 */
export function OnTrackQuickCaptureFab({ onCreated }: OnTrackQuickCaptureFabProps) {
  const { user, profile } = useAuth();
  const { colors } = useTheme();

  const timezone = profile?.timezone || 'America/Costa_Rica';
  const defaultAlertTime = normalizeTimeHHMM(profile?.default_alert_time) ?? DEFAULT_ALERT_TIME;
  const todayIso = useMemo(() => getTodayIsoInTimezone(timezone), [timezone]);

  const [quickOpen, setQuickOpen] = useState(false);
  const [activeTypes, setActiveTypes] = useState<OnTrackType[]>([]);
  const [manualFormDraft, setManualFormDraft] = useState<Partial<ItemFormValues> | null>(null);
  const [manualFormOpen, setManualFormOpen] = useState(false);

  const loadActiveTypes = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await fetchOnTrackSnapshot(user.id);
      setActiveTypes(snapshot.types.filter((t) => !t.archived_at));
    } catch {
      // Keep last known types if snapshot fetch fails; user can still capture without type.
    }
  }, [user]);

  const handleOpenQuickCapture = () => {
    setQuickOpen(true);
    void loadActiveTypes();
  };

  const handlePersistValues = useCallback(
    async (values: ItemFormValues) => {
      if (!user) {
        throw new Error('Debes iniciar sesión para guardar.');
      }
      await createItemOrSeries({
        userId: user.id,
        timezone,
        defaultAlertTime,
        kind: values.kind,
        title: values.title,
        dueDate: values.dueDate,
        dueTime: values.dueTime,
        typeId: values.typeId,
        rrule: values.rrule,
        alertsConfig: values.alertsConfig,
        notes: values.notes,
      });
      notifyOnTrackDataChanged();
      onCreated?.();
    },
    [defaultAlertTime, onCreated, timezone, user],
  );

  const handleSaveDraft = useCallback(
    async (draft: OnTrackQuickCaptureDraft) => {
      await handlePersistValues({
        kind: draft.kind,
        title: draft.title,
        dueDate: draft.dueDate,
        dueTime: draft.dueTime,
        typeId: draft.typeId,
        rrule: draft.rrule,
        alertsConfig: draft.alertsConfig,
        notes: draft.notes,
      });
    },
    [handlePersistValues],
  );

  const handleEditInForm = useCallback((draft: OnTrackQuickCaptureDraft) => {
    setManualFormDraft({
      kind: draft.kind,
      title: draft.title,
      dueDate: draft.dueDate,
      dueTime: draft.dueTime,
      typeId: draft.typeId,
      rrule: draft.rrule,
      alertsConfig: draft.alertsConfig,
      notes: draft.notes,
    });
    setManualFormOpen(true);
  }, []);

  const handleOpenManualForm = useCallback(() => {
    setManualFormDraft(null);
    setManualFormOpen(true);
  }, []);

  if (!user) {
    return null;
  }

  return (
    <>
      <View pointerEvents="box-none" style={styles.fabAnchor}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Captura rápida de OnTrack"
          onPress={handleOpenQuickCapture}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: pressed ? colors['brand-pressed'] : colors.brand,
              borderColor: colors['brand-pressed'],
            },
          ]}
        >
          <Sparkles
            size={tokens.icon.size.md}
            strokeWidth={tokens.icon.strokeWidth}
            color={colors['text-on-brand']}
          />
        </Pressable>
      </View>

      {quickOpen ? (
        <QuickCaptureModal
          visible
          activeTypes={activeTypes}
          todayIso={todayIso}
          defaultAlertTime={defaultAlertTime}
          onClose={() => setQuickOpen(false)}
          onSaveDraft={handleSaveDraft}
          onEditInForm={handleEditInForm}
          onOpenManualForm={handleOpenManualForm}
        />
      ) : null}

      {manualFormOpen ? (
        <ItemFormModal
          visible
          mode="create"
          initialKind={manualFormDraft?.kind ?? 'task'}
          initialDraft={manualFormDraft}
          activeTypes={activeTypes}
          todayIso={todayIso}
          defaultAlertTime={defaultAlertTime}
          onClose={() => {
            setManualFormOpen(false);
            setManualFormDraft(null);
          }}
          onSubmit={handlePersistValues}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fabAnchor: {
    position: 'absolute',
    right: tokens.space['5'],
    bottom: tokens.space['5'],
    zIndex: 20,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: tokens.radius.full,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: tokens.shadow.md.color,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
  },
});
