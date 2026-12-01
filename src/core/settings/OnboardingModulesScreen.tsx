import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useAuth } from '@/core/auth';
import { BrandLogo } from '@/core/navigation/BrandLogo';
import { useModules } from '@/core/settings/ModulesProvider';
import { tokens, useTheme } from '@/core/theme';
import { MODULE_REGISTRY } from '@/modules';
import { AppText, Button, ScreenContainer, SurfaceCard } from '@/shared/ui';

/** First-login module selection screen matching Brand Book p. 25. */
export function OnboardingModulesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { completeOnboarding } = useAuth();
  const { saveInitialSelection } = useModules();

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    MODULE_REGISTRY.map((mod) => mod.id),
  );
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleId = (moduleId: string) => {
    setSelectedIds((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId],
    );
  };

  const finishWithSelection = async (ids: string[]) => {
    setError(null);
    setSubmitting(true);
    try {
      const saveResult = await saveInitialSelection(ids);
      if (saveResult.error) {
        setError(saveResult.error);
        return;
      }

      const onboardingResult = await completeOnboarding();
      if (onboardingResult.error) {
        setError(onboardingResult.error);
        return;
      }

      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer contentStyle={styles.screenContent}>
      <View style={styles.centerColumn}>
        <BrandLogo variant="horizontal" />

        <SurfaceCard style={styles.card}>
          <View style={styles.heading}>
            <AppText variant="title-1">¿Qué módulos quieres usar?</AppText>
            <AppText variant="body-sm" tone="secondary">
              Elige los que te sirven. Los demás no se van a mostrar, y puedes cambiarlo cuando
              quieras en Ajustes.
            </AppText>
          </View>

          <View style={styles.moduleList}>
            {MODULE_REGISTRY.map((mod) => {
              const Icon = mod.icon;
              const isSelected = selectedIds.includes(mod.id);
              const isFocused = focusedId === mod.id;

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
                  key={mod.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={mod.name}
                  accessibilityState={{ checked: isSelected }}
                  onPress={() => toggleId(mod.id)}
                  onFocus={() => setFocusedId(mod.id)}
                  onBlur={() => setFocusedId((cur) => (cur === mod.id ? null : cur))}
                  style={[
                    styles.moduleOption,
                    {
                      backgroundColor: isSelected ? colors['brand-subtle'] : colors.surface,
                      borderColor: isSelected ? colors.brand : colors['border-subtle'],
                    },
                    focusStyle,
                  ]}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      { backgroundColor: isSelected ? colors.surface : colors['surface-sunken'] },
                    ]}
                  >
                    <Icon
                      size={tokens.icon.size.md}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={isSelected ? colors['brand-text'] : colors['text-secondary']}
                    />
                  </View>

                  <View style={styles.moduleCopy}>
                    <AppText variant="title-3">{mod.name}</AppText>
                    <AppText variant="body-sm" tone="secondary">
                      {mod.description}
                    </AppText>
                  </View>

                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: isSelected ? colors.brand : 'transparent',
                        borderColor: isSelected ? colors.brand : colors['border-strong'],
                      },
                    ]}
                  >
                    {isSelected ? (
                      <Check
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-on-brand']}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {error ? (
            <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}

          <View style={styles.actions}>
            <Button
              label="Continuar"
              variant="primary"
              fullWidth
              loading={submitting}
              onPress={() => void finishWithSelection(selectedIds)}
            />
            <Button
              label="Ahora no"
              variant="text"
              fullWidth
              disabled={submitting}
              onPress={() => void finishWithSelection([])}
            />
          </View>
        </SurfaceCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerColumn: {
    width: '100%',
    maxWidth: 520,
    gap: tokens.space['6'],
    alignItems: 'center',
  },
  card: {
    width: '100%',
    gap: tokens.space['5'],
    padding: tokens.space['6'],
  },
  heading: {
    gap: tokens.space['2'],
  },
  moduleList: {
    gap: tokens.space['3'],
  },
  moduleOption: {
    minHeight: tokens.layout.minTouchTarget,
    borderWidth: tokens.border.hairline,
    borderRadius: tokens.radius.md,
    padding: tokens.space['4'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['3'],
  },
  iconContainer: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleCopy: {
    flex: 1,
    gap: tokens.space['0.5'],
  },
  checkbox: {
    width: tokens.space['6'],
    height: tokens.space['6'],
    borderRadius: tokens.radius.xs,
    borderWidth: tokens.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    gap: tokens.space['2'],
  },
});
