import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight, LayoutGrid, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { useAuth } from '@/core/auth';
import { BrandLogo } from '@/core/navigation/BrandLogo';
import { SeasonalChromeDecor } from '@/core/navigation/SeasonalChromeDecor';
import { useModules } from '@/core/settings/ModulesProvider';
import { getSeasonalHomeGreeting, tokens, useSeason, useTheme } from '@/core/theme';
import { type ModuleHomeSummary } from '@/modules';
import { AppText, Button, EmptyState, ScreenContainer, SurfaceCard } from '@/shared/ui';

/** Home screen showing active module cards in user-selected order or an empty state. */
export function HomeScreen() {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { colors } = useTheme();
  const { season } = useSeason();
  const { profile } = useAuth();
  const { activeModules } = useModules();
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, ModuleHomeSummary>>({});

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadSummaries() {
        const entries = await Promise.all(
          activeModules.map(async (mod) => {
            if (!mod.definition.getHomeSummary) {
              return null;
            }
            try {
              const summary = await mod.definition.getHomeSummary();
              return [mod.definition.id, summary] as const;
            } catch {
              return null;
            }
          }),
        );

        if (!isActive) {
          return;
        }

        const next: Record<string, ModuleHomeSummary> = {};
        for (const entry of entries) {
          if (entry) {
            next[entry[0]] = entry[1];
          }
        }
        setSummaries(next);
      }

      void loadSummaries();

      return () => {
        isActive = false;
      };
    }, [activeModules]),
  );

  const isTwoColumn = width >= tokens.breakpoint.medium;
  const seasonalGreeting = getSeasonalHomeGreeting(season, profile?.display_name);

  return (
    <ScreenContainer edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <View style={styles.headerTitleRow}>
              {!isTwoColumn ? <BrandLogo variant="isotype" monogramWidth={30} /> : null}
              <AppText variant="title-1">Inicio</AppText>
              <SeasonalChromeDecor surface="home-header" />
            </View>
            <AppText variant="body-sm" tone="secondary">
              {seasonalGreeting
                ? `${seasonalGreeting} · Tus módulos activos, en el orden que elegiste.`
                : 'Tus módulos activos, en el orden que elegiste.'}
            </AppText>
          </View>

          <Button
            label="Gestionar módulos"
            variant="secondary"
            icon={
              <SlidersHorizontal
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['text-primary']}
              />
            }
            onPress={() => router.push('/settings/modules')}
          />
        </View>

        {activeModules.length === 0 ? (
          <EmptyState
            title="Todavía no tienes módulos activos"
            description="Activa los que quieras usar. Puedes cambiarlos cuando quieras."
            icon={
              <LayoutGrid
                size={tokens.icon.size.lg}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
            }
            actionLabel="Activar módulos"
            onAction={() => router.push('/settings/modules')}
          />
        ) : (
          <View style={styles.grid}>
            {activeModules.map((mod) => {
              const Icon = mod.definition.icon;
              const isFocused = focusedId === mod.definition.id;
              const isHovered = hoveredId === mod.definition.id;

              const focusStyle: ViewStyle = isFocused
                ? {
                    outlineColor: colors['focus-ring'],
                    outlineWidth: tokens.border.focus,
                    outlineOffset: tokens.border.focus,
                    outlineStyle: 'solid',
                  }
                : {};

              return (
                <Pressable
                  key={mod.definition.id}
                  accessibilityRole="button"
                  accessibilityLabel={mod.definition.name}
                  onPress={() =>
                    router.push({
                      pathname: '/modules/[moduleId]',
                      params: { moduleId: mod.definition.id },
                    })
                  }
                  onFocus={() => setFocusedId(mod.definition.id)}
                  onBlur={() =>
                    setFocusedId((current) => (current === mod.definition.id ? null : current))
                  }
                  onHoverIn={() => setHoveredId(mod.definition.id)}
                  onHoverOut={() =>
                    setHoveredId((current) => (current === mod.definition.id ? null : current))
                  }
                  style={[
                    styles.cardPressable,
                    isTwoColumn ? styles.cardHalfWidth : styles.cardFullWidth,
                    focusStyle,
                  ]}
                >
                  <SurfaceCard variant={isHovered ? 'raised' : 'default'} style={styles.moduleCard}>
                    <View style={styles.cardHeader}>
                      <View style={styles.cardTitleGroup}>
                        <View
                          style={[
                            styles.moduleIconBadge,
                            { backgroundColor: colors['brand-subtle'] },
                          ]}
                        >
                          <Icon
                            size={tokens.icon.size.lg}
                            strokeWidth={tokens.icon.strokeWidth}
                            color={colors['brand-text']}
                          />
                        </View>
                        <AppText variant="title-3" style={styles.cardTitle} numberOfLines={1}>
                          {mod.definition.name}
                        </AppText>
                      </View>
                      <ChevronRight
                        size={tokens.icon.size.md}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-tertiary']}
                      />
                    </View>

                    {(() => {
                      const summary = summaries[mod.definition.id];
                      if (summary) {
                        return (
                          <View
                            style={[
                              styles.summaryBox,
                              {
                                backgroundColor:
                                  summary.tone === 'error'
                                    ? colors['error-subtle']
                                    : colors['surface-sunken'],
                              },
                            ]}
                          >
                            <AppText
                              variant={summary.tone === 'error' ? 'label' : 'body-sm'}
                              tone={
                                summary.tone === 'error'
                                  ? 'error'
                                  : summary.tone === 'muted'
                                    ? 'tertiary'
                                    : 'primary'
                              }
                              numberOfLines={1}
                            >
                              {summary.text}
                            </AppText>
                          </View>
                        );
                      }

                      return (
                        <View
                          style={[
                            styles.summaryPlaceholder,
                            { borderColor: colors['border-subtle'] },
                          ]}
                        >
                          <AppText variant="body-sm" tone="tertiary">
                            Resumen del módulo (más adelante)
                          </AppText>
                        </View>
                      );
                    })()}
                  </SurfaceCard>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['6'],
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  headerCopy: {
    gap: tokens.space['1'],
    flexShrink: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: tokens.space['2'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['4'],
  },
  cardPressable: {
    borderRadius: tokens.radius.lg,
    minHeight: tokens.layout.minTouchTarget,
  },
  cardFullWidth: {
    width: '100%',
  },
  cardHalfWidth: {
    width: '48%',
  },
  moduleCard: {
    gap: tokens.space['4'],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['3'],
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    flex: 1,
  },
  moduleIconBadge: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
  },
  summaryBox: {
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['2'],
  },
  summaryPlaceholder: {
    borderWidth: tokens.border.hairline,
    borderStyle: 'dashed',
    borderRadius: tokens.radius.sm,
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['3'],
  },
});
