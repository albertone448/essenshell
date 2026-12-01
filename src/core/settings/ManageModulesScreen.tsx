import { useRouter } from 'expo-router';
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useModules } from '@/core/settings/ModulesProvider';
import { tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, SurfaceCard } from '@/shared/ui';

interface OrderIconButtonProps {
  direction: 'up' | 'down';
  moduleName: string;
  disabled: boolean;
  onPress: () => void;
}

function OrderIconButton({ direction, moduleName, disabled, onPress }: OrderIconButtonProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const Icon = direction === 'up' ? ArrowUp : ArrowDown;
  const label =
    direction === 'up' ? `Subir ${moduleName} en el orden` : `Bajar ${moduleName} en el orden`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      onHoverIn={() => setIsHovered(true)}
      onHoverOut={() => setIsHovered(false)}
      style={({ pressed }) => {
        const focusStyle: ViewStyle = isFocused
          ? {
              outlineColor: colors['focus-ring'],
              outlineWidth: tokens.border.focus,
              outlineOffset: tokens.border.focus,
              outlineStyle: 'solid',
            }
          : {};

        return [
          styles.iconButton,
          {
            backgroundColor:
              !disabled && (pressed || isHovered) ? colors['surface-sunken'] : colors.surface,
            borderColor: disabled ? colors['border-subtle'] : colors['border-strong'],
          },
          focusStyle,
        ];
      }}
    >
      <Icon
        size={tokens.icon.size.md}
        strokeWidth={tokens.icon.strokeWidth}
        color={disabled ? colors['text-tertiary'] : colors['text-primary']}
      />
    </Pressable>
  );
}

/** Screen for enabling, disabling, and ordering modules per user. */
export function ManageModulesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { modules, activeModules, toggleModule, moveModule } = useModules();

  const disabledModules = modules.filter((item) => !item.enabled);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
    }
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.topActions}>
          <Button
            label="Ajustes"
            variant="text"
            icon={
              <ArrowLeft
                size={tokens.icon.size.sm}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
            }
            onPress={handleBack}
          />
        </View>

        <View style={styles.header}>
          <AppText variant="title-1">Módulos</AppText>
          <AppText variant="body-sm" tone="secondary">
            Los primeros aparecen en la barra inferior. Desactivar un módulo lo oculta y pausa sus
            avisos; tus datos se conservan.
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="overline" tone="tertiary">
            ACTIVOS
          </AppText>

          {activeModules.length === 0 ? (
            <SurfaceCard variant="sunken">
              <AppText variant="body-sm" tone="secondary">
                No hay módulos activos. Activa uno abajo para verlo en Inicio.
              </AppText>
            </SurfaceCard>
          ) : (
            activeModules.map((mod, index) => {
              const Icon = mod.definition.icon;
              return (
                <SurfaceCard key={mod.definition.id} style={styles.moduleRowCard}>
                  <View style={styles.moduleInfo}>
                    <View
                      style={[styles.moduleIconBadge, { backgroundColor: colors['brand-subtle'] }]}
                    >
                      <Icon
                        size={tokens.icon.size.md}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['brand-text']}
                      />
                    </View>
                    <View style={styles.moduleCopy}>
                      <AppText variant="title-3">{mod.definition.name}</AppText>
                      <AppText variant="body-sm" tone="secondary">
                        {mod.definition.description}
                      </AppText>
                    </View>
                  </View>

                  <View style={styles.rowControls}>
                    <View style={styles.orderButtons}>
                      <OrderIconButton
                        direction="up"
                        moduleName={mod.definition.name}
                        disabled={index === 0}
                        onPress={() => moveModule(mod.definition.id, 'up')}
                      />
                      <OrderIconButton
                        direction="down"
                        moduleName={mod.definition.name}
                        disabled={index === activeModules.length - 1}
                        onPress={() => moveModule(mod.definition.id, 'down')}
                      />
                    </View>
                    <Button
                      label="Desactivar"
                      variant="secondary"
                      onPress={() => toggleModule(mod.definition.id, false)}
                    />
                  </View>
                </SurfaceCard>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <AppText variant="overline" tone="tertiary">
            DESACTIVADOS
          </AppText>

          {disabledModules.length === 0 ? (
            <SurfaceCard variant="sunken">
              <AppText variant="body-sm" tone="secondary">
                Todos los módulos están activos.
              </AppText>
            </SurfaceCard>
          ) : (
            disabledModules.map((mod) => {
              const Icon = mod.definition.icon;
              return (
                <SurfaceCard key={mod.definition.id} variant="sunken" style={styles.moduleRowCard}>
                  <View style={styles.moduleInfo}>
                    <View style={[styles.moduleIconBadge, { backgroundColor: colors.surface }]}>
                      <Icon
                        size={tokens.icon.size.md}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['text-secondary']}
                      />
                    </View>
                    <View style={styles.moduleCopy}>
                      <AppText variant="title-3">{mod.definition.name}</AppText>
                      <AppText variant="body-sm" tone="secondary">
                        {mod.definition.description}
                      </AppText>
                    </View>
                  </View>

                  <View style={styles.rowControls}>
                    <Button
                      label="Activar"
                      variant="primary"
                      onPress={() => toggleModule(mod.definition.id, true)}
                    />
                  </View>
                </SurfaceCard>
              );
            })
          )}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['5'],
  },
  topActions: {
    alignItems: 'flex-start',
  },
  header: {
    gap: tokens.space['1'],
  },
  section: {
    gap: tokens.space['3'],
  },
  moduleRowCard: {
    gap: tokens.space['4'],
  },
  moduleInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space['3'],
  },
  moduleIconBadge: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleCopy: {
    flex: 1,
    gap: tokens.space['1'],
  },
  rowControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space['2'],
  },
  orderButtons: {
    flexDirection: 'row',
    gap: tokens.space['2'],
  },
  iconButton: {
    width: tokens.layout.minTouchTarget,
    height: tokens.layout.minTouchTarget,
    borderRadius: tokens.radius.sm,
    borderWidth: tokens.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
