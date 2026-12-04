import {
  Calendar,
  CalendarSync,
  CheckSquare,
  MoreHorizontal,
  Plus,
  Repeat,
  Tag,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { CalendarView } from '@/modules/ontrack/components/CalendarView';
import { ItemDetailSheet } from '@/modules/ontrack/components/ItemDetailSheet';
import { ItemFormModal, type ItemFormValues } from '@/modules/ontrack/components/ItemFormModal';
import { ListView } from '@/modules/ontrack/components/ListView';
import { RecurringManagerModal } from '@/modules/ontrack/components/RecurringManagerModal';
import { SubscriptionsManagerModal } from '@/modules/ontrack/components/SubscriptionsManagerModal';
import { TypesManagerModal } from '@/modules/ontrack/components/TypesManagerModal';
import { useOnTrackData } from '@/modules/ontrack/hooks/useOnTrackData';
import {
  type OnTrackItem,
  type OnTrackItemKind,
  type OnTrackSeries,
} from '@/modules/ontrack/types';
import { AppText, Button, SurfaceCard } from '@/shared/ui';

type FormModalState =
  | { open: false }
  | { open: true; mode: 'create'; kind: OnTrackItemKind }
  | { open: true; mode: 'edit-item'; item: OnTrackItem }
  | { open: true; mode: 'edit-series'; series: OnTrackSeries };

/**
 * Main OnTrack module screen:
 * - Top view switcher [Lista | Calendario]
 * - Secondary header access to Recurrentes and Tipos
 * - "+ Nuevo" speed-dial deploying Tarea and Evento actions
 * - Soft loading skeletons and error banner with Reintentar
 */
export function OnTrackScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const data = useOnTrackData();
  const isCompactMobile = width < tokens.breakpoint.medium;

  const [activeView, setActiveView] = useState<'list' | 'calendar'>('list');
  const [speedDialOpen, setSpeedDialOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<OnTrackItem | null>(null);
  const [formState, setFormState] = useState<FormModalState>({ open: false });
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [typesOpen, setTypesOpen] = useState(false);
  const [subscriptionsOpen, setSubscriptionsOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleToggleComplete = async (item: OnTrackItem) => {
    setActionError(null);
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    try {
      await data.setTaskStatus(item, nextStatus);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No pudimos actualizar la tarea.');
    }
  };

  const handleFormSubmit = async (values: ItemFormValues) => {
    if (!formState.open) {
      return;
    }

    if (formState.mode === 'create') {
      await data.createItemOrSeries({
        kind: values.kind,
        title: values.title,
        notes: values.notes,
        typeId: values.typeId,
        dueDate: values.dueDate,
        dueTime: values.dueTime,
        rrule: values.rrule,
        alertsConfig: values.alertsConfig,
      });
      return;
    }

    if (formState.mode === 'edit-item') {
      await data.updateItem(formState.item, {
        title: values.title,
        notes: values.notes,
        typeId: values.typeId,
        dueDate: values.dueDate,
        dueTime: values.dueTime,
        alertsConfig: values.alertsConfig,
      });
      return;
    }

    if (formState.mode === 'edit-series' && values.rrule) {
      await data.updateSeries(formState.series, {
        title: values.title,
        notes: values.notes,
        typeId: values.typeId,
        rrule: values.rrule,
        dtstart: values.dueDate ?? undefined,
        dueTime: values.dueTime,
        alertsConfig: values.alertsConfig,
      });
    }
  };

  const openCreate = (kind: OnTrackItemKind) => {
    setSpeedDialOpen(false);
    setFormState({ open: true, mode: 'create', kind });
  };

  return (
    <View style={styles.container}>
      {/* Module header */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <AppText variant="title-1">OnTrack</AppText>
          <AppText variant="body-sm" tone="secondary">
            Tareas, eventos y recordatorios
          </AppText>
        </View>

        {isCompactMobile ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Opciones de OnTrack (Recurrentes, Tipos y Calendarios)"
            accessibilityState={{ expanded: mobileMenuOpen }}
            onPress={() => setMobileMenuOpen((prev) => !prev)}
            style={[
              styles.mobileMenuButton,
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
        ) : (
          <View style={styles.headerActions}>
            <Button
              label="Recurrentes"
              variant="secondary"
              icon={<Repeat size={tokens.icon.size.sm} color={colors['text-primary']} />}
              onPress={() => setRecurringOpen(true)}
            />
            <Button
              label="Tipos"
              variant="secondary"
              icon={<Tag size={tokens.icon.size.sm} color={colors['text-primary']} />}
              onPress={() => setTypesOpen(true)}
            />
            <Button
              label="Calendarios"
              variant="secondary"
              icon={<CalendarSync size={tokens.icon.size.sm} color={colors['text-primary']} />}
              onPress={() => setSubscriptionsOpen(true)}
            />
          </View>
        )}
      </View>

      {isCompactMobile && mobileMenuOpen ? (
        <SurfaceCard style={styles.mobileMenuCard}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMobileMenuOpen(false);
              setRecurringOpen(true);
            }}
            style={styles.mobileMenuItem}
          >
            <Repeat size={tokens.icon.size.sm} color={colors['brand-text']} />
            <AppText variant="label">Recurrentes</AppText>
          </Pressable>
          <View style={[styles.menuDivider, { backgroundColor: colors['border-subtle'] }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMobileMenuOpen(false);
              setTypesOpen(true);
            }}
            style={styles.mobileMenuItem}
          >
            <Tag size={tokens.icon.size.sm} color={colors['brand-text']} />
            <AppText variant="label">Tipos</AppText>
          </Pressable>
          <View style={[styles.menuDivider, { backgroundColor: colors['border-subtle'] }]} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMobileMenuOpen(false);
              setSubscriptionsOpen(true);
            }}
            style={styles.mobileMenuItem}
          >
            <CalendarSync size={tokens.icon.size.sm} color={colors['brand-text']} />
            <AppText variant="label">Calendarios</AppText>
          </Pressable>
        </SurfaceCard>
      ) : null}

      {/* Primary controls: [Lista | Calendario] + Speed-dial "+ Nuevo" */}
      <View style={styles.controlsBar}>
        <View style={styles.viewSwitcher}>
          <Button
            label="Lista"
            variant={activeView === 'list' ? 'primary' : 'secondary'}
            onPress={() => setActiveView('list')}
          />
          <Button
            label="Calendario"
            variant={activeView === 'calendar' ? 'primary' : 'secondary'}
            onPress={() => setActiveView('calendar')}
          />
        </View>

        <View style={styles.speedDialWrapper}>
          {speedDialOpen ? (
            <View style={styles.speedDialOptions}>
              <Button
                label="Tarea"
                variant="primary"
                icon={<CheckSquare size={tokens.icon.size.sm} color={colors['text-on-brand']} />}
                onPress={() => openCreate('task')}
              />
              <Button
                label="Evento"
                variant="primary"
                icon={<Calendar size={tokens.icon.size.sm} color={colors['text-on-brand']} />}
                onPress={() => openCreate('event')}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar creación"
                onPress={() => setSpeedDialOpen(false)}
                style={[
                  styles.cancelDialButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors['border-subtle'],
                  },
                ]}
              >
                <X size={tokens.icon.size.md} color={colors['text-secondary']} />
              </Pressable>
            </View>
          ) : (
            <Button
              label="Nuevo"
              variant="primary"
              icon={<Plus size={tokens.icon.size.sm} color={colors['text-on-brand']} />}
              onPress={() => setSpeedDialOpen(true)}
            />
          )}
        </View>
      </View>

      {/* Error banner with Reintentar */}
      {data.error || actionError ? (
        <SurfaceCard
          style={[
            styles.errorBanner,
            { backgroundColor: colors['error-subtle'], borderColor: colors.error },
          ]}
        >
          <AppText variant="body-sm" tone="error" style={styles.errorCopy}>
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

      {/* Soft loading skeletons */}
      {data.loading ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3].map((idx) => (
            <View
              key={idx}
              style={[
                styles.skeletonRow,
                {
                  backgroundColor: colors['surface-sunken'],
                  borderColor: colors['border-subtle'],
                },
              ]}
            />
          ))}
        </View>
      ) : activeView === 'list' ? (
        <ListView
          items={data.items}
          typesById={data.typesById}
          subscriptionsById={data.subscriptionsById}
          todayIso={data.todayIso}
          onToggleComplete={(item) => void handleToggleComplete(item)}
          onSelectItem={setSelectedItem}
          onCreateTask={() => openCreate('task')}
        />
      ) : (
        <CalendarView
          items={data.items}
          typesById={data.typesById}
          subscriptionsById={data.subscriptionsById}
          todayIso={data.todayIso}
          onToggleComplete={(item) => void handleToggleComplete(item)}
          onSelectItem={setSelectedItem}
        />
      )}

      {/* Detail sheet */}
      <ItemDetailSheet
        item={selectedItem}
        type={selectedItem?.type_id ? data.typesById.get(selectedItem.type_id) : undefined}
        subscriptionName={
          selectedItem?.subscription_id
            ? data.subscriptionsById.get(selectedItem.subscription_id)?.name
            : undefined
        }
        todayIso={data.todayIso}
        defaultAlertTime={data.defaultAlertTime}
        onClose={() => setSelectedItem(null)}
        onEdit={(item) => {
          setSelectedItem(null);
          setFormState({ open: true, mode: 'edit-item', item });
        }}
        onOmit={(item) => {
          setSelectedItem(null);
          void data.setTaskStatus(item, 'omitted');
        }}
        onRevert={(item) => {
          setSelectedItem(null);
          void data.setTaskStatus(item, 'pending');
        }}
        onDelete={(item) => {
          setSelectedItem(null);
          void data.deleteItem(item.id);
        }}
      />

      {/* Create / Edit form modal */}
      {formState.open ? (
        <ItemFormModal
          visible
          mode={formState.mode}
          initialKind={formState.mode === 'create' ? formState.kind : 'task'}
          initialItem={formState.mode === 'edit-item' ? formState.item : null}
          initialSeries={formState.mode === 'edit-series' ? formState.series : null}
          activeTypes={data.activeTypes}
          todayIso={data.todayIso}
          defaultAlertTime={data.defaultAlertTime}
          onClose={() => setFormState({ open: false })}
          onSubmit={handleFormSubmit}
        />
      ) : null}

      {/* Recurring series manager */}
      <RecurringManagerModal
        visible={recurringOpen}
        series={data.series}
        items={data.items}
        typesById={data.typesById}
        todayIso={data.todayIso}
        onClose={() => setRecurringOpen(false)}
        onEditSeries={(s) => {
          setRecurringOpen(false);
          setFormState({ open: true, mode: 'edit-series', series: s });
        }}
        onDeleteSeries={data.deleteSeries}
      />

      {/* Types manager */}
      <TypesManagerModal
        visible={typesOpen}
        userId={data.userId}
        todayIso={data.todayIso}
        defaultAlertTime={data.defaultAlertTime}
        activeTypes={data.activeTypes}
        archivedTypes={data.archivedTypes}
        onClose={() => setTypesOpen(false)}
        onCreateType={data.createType}
        onUpdateType={data.updateType}
        onArchiveType={data.archiveType}
        onRestoreType={data.restoreType}
      />

      {/* External calendar subscriptions (.ics / webcal://) manager */}
      <SubscriptionsManagerModal
        visible={subscriptionsOpen}
        subscriptions={data.subscriptions}
        activeTypes={data.activeTypes}
        typesById={data.typesById}
        defaultAlertTime={data.defaultAlertTime}
        onClose={() => setSubscriptionsOpen(false)}
        onSaveSubscription={data.saveSubscription}
        onToggleSubscription={data.toggleSubscription}
        onSyncSubscription={data.syncSubscription}
        onDeleteSubscription={data.deleteSubscription}
      />

      {/* Tap-away dismiss when speed-dial is open */}
      {speedDialOpen ? (
        <Pressable
          accessibilityLabel="Cerrar menú nuevo"
          onPress={() => setSpeedDialOpen(false)}
          style={styles.invisibleDismiss}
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
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  mobileMenuButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileMenuCard: {
    padding: tokens.space['2'],
    gap: tokens.space['1'],
  },
  mobileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    minHeight: tokens.layout.minTouchTarget,
    paddingHorizontal: tokens.space['3'],
    borderRadius: tokens.radius.sm,
  },
  menuDivider: {
    height: tokens.border.hairline,
  },
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  viewSwitcher: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  speedDialWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  speedDialOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  cancelDialButton: {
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
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['3'],
  },
  errorCopy: {
    flex: 1,
    minWidth: 180,
  },
  skeletonList: {
    gap: tokens.space['2'],
  },
  skeletonRow: {
    height: 56,
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    opacity: 0.6,
  },
  invisibleDismiss: {
    height: 0,
  },
});
