import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  KeyRound,
  LayoutGrid,
  LogOut,
  MessageSquare,
  User,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { maskEmail, updateCurrentUserPassword, useAuth, validatePassword } from '@/core/auth';
import { useModules } from '@/core/settings/ModulesProvider';
import { type ThemePreference, tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, StatusBadge, SurfaceCard, TextField } from '@/shared/ui';

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** Shell settings screen grouping Telegram, profile, modules, appearance, password, and sign-out. */
export function SettingsScreen() {
  const router = useRouter();
  const { preference, setPreference, colors } = useTheme();
  const { user, profile, signOut } = useAuth();
  const { activeModules } = useModules();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const activeCountLabel =
    activeModules.length === 0
      ? 'Sin activos'
      : activeModules.length === 1
        ? '1 activo'
        : `${activeModules.length} activos`;

  const handlePasswordChange = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    const validationError = validatePassword(newPassword);
    if (validationError) {
      setPasswordError(validationError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Las contraseñas no coinciden.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const result = await updateCurrentUserPassword(newPassword);
      if (result.error) {
        setPasswordError(result.error);
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Listo. Tu contraseña se actualizó.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/login');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right']}>
      <View style={styles.container}>
        <AppText variant="title-1">Ajustes</AppText>

        <SurfaceCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <MessageSquare
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
              <AppText variant="title-3">Telegram</AppText>
            </View>
            <StatusBadge
              variant="warning"
              label="Sin vincular"
              icon={
                <AlertTriangle
                  size={tokens.icon.size.sm}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors.warning}
                />
              }
            />
          </View>

          <AppText variant="body-sm" tone="secondary">
            Vincula tu chat para recibir avisos donde sí los vas a ver.
          </AppText>

          <View style={styles.cardAction}>
            <Button label="Vincular Telegram" variant="secondary" disabled />
            <AppText variant="caption" tone="tertiary">
              Disponible al conectar el bot en la Fase 4.
            </AppText>
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <View style={styles.titleRow}>
            <User
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
            <AppText variant="title-3">Perfil</AppText>
          </View>

          <View style={styles.profileList}>
            <View style={styles.profileItem}>
              <AppText variant="caption" tone="tertiary">
                NOMBRE
              </AppText>
              <AppText variant="body">{profile?.display_name ?? 'Sin nombre'}</AppText>
            </View>

            <View style={styles.profileItem}>
              <AppText variant="caption" tone="tertiary">
                USUARIO
              </AppText>
              <AppText variant="body">
                {profile?.username ? `@${profile.username}` : 'Sin usuario asignado'}
              </AppText>
            </View>

            <View style={styles.profileItem}>
              <AppText variant="caption" tone="tertiary">
                CORREO
              </AppText>
              <AppText variant="body">{user?.email ? maskEmail(user.email) : '—'}</AppText>
            </View>
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <LayoutGrid
                size={tokens.icon.size.md}
                strokeWidth={tokens.icon.strokeWidth}
                color={colors['brand-text']}
              />
              <AppText variant="title-3">Módulos</AppText>
            </View>
            <StatusBadge
              variant={activeModules.length > 0 ? 'info' : 'neutral'}
              label={activeCountLabel}
            />
          </View>

          <AppText variant="body-sm" tone="secondary">
            Elige qué módulos quieres ver y en qué orden aparecen en Inicio y la barra inferior.
          </AppText>

          <View style={styles.cardAction}>
            <Button
              label="Gestionar módulos"
              variant="secondary"
              onPress={() => router.push('/settings/modules')}
            />
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <AppText variant="title-3">Apariencia</AppText>
          <AppText variant="body-sm" tone="secondary">
            Sigue la preferencia del sistema por defecto o fija el tema manualmente.
          </AppText>

          <View style={styles.appearanceRow}>
            {APPEARANCE_OPTIONS.map((option) => (
              <Button
                key={option.value}
                label={option.label}
                variant={preference === option.value ? 'primary' : 'secondary'}
                onPress={() => setPreference(option.value)}
              />
            ))}
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <View style={styles.titleRow}>
            <KeyRound
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors['brand-text']}
            />
            <AppText variant="title-3">Cambiar contraseña</AppText>
          </View>

          <TextField
            label="Nueva contraseña"
            placeholder="Mínimo 8 caracteres"
            secureTextEntry
            autoCapitalize="none"
            value={newPassword}
            onChangeText={(value) => {
              setNewPassword(value);
              if (passwordError) setPasswordError(null);
              if (passwordSuccess) setPasswordSuccess(null);
            }}
          />

          <TextField
            label="Confirmar contraseña"
            placeholder="Repite la nueva contraseña"
            secureTextEntry
            autoCapitalize="none"
            value={confirmPassword}
            onChangeText={(value) => {
              setConfirmPassword(value);
              if (passwordError) setPasswordError(null);
              if (passwordSuccess) setPasswordSuccess(null);
            }}
          />

          {passwordError ? (
            <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
              {passwordError}
            </AppText>
          ) : passwordSuccess ? (
            <AppText variant="body-sm" tone="success" accessibilityLiveRegion="polite">
              {passwordSuccess}
            </AppText>
          ) : null}

          <View style={styles.cardAction}>
            <Button
              label="Actualizar contraseña"
              variant="secondary"
              loading={updatingPassword}
              onPress={() => void handlePasswordChange()}
            />
          </View>
        </SurfaceCard>

        <SurfaceCard style={styles.card}>
          <View style={styles.titleRow}>
            <LogOut
              size={tokens.icon.size.md}
              strokeWidth={tokens.icon.strokeWidth}
              color={colors.error}
            />
            <AppText variant="title-3">Sesión</AppText>
          </View>
          <AppText variant="body-sm" tone="secondary">
            Tu sesión se mantiene abierta en este dispositivo hasta que la cierres.
          </AppText>
          <View style={styles.cardAction}>
            <Button
              label="Cerrar sesión"
              variant="destructive"
              loading={signingOut}
              onPress={() => void handleSignOut()}
            />
          </View>
        </SurfaceCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.space['5'],
  },
  card: {
    gap: tokens.space['3'],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space['2'],
  },
  profileList: {
    gap: tokens.space['3'],
  },
  profileItem: {
    gap: tokens.space['0.5'],
  },
  cardAction: {
    gap: tokens.space['2'],
    paddingTop: tokens.space['1'],
  },
  appearanceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
});
