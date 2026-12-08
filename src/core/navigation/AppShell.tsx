import { usePathname, useRouter } from 'expo-router';
import { Home, Settings } from 'lucide-react-native';
import { type PropsWithChildren, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getUserInitials, useAuth } from '@/core/auth';
import { BrandLogo } from '@/core/navigation/BrandLogo';
import {
  getNavigationMode,
  isRouteActive,
  type NavigationMode,
} from '@/core/navigation/navigationUtils';
import { SeasonalChromeDecor } from '@/core/navigation/SeasonalChromeDecor';
import { useModules } from '@/core/settings/ModulesProvider';
import { tokens, useTheme } from '@/core/theme';
import { type ModuleIconComponent } from '@/modules';
import { AppText } from '@/shared/ui';

interface NavItemProps {
  mode: NavigationMode;
  label: string;
  shortLabel?: string;
  icon: ModuleIconComponent;
  active: boolean;
  onPress: () => void;
}

function NavItem({ mode, label, shortLabel, icon: Icon, active, onPress }: NavItemProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const iconColor = active ? colors['brand-text'] : colors['text-secondary'];
  const textTone = active ? 'brand' : 'secondary';

  return (
    <Pressable
      accessibilityRole={mode === 'bottom-bar' ? 'tab' : 'button'}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      onHoverIn={() => setIsHovered(true)}
      onHoverOut={() => setIsHovered(false)}
      style={({ pressed }) => {
        let backgroundColor = 'transparent';
        if (active) {
          backgroundColor = colors['brand-subtle'];
        } else if (pressed || isHovered) {
          backgroundColor = colors['surface-sunken'];
        }

        const focusStyle: ViewStyle = isFocused
          ? {
              outlineColor: colors['focus-ring'],
              outlineWidth: tokens.border.focus,
              outlineOffset: tokens.border.focus,
              outlineStyle: 'solid',
            }
          : {};

        return [
          mode === 'bottom-bar'
            ? styles.bottomBarItem
            : mode === 'rail'
              ? styles.railItem
              : styles.sidebarItem,
          { backgroundColor },
          focusStyle,
        ];
      }}
    >
      <Icon size={tokens.icon.size.md} strokeWidth={tokens.icon.strokeWidth} color={iconColor} />
      {mode === 'sidebar' ? (
        <AppText
          variant={active ? 'body-strong' : 'label'}
          tone={textTone}
          numberOfLines={1}
          style={styles.sidebarLabel}
        >
          {label}
        </AppText>
      ) : mode === 'bottom-bar' ? (
        <AppText variant="caption" tone={textTone} numberOfLines={1}>
          {shortLabel ?? label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

/**
 * Responsive shell layout rendering bottom bar (< 600), rail (600-1023),
 * or full sidebar (>= 1024) around the active route content.
 */
export function AppShell({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();
  const mode = getNavigationMode(width);
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user, profile } = useAuth();
  const { activeModules, favoriteModules } = useModules();

  const initials = getUserInitials(profile?.display_name, profile?.username, user?.email);
  const displayName = profile?.display_name ?? profile?.username ?? 'Usuario';
  const subtitle = profile?.username ? `@${profile.username}` : 'Cuenta activa';

  const homeActive = isRouteActive(pathname, '/');
  const settingsActive = isRouteActive(pathname, '/settings');

  const navigateHome = () => router.push('/');
  const navigateSettings = () => router.push('/settings');
  const navigateModule = (moduleId: string) =>
    router.push({ pathname: '/modules/[moduleId]', params: { moduleId } });

  if (mode === 'bottom-bar') {
    return (
      <View style={[styles.columnRoot, { backgroundColor: colors.bg }]}>
        <View style={styles.contentArea}>{children}</View>

        <View
          accessibilityRole="tablist"
          style={[
            styles.bottomBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors['border-subtle'],
              paddingBottom: insets.bottom,
              minHeight: tokens.layout.bottomBarHeight + insets.bottom,
            },
          ]}
        >
          <NavItem
            mode="bottom-bar"
            label="Inicio"
            icon={Home}
            active={homeActive}
            onPress={navigateHome}
          />
          {favoriteModules.map((mod) => (
            <NavItem
              key={mod.definition.id}
              mode="bottom-bar"
              label={mod.definition.name}
              shortLabel={mod.definition.shortName}
              icon={mod.definition.icon}
              active={isRouteActive(pathname, mod.definition.route)}
              onPress={() => navigateModule(mod.definition.id)}
            />
          ))}
          <NavItem
            mode="bottom-bar"
            label="Ajustes"
            icon={Settings}
            active={settingsActive}
            onPress={navigateSettings}
          />
        </View>
      </View>
    );
  }

  if (mode === 'rail') {
    return (
      <View style={[styles.rowRoot, { backgroundColor: colors.bg }]}>
        <View
          style={[
            styles.rail,
            {
              width: tokens.layout.railWidth,
              backgroundColor: colors.surface,
              borderRightColor: colors['border-subtle'],
              paddingTop: insets.top + tokens.space['4'],
              paddingBottom: insets.bottom + tokens.space['4'],
            },
          ]}
        >
          <SeasonalChromeDecor surface="rail-top" />
          <View style={styles.railLogoSlot}>
            <BrandLogo variant="isotype" />
          </View>

          <ScrollView
            style={styles.navScroll}
            contentContainerStyle={styles.railNavContent}
            showsVerticalScrollIndicator={false}
          >
            <NavItem
              mode="rail"
              label="Inicio"
              icon={Home}
              active={homeActive}
              onPress={navigateHome}
            />
            {activeModules.map((mod) => (
              <NavItem
                key={mod.definition.id}
                mode="rail"
                label={mod.definition.name}
                icon={mod.definition.icon}
                active={isRouteActive(pathname, mod.definition.route)}
                onPress={() => navigateModule(mod.definition.id)}
              />
            ))}
          </ScrollView>

          <View style={styles.railFooter}>
            <NavItem
              mode="rail"
              label="Ajustes"
              icon={Settings}
              active={settingsActive}
              onPress={navigateSettings}
            />
          </View>
          <SeasonalChromeDecor surface="rail-bottom" />
        </View>

        <View style={styles.contentArea}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.rowRoot, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.sidebar,
          {
            width: tokens.layout.sidebarWidth,
            backgroundColor: colors.surface,
            borderRightColor: colors['border-subtle'],
            paddingTop: insets.top + tokens.space['5'],
            paddingBottom: insets.bottom + tokens.space['4'],
          },
        ]}
      >
        <SeasonalChromeDecor surface="sidebar-top" />
        <View style={styles.sidebarLogoSlot}>
          <BrandLogo variant="horizontal" />
        </View>

        <ScrollView
          style={styles.navScroll}
          contentContainerStyle={styles.sidebarNavContent}
          showsVerticalScrollIndicator={false}
        >
          <NavItem
            mode="sidebar"
            label="Inicio"
            icon={Home}
            active={homeActive}
            onPress={navigateHome}
          />

          <View style={styles.sectionHeader}>
            <AppText variant="overline" tone="tertiary">
              MINIAPPS
            </AppText>
          </View>

          {activeModules.length > 0 ? (
            activeModules.map((mod) => (
              <NavItem
                key={mod.definition.id}
                mode="sidebar"
                label={mod.definition.name}
                icon={mod.definition.icon}
                active={isRouteActive(pathname, mod.definition.route)}
                onPress={() => navigateModule(mod.definition.id)}
              />
            ))
          ) : (
            <View style={styles.emptySidebarHint}>
              <AppText variant="body-sm" tone="tertiary">
                Sin miniapps activas
              </AppText>
            </View>
          )}
        </ScrollView>

        <View style={[styles.sidebarFooter, { borderTopColor: colors['border-subtle'] }]}>
          <SeasonalChromeDecor surface="sidebar-divider" />
          <NavItem
            mode="sidebar"
            label="Ajustes"
            icon={Settings}
            active={settingsActive}
            onPress={navigateSettings}
          />

          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors['brand-subtle'] }]}>
              <AppText variant="caption" tone="brand">
                {initials}
              </AppText>
            </View>
            <View style={styles.profileMeta}>
              <AppText variant="label" numberOfLines={1}>
                {displayName}
              </AppText>
              <AppText variant="caption" tone="tertiary" numberOfLines={1}>
                {subtitle}
              </AppText>
            </View>
          </View>
        </View>
        <SeasonalChromeDecor surface="sidebar-bottom" />
      </View>

      <View style={styles.contentArea}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  columnRoot: {
    flex: 1,
  },
  rowRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  contentArea: {
    flex: 1,
  },
  navScroll: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: tokens.border.hairline,
    paddingHorizontal: tokens.space['2'],
    paddingTop: tokens.space['1'],
    gap: tokens.space['1'],
  },
  bottomBarItem: {
    flex: 1,
    minHeight: tokens.layout.minTouchTarget,
    minWidth: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: tokens.space['1'],
    paddingHorizontal: tokens.space['1'],
    gap: tokens.space['0.5'],
  },
  rail: {
    position: 'relative',
    borderRightWidth: tokens.border.hairline,
    alignItems: 'center',
    paddingHorizontal: tokens.space['2'],
  },
  railLogoSlot: {
    minHeight: tokens.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: tokens.space['3'],
  },
  // ScrollView clips overflow, so content keeps room for the focus ring (width + offset).
  railNavContent: {
    alignItems: 'center',
    gap: tokens.space['2'],
    padding: tokens.border.focus * 2,
  },
  railFooter: {
    paddingTop: tokens.space['2'],
    alignItems: 'center',
  },
  railItem: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebar: {
    position: 'relative',
    borderRightWidth: tokens.border.hairline,
    paddingHorizontal: tokens.space['3'],
  },
  sidebarLogoSlot: {
    paddingHorizontal: tokens.space['2'],
    marginBottom: tokens.space['5'],
  },
  sidebarNavContent: {
    gap: tokens.space['1'],
    padding: tokens.border.focus * 2,
  },
  sidebarItem: {
    minHeight: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    paddingHorizontal: tokens.space['3'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
  },
  sidebarLabel: {
    flex: 1,
  },
  sectionHeader: {
    paddingHorizontal: tokens.space['3'],
    paddingTop: tokens.space['4'],
    paddingBottom: tokens.space['1'],
  },
  emptySidebarHint: {
    paddingHorizontal: tokens.space['3'],
    paddingVertical: tokens.space['2'],
  },
  sidebarFooter: {
    position: 'relative',
    borderTopWidth: tokens.border.hairline,
    paddingTop: tokens.space['3'],
    gap: tokens.space['3'],
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
    paddingHorizontal: tokens.space['2'],
  },
  avatar: {
    width: tokens.space['10'],
    height: tokens.space['10'],
    borderRadius: tokens.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: {
    flex: 1,
  },
});
