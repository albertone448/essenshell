import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  Unlink,
  User,
} from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { changePasswordWithCurrent, maskEmail, useAuth, validatePasswordChange } from '@/core/auth';
import {
  createTelegramLinkCode,
  sendTelegramTestMessage,
  unlinkTelegramAccount,
} from '@/core/notifications';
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
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { activeModules } = useModules();

  const [telegramBusy, setTelegramBusy] = useState(false);
  const [telegramMessage, setTelegramMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [pendingLinkUrl, setPendingLinkUrl] = useState<string | null>(null);

  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isTelegramLinked = Boolean(profile?.telegram_chat_id);

  const activeCountLabel =
    activeModules.length === 0
      ? 'Sin activos'
      : activeModules.length === 1
        ? '1 activo'
        : `${activeModules.length} activos`;

  const handleLinkTelegram = async () => {
    setTelegramMessage(null);
    setTelegramBusy(true);
    try {
      const { data, error } = await createTelegramLinkCode();
      if (error || !data) {
        setTelegramMessage({
          tone: 'error',
          text: error ?? 'No pudimos generar el enlace de vinculación.',
        });
        return;
      }

      setPendingLinkUrl(data.linkUrl);
      setTelegramMessage({
        tone: 'info',
        text: 'Abrimos Telegram. Toca "Iniciar" en @essenshell_bot y luego pulsa "Actualizar estado".',
      });

      const canOpen = await Linking.canOpenURL(data.linkUrl);
      if (canOpen) {
        await Linking.openURL(data.linkUrl);
      }
    } catch {
      setTelegramMessage({
        tone: 'error',
        text: 'No pudimos abrir Telegram. Intenta de nuevo.',
      });
    } finally {
      setTelegramBusy(false);
    }
  };

  const handleRefreshTelegramStatus = async () => {
    setTelegramBusy(true);
    try {
      await refreshProfile();
      setTelegramMessage(null);
      setPendingLinkUrl(null);
    } finally {
      setTelegramBusy(false);
    }
  };

  const handleSendTest = async () => {
    setTelegramMessage(null);
    setTelegramBusy(true);
    try {
      const { error } = await sendTelegramTestMessage();
      if (error) {
        setTelegramMessage({ tone: 'error', text: error });
        return;
      }
      setTelegramMessage({
        tone: 'success',
        text: 'Listo. Enviamos un mensaje de prueba a tu chat de Telegram.',
      });
    } finally {
      setTelegramBusy(false);
    }
  };

  const handleUnlinkTelegram = async () => {
    setTelegramMessage(null);
    setTelegramBusy(true);
    try {
      const { error } = await unlinkTelegramAccount();
      if (error) {
        setTelegramMessage({ tone: 'error', text: error });
        return;
      }
      setPendingLinkUrl(null);
      await refreshProfile();
      setTelegramMessage({
        tone: 'info',
        text: 'Tu chat de Telegram quedó desvinculado.',
      });
    } finally {
      setTelegramBusy(false);
    }
  };

  const handleOpenPasswordForm = () => {
    setPasswordError(null);
    setPasswordSuccess(null);
    setIsChangingPassword(true);
  };

  const handleCancelPasswordChange = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setIsChangingPassword(false);
  };

  const handlePasswordChange = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    const validationError = validatePasswordChange(currentPassword, newPassword, confirmPassword);
    if (validationError) {
      setPasswordError(validationError);
      return;
    }

    if (!user?.email) {
      setPasswordError('No pudimos identificar tu cuenta. Vuelve a iniciar sesión.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const result = await changePasswordWithCurrent(user.email, currentPassword, newPassword);
      if (result.error) {
        setPasswordError(result.error);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setIsChangingPassword(false);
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
            {isTelegramLinked ? (
              <StatusBadge
                variant="success"
                label="Vinculado"
                icon={
                  <Check
                    size={tokens.icon.size.sm}
                    strokeWidth={tokens.icon.strokeWidth}
                    color={colors.success}
                  />
                }
              />
            ) : (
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
            )}
          </View>

          <AppText variant="body-sm" tone="secondary">
            {isTelegramLinked
              ? 'Tu chat con @essenshell_bot está activo para recibir avisos.'
              : 'Vincula tu chat para recibir avisos donde sí los vas a ver.'}
          </AppText>

          {telegramMessage ? (
            <AppText
              variant="body-sm"
              tone={
                telegramMessage.tone === 'error'
                  ? 'error'
                  : telegramMessage.tone === 'success'
                    ? 'success'
                    : 'info'
              }
              accessibilityLiveRegion="polite"
            >
              {telegramMessage.text}
            </AppText>
          ) : null}

          {pendingLinkUrl && !isTelegramLinked ? (
            <AppText variant="caption" tone="tertiary" selectable>
              {pendingLinkUrl}
            </AppText>
          ) : null}

          <View style={styles.actionsRow}>
            {isTelegramLinked ? (
              <>
                <Button
                  label="Enviar mensaje de prueba"
                  variant="primary"
                  loading={telegramBusy}
                  icon={
                    <Send
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-on-brand']}
                    />
                  }
                  onPress={() => void handleSendTest()}
                />
                <Button
                  label="Desvincular"
                  variant="secondary"
                  disabled={telegramBusy}
                  icon={
                    <Unlink
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-primary']}
                    />
                  }
                  onPress={() => void handleUnlinkTelegram()}
                />
              </>
            ) : (
              <>
                <Button
                  label="Vincular Telegram"
                  variant="primary"
                  loading={telegramBusy}
                  icon={
                    <ExternalLink
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-on-brand']}
                    />
                  }
                  onPress={() => void handleLinkTelegram()}
                />
                <Button
                  label="Actualizar estado"
                  variant="secondary"
                  disabled={telegramBusy}
                  icon={
                    <RefreshCw
                      size={tokens.icon.size.sm}
                      strokeWidth={tokens.icon.strokeWidth}
                      color={colors['text-primary']}
                    />
                  }
                  onPress={() => void handleRefreshTelegramStatus()}
                />
              </>
            )}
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

          <View style={styles.actionsRow}>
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

          {isChangingPassword ? (
            <>
              <TextField
                label="Contraseña actual"
                placeholder="Escribe tu contraseña actual"
                secureTextEntry
                autoCapitalize="none"
                value={currentPassword}
                onChangeText={(value) => {
                  setCurrentPassword(value);
                  if (passwordError) setPasswordError(null);
                }}
              />

              <TextField
                label="Nueva contraseña"
                placeholder="Mínimo 8 caracteres"
                secureTextEntry
                autoCapitalize="none"
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  if (passwordError) setPasswordError(null);
                }}
              />

              <TextField
                label="Confirmar nueva contraseña"
                placeholder="Repite la nueva contraseña"
                secureTextEntry
                autoCapitalize="none"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  if (passwordError) setPasswordError(null);
                }}
              />

              {passwordError ? (
                <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
                  {passwordError}
                </AppText>
              ) : null}

              <View style={styles.actionsRow}>
                <Button
                  label="Guardar contraseña"
                  variant="primary"
                  loading={updatingPassword}
                  onPress={() => void handlePasswordChange()}
                />
                <Button
                  label="Cancelar"
                  variant="secondary"
                  disabled={updatingPassword}
                  onPress={handleCancelPasswordChange}
                />
              </View>
            </>
          ) : (
            <>
              <AppText variant="body-sm" tone="secondary">
                Actualiza tu contraseña confirmando primero la actual.
              </AppText>

              {passwordSuccess ? (
                <AppText variant="body-sm" tone="success" accessibilityLiveRegion="polite">
                  {passwordSuccess}
                </AppText>
              ) : null}

              <View style={styles.cardAction}>
                <Button
                  label="Cambiar contraseña"
                  variant="secondary"
                  onPress={handleOpenPasswordForm}
                />
              </View>
            </>
          )}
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
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space['2'],
  },
});
