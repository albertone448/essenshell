import {
  Calendar,
  CalendarSync,
  CheckSquare,
  ListFilter,
  MoreHorizontal,
  Plus,
  Repeat,
  Tag,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { CalendarView } from '@/modules/ontrack/components/CalendarView';
import { resolveCategorySwatch } from '@/modules/ontrack/components/colorHelpers';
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
import { filterItemsByType, UNTYPED_FILTER_ID } from '@/modules/ontrack/utils/listUtils';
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
  const { colors, colorScheme } = useTheme();
  const data = useOnTrackData();
  const isCompactMobile = width < tokens.breakpoint.medium;

  const [activeView, setActiveView] = useState<'list' | 'calendar'>('list');
  const [speedDialOpen, setSpeedDialOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [selectedTypeIds, setSelectedTypeIds] = useState<string[]>([]);
  const [selectedItem, setSelectedItem] = useState<OnTrackItem | null>(null);
  const [formState, setFormState] = useState<FormModalState>({ open: false });
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [typesOpen, setTypesOpen] = useState(false);
  const [subscriptionsOpen, setSubscriptionsOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Prune any selected type ID that was archived or removed so filters never get stuck
  const effectiveSelectedTypeIds = useMemo(() => {
    if (selectedTypeIds.length === 0) return selectedTypeIds;
    const validIds = new Set(data.activeTypes.map((t) => t.id));
    validIds.add(UNTYPED_FILTER_ID);
    return selectedTypeIds.filter((id) => validIds.has(id));
  }, [selectedTypeIds, data.activeTypes]);

  const hasUntypedItems = useMemo(
    () => data.items.some((item) => item.type_id === null),
    [data.items],
  );

  const filteredItems = useMemo(
    () => filterItemsByType(data.items, effectiveSelectedTypeIds),
    [data.items, effectiveSelectedTypeIds],
  );

  const isFiltered = effectiveSelectedTypeIds.length > 0;

  const toggleTypeFilter = (typeId: string) => {
    setSelectedTypeIds((prev) =>
      prev.includes(typeId) ? prev.filter((id) => id !== typeId) : [...prev, typeId],
    );
  };

  const clearTypeFilters = () => {
    setSelectedTypeIds([]);
  };

  const activeFilterSummary = useMemo(() => {
    if (effectiveSelectedTypeIds.length === 0) return '';
    return effectiveSelectedTypeIds
      .map((id) =>
        id === UNTYPED_FILTER_ID ? 'Sin tipo' : (data.typesById.get(id)?.name ?? 'Tipo'),
      )
      .join(' · ');
  }, [effectiveSelectedTypeIds, data.typesById]);

  const showFilterBar = data.activeTypes.length > 0 || hasUntypedItems;

  const renderTypeFilterChips = (wrap: boolean) => {
    const chips = (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: !isFiltered }}
          onPress={clearTypeFilters}
          style={[
            styles.filterChip,
            {
              backgroundColor: !isFiltered ? colors['brand-subtle'] : colors.surface,
              borderColor: !isFiltered ? colors.brand : colors['border-subtle'],
            },
          ]}
        >
          <AppText variant="caption" tone={!isFiltered ? 'brand' : 'secondary'}>
            Todos
          </AppText>
        </Pressable>

        {data.activeTypes.map((type) => {
          const active = effectiveSelectedTypeIds.includes(type.id);
          const dotColor = resolveCategorySwatch(type.color, colorScheme).strong;
          return (
            <Pressable
              key={type.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => toggleTypeFilter(type.id)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors['brand-subtle'] : colors.surface,
                  borderColor: active ? colors.brand : colors['border-subtle'],
                },
              ]}
            >
              <View style={[styles.filterDot, { backgroundColor: dotColor }]} />
              <AppText variant="caption" tone={active ? 'brand' : 'secondary'}>
                {type.name}
              </AppText>
            </Pressable>
          );
        })}

        {hasUntypedItems || effectiveSelectedTypeIds.includes(UNTYPED_FILTER_ID) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              selected: effectiveSelectedTypeIds.includes(UNTYPED_FILTER_ID),
            }}
            onPress={() => toggleTypeFilter(UNTYPED_FILTER_ID)}
            style={[
              styles.filterChip,
              {
                backgroundColor: effectiveSelectedTypeIds.includes(UNTYPED_FILTER_ID)
                  ? colors['brand-subtle']
                  : colors.surface,
                borderColor: effectiveSelectedTypeIds.includes(UNTYPED_FILTER_ID)
                  ? colors.brand
                  : colors['border-subtle'],
              },
            ]}
          >
            <AppText
              variant="caption"
              tone={effectiveSelectedTypeIds.includes(UNTYPED_FILTER_ID) ? 'brand' : 'secondary'}
            >
              Sin tipo
            </AppText>
          </Pressable>
        ) : null}
      </>
    );

    if (wrap) {
      return <View style={styles.filterChipsWrap}>{chips}</View>;
    }

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChipsRow}
      >
        {chips}
      </ScrollView>
    );
  };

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
          <View style={styles.mobileHeaderActions}>
            {showFilterBar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isFiltered
                    ? `Filtrar por tipo (${effectiveSelectedTypeIds.length} activos)`
                    : 'Filtrar por tipo'
                }
                accessibilityState={{ expanded: mobileFilterOpen }}
                onPress={() => {
                  setMobileMenuOpen(false);
                  setMobileFilterOpen((prev) => !prev);
                }}
                style={[
                  styles.mobileMenuButton,
                  {
                    backgroundColor:
                      mobileFilterOpen || isFiltered ? colors['brand-subtle'] : colors.surface,
                    borderColor:
                      mobileFilterOpen || isFiltered ? colors.brand : colors['border-subtle'],
                  },
                ]}
              >
                <ListFilter
                  size={tokens.icon.size.md}
                  color={
                    mobileFilterOpen || isFiltered ? colors['brand-text'] : colors['text-primary']
                  }
                />
                {isFiltered ? (
                  <View style={[styles.filterBadge, { backgroundColor: colors.brand }]}>
                    <AppText variant="caption" tone="onBrand" style={styles.filterBadgeText}>
                      {effectiveSelectedTypeIds.length}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Opciones de OnTrack (Recurrentes, Tipos y Calendarios)"
              accessibilityState={{ expanded: mobileMenuOpen }}
              onPress={() => {
                setMobileFilterOpen(false);
                setMobileMenuOpen((prev) => !prev);
              }}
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
          </View>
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

      {isCompactMobile && mobileFilterOpen && showFilterBar ? (
        <SurfaceCard style={styles.mobileFilterCard}>
          <View style={styles.mobileFilterHeader}>
            <AppText variant="caption" tone="tertiary">
              FILTRAR POR TIPO
            </AppText>
            {isFiltered ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar filtro"
                onPress={clearTypeFilters}
                hitSlop={8}
              >
                <AppText variant="caption" tone="brand">
                  Limpiar
                </AppText>
              </Pressable>
            ) : null}
          </View>
          {renderTypeFilterChips(true)}
        </SurfaceCard>
      ) : null}

      {isCompactMobile && !mobileFilterOpen && isFiltered ? (
        <View
          style={[
            styles.activeFilterPill,
            {
              backgroundColor: colors['brand-subtle'],
              borderColor: colors.brand,
            },
          ]}
        >
          <ListFilter size={14} color={colors['brand-text']} />
          <AppText variant="caption" tone="brand" numberOfLines={1} style={styles.activeFilterText}>
            {activeFilterSummary}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Limpiar filtro"
            onPress={clearTypeFilters}
            hitSlop={8}
            style={styles.activeFilterClear}
          >
            <X size={14} color={colors['brand-text']} />
          </Pressable>
        </View>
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

      {/* Desktop/Tablet single-row Type filter bar */}
      {!isCompactMobile && showFilterBar ? (
        <View style={styles.desktopFilterBar}>
          <ListFilter size={tokens.icon.size.sm} color={colors['text-tertiary']} />
          {renderTypeFilterChips(false)}
        </View>
      ) : null}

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
          items={filteredItems}
          typesById={data.typesById}
          subscriptionsById={data.subscriptionsById}
          todayIso={data.todayIso}
          isFiltered={isFiltered}
          onClearFilters={clearTypeFilters}
          onToggleComplete={(item) => void handleToggleComplete(item)}
          onSelectItem={setSelectedItem}
          onCreateTask={() => openCreate('task')}
        />
      ) : (
        <CalendarView
          items={filteredItems}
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
  mobileHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
  mobileFilterCard: {
    padding: tokens.space['3'],
    gap: tokens.space['2'],
  },
  mobileFilterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    alignSelf: 'flex-start',
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
  },
  activeFilterText: {
    flexShrink: 1,
  },
  activeFilterClear: {
    padding: 2,
  },
  desktopFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  filterChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    paddingRight: tokens.space['2'],
  },
  filterChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['1'],
    minHeight: 34,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: tokens.radius.full,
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
