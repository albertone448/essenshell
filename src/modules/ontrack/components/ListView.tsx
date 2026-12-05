import { CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { tokens, useTheme } from '@/core/theme';
import { ItemRow } from '@/modules/ontrack/components/ItemRow';
import {
  type OnTrackCalendarSubscription,
  type OnTrackItem,
  type OnTrackType,
} from '@/modules/ontrack/types';
import { formatDateHeadingEs } from '@/modules/ontrack/utils/dateUtils';
import { groupItemsForListView } from '@/modules/ontrack/utils/listUtils';
import { AppText, Button, EmptyState } from '@/shared/ui';

export interface ListViewProps {
  items: readonly OnTrackItem[];
  typesById: ReadonlyMap<string, OnTrackType>;
  subscriptionsById?: ReadonlyMap<string, OnTrackCalendarSubscription>;
  todayIso: string;
  isFiltered?: boolean;
  onClearFilters?: () => void;
  onToggleComplete: (item: OnTrackItem) => void;
  onSelectItem: (item: OnTrackItem) => void;
  onCreateTask: () => void;
}

/**
 * Single-scroll Lista view with 5 hierarchical sections:
 * 1. Atrasadas, 2. Hoy, 3. Próximos (7 days + expand), 4. Sin fecha (collapsible), 5. Finalizadas (collapsed by default).
 */
export function ListView({
  items,
  typesById,
  subscriptionsById,
  todayIso,
  isFiltered = false,
  onClearFilters,
  onToggleComplete,
  onSelectItem,
  onCreateTask,
}: ListViewProps) {
  const { colors } = useTheme();
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [noDateOpen, setNoDateOpen] = useState(true);
  const [finishedOpen, setFinishedOpen] = useState(false);

  const sections = useMemo(
    () => groupItemsForListView(items, todayIso, { showAllUpcoming }),
    [items, todayIso, showAllUpcoming],
  );

  const hasAnyPending =
    sections.overdue.length > 0 ||
    sections.today.length > 0 ||
    sections.upcomingDays.length > 0 ||
    sections.beyondUpcomingCount > 0 ||
    sections.noDate.length > 0;

  return (
    <View style={styles.container}>
      {!hasAnyPending ? (
        isFiltered ? (
          <EmptyState
            title="Sin elementos con este filtro"
            description="No hay tareas ni eventos pendientes para los tipos seleccionados."
            icon={
              <CheckCircle2
                size={tokens.icon.size.lg}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
            }
            actionLabel="Limpiar filtro"
            onAction={onClearFilters}
          />
        ) : (
          <EmptyState
            title="Todo al día"
            description="No tienes tareas ni eventos pendientes. Crea uno nuevo cuando lo necesites."
            icon={
              <CheckCircle2
                size={tokens.icon.size.lg}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
            }
            actionLabel="Nueva tarea"
            onAction={onCreateTask}
          />
        )
      ) : (
        <>
          {/* 1. Atrasadas */}
          {sections.overdue.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="overline" tone="error">
                  ATRASADAS ({sections.overdue.length})
                </AppText>
              </View>
              <View style={styles.list}>
                {sections.overdue.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    type={item.type_id ? typesById.get(item.type_id) : undefined}
                    subscriptionName={
                      item.subscription_id
                        ? subscriptionsById?.get(item.subscription_id)?.name
                        : undefined
                    }
                    todayIso={todayIso}
                    isOverdue
                    onToggleComplete={onToggleComplete}
                    onPress={onSelectItem}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* 2. Hoy */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="overline" tone="brand">
                HOY ({sections.today.length})
              </AppText>
            </View>
            {sections.today.length === 0 ? (
              <AppText variant="body-sm" tone="tertiary">
                Nada programado para hoy.
              </AppText>
            ) : (
              <View style={styles.list}>
                {sections.today.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    type={item.type_id ? typesById.get(item.type_id) : undefined}
                    subscriptionName={
                      item.subscription_id
                        ? subscriptionsById?.get(item.subscription_id)?.name
                        : undefined
                    }
                    todayIso={todayIso}
                    onToggleComplete={onToggleComplete}
                    onPress={onSelectItem}
                  />
                ))}
              </View>
            )}
          </View>

          {/* 3. Próximos */}
          {sections.upcomingDays.length > 0 || sections.beyondUpcomingCount > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="overline" tone="secondary">
                  PRÓXIMOS {showAllUpcoming ? '' : '(7 DÍAS)'}
                </AppText>
              </View>

              <View style={styles.dayGroups}>
                {sections.upcomingDays.map((group) => (
                  <View key={group.date} style={styles.dayGroup}>
                    <AppText variant="label" tone="secondary">
                      {formatDateHeadingEs(group.date, todayIso)}
                    </AppText>
                    <View style={styles.list}>
                      {group.items.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          type={item.type_id ? typesById.get(item.type_id) : undefined}
                          todayIso={todayIso}
                          onToggleComplete={onToggleComplete}
                          onPress={onSelectItem}
                        />
                      ))}
                    </View>
                  </View>
                ))}
              </View>

              {sections.beyondUpcomingCount > 0 && !showAllUpcoming ? (
                <View style={styles.expandAction}>
                  <Button
                    label={`Ver más adelante (+${sections.beyondUpcomingCount})`}
                    variant="secondary"
                    onPress={() => setShowAllUpcoming(true)}
                  />
                </View>
              ) : showAllUpcoming ? (
                <View style={styles.expandAction}>
                  <Button
                    label="Mostrar solo próximos 7 días"
                    variant="secondary"
                    onPress={() => setShowAllUpcoming(false)}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          {/* 4. Sin fecha */}
          {sections.noDate.length > 0 ? (
            <View style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: noDateOpen }}
                onPress={() => setNoDateOpen((prev) => !prev)}
                style={styles.collapsibleHeader}
              >
                {noDateOpen ? (
                  <ChevronDown
                    size={tokens.icon.size.sm}
                    strokeWidth={tokens.icon.strokeWidth}
                    color={colors['text-secondary']}
                  />
                ) : (
                  <ChevronRight
                    size={tokens.icon.size.sm}
                    strokeWidth={tokens.icon.strokeWidth}
                    color={colors['text-secondary']}
                  />
                )}
                <AppText variant="overline" tone="secondary">
                  SIN FECHA ({sections.noDate.length})
                </AppText>
              </Pressable>

              {noDateOpen ? (
                <View style={styles.list}>
                  {sections.noDate.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      type={item.type_id ? typesById.get(item.type_id) : undefined}
                      todayIso={todayIso}
                      onToggleComplete={onToggleComplete}
                      onPress={onSelectItem}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      {/* 5. Finalizadas (collapsed by default) */}
      {sections.finished.length > 0 ? (
        <View
          style={[
            styles.section,
            styles.finishedSection,
            { borderTopColor: colors['border-subtle'] },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: finishedOpen }}
            onPress={() => setFinishedOpen((prev) => !prev)}
            style={styles.collapsibleHeader}
          >
            {finishedOpen ? (
              <ChevronDown
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-tertiary']}
              />
            ) : (
              <ChevronRight
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-tertiary']}
              />
            )}
            <AppText variant="overline" tone="tertiary">
              FINALIZADAS ({sections.finished.length})
            </AppText>
          </Pressable>

          {finishedOpen ? (
            <View style={styles.list}>
              {sections.finished.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  type={item.type_id ? typesById.get(item.type_id) : undefined}
                  todayIso={todayIso}
                  onToggleComplete={onToggleComplete}
                  onPress={onSelectItem}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['6'],
  },
  section: {
    gap: tokens.space['2'],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['1'],
    minHeight: 36,
  },
  list: {
    gap: tokens.space['2'],
  },
  dayGroups: {
    gap: tokens.space['4'],
  },
  dayGroup: {
    gap: tokens.space['2'],
  },
  expandAction: {
    alignSelf: 'flex-start',
    paddingTop: tokens.space['1'],
  },
  finishedSection: {
    borderTopWidth: tokens.border.hairline,
    paddingTop: tokens.space['4'],
  },
});
