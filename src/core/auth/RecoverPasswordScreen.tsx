import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useAuth } from '@/core/auth/AuthProvider';
import {
  requestPasswordRecovery,
  updateCurrentUserPassword,
  verifyRecoveryCode,
} from '@/core/auth/authService';
import { classifyIdentifier, validateOtpCode, validatePassword } from '@/core/auth/authUtils';
import { BrandLogo } from '@/core/navigation/BrandLogo';
import { tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, SurfaceCard, TextField } from '@/shared/ui';

type RecoveryStep = 'request' | 'verify' | 'reset';

const RESEND_COOLDOWN_SECONDS = 60;

/** Three-step in-app password recovery flow using a 6-digit email OTP code. */
export function RecoverPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { setIsRecoveryFlow } = useAuth();

  const [step, setStep] = useState<RecoveryStep>('request');
  const [identifier, setIdentifier] = useState('');
  const [resolvedKind, setResolvedKind] = useState<'email' | 'username'>('email');
  const [resolvedNormalized, setResolvedNormalized] = useState('');
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestCode = async () => {
    setError(null);
    const classified = classifyIdentifier(identifier);
    if (classified.kind === 'invalid') {
      setError(classified.error);
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestPasswordRecovery(identifier);
      if (result.error) {
        setError(result.error);
        return;
      }
      setResolvedKind(result.kind);
      setResolvedNormalized(result.normalized);
      setMaskedEmail(result.maskedEmail);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep('verify');
    } catch {
      setError('No pudimos enviar el código. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async () => {
    setError(null);
    const codeError = validateOtpCode(otpCode);
    if (codeError) {
      setError(codeError);
      return;
    }

    setSubmitting(true);
    setIsRecoveryFlow(true);
    try {
      const result = await verifyRecoveryCode(resolvedKind, resolvedNormalized, otpCode);
      if (result.error) {
        setIsRecoveryFlow(false);
        setError(result.error);
        return;
      }
      setStep('reset');
    } catch {
      setIsRecoveryFlow(false);
      setError('No pudimos validar el código. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePassword = async () => {
    setError(null);
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await updateCurrentUserPassword(newPassword);
      if (result.error) {
        setError(result.error);
        return;
      }
      setIsRecoveryFlow(false);
      router.replace('/');
    } catch {
      setError('No pudimos guardar la nueva contraseña.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToLogin = () => {
    setIsRecoveryFlow(false);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  return (
    <ScreenContainer contentStyle={styles.screenContent}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.centerColumn}
      >
        <View style={styles.logoHeader}>
          <BrandLogo variant="horizontal" />
        </View>

        <SurfaceCard style={styles.card}>
          <View style={styles.topRow}>
            <Button
              label="Volver a entrar"
              variant="text"
              icon={
                <ArrowLeft
                  size={tokens.icon.size.sm}
                  strokeWidth={tokens.icon.strokeWidth}
                  color={colors['brand-text']}
                />
              }
              onPress={handleBackToLogin}
            />
          </View>

          {step === 'request' ? (
            <View style={styles.stepContent}>
              <View style={styles.heading}>
                <AppText variant="title-1">Recuperar contraseña</AppText>
                <AppText variant="body-sm" tone="secondary">
                  Te enviaremos un código de 6 dígitos a tu correo para elegir una nueva contraseña.
                </AppText>
              </View>

              <TextField
                label="Correo o usuario"
                placeholder="albertone"
                autoCapitalize="none"
                autoCorrect={false}
                value={identifier}
                onChangeText={setIdentifier}
                onSubmitEditing={() => void handleRequestCode()}
              />

              {error ? (
                <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
                  {error}
                </AppText>
              ) : null}

              <Button
                label="Enviar código"
                variant="primary"
                fullWidth
                loading={submitting}
                onPress={() => void handleRequestCode()}
              />
            </View>
          ) : step === 'verify' ? (
            <View style={styles.stepContent}>
              <View style={styles.heading}>
                <AppText variant="title-1">Revisa tu correo</AppText>
                <AppText variant="body-sm" tone="secondary">
                  {maskedEmail
                    ? `Enviamos un código de 6 dígitos a ${maskedEmail}.`
                    : 'Si la cuenta existe, enviamos un código de 6 dígitos a tu correo registrado.'}
                </AppText>
              </View>

              <TextField
                label="Código de 6 dígitos"
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={8}
                value={otpCode}
                onChangeText={setOtpCode}
                onSubmitEditing={() => void handleVerifyCode()}
              />

              {error ? (
                <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
                  {error}
                </AppText>
              ) : null}

              <Button
                label="Continuar"
                variant="primary"
                fullWidth
                loading={submitting}
                onPress={() => void handleVerifyCode()}
              />

              <Button
                label={
                  cooldown > 0
                    ? `Reenviar en 0:${String(cooldown).padStart(2, '0')}`
                    : 'Reenviar código'
                }
                variant="text"
                disabled={cooldown > 0 || submitting}
                onPress={() => void handleRequestCode()}
              />
            </View>
          ) : (
            <View style={styles.stepContent}>
              <View style={styles.heading}>
                <AppText variant="title-1">Nueva contraseña</AppText>
                <AppText variant="body-sm" tone="secondary">
                  Elige una contraseña de al menos 8 caracteres.
                </AppText>
              </View>

              <TextField
                label="Nueva contraseña"
                placeholder="Mínimo 8 caracteres"
                secureTextEntry
                autoCapitalize="none"
                value={newPassword}
                onChangeText={setNewPassword}
              />

              <TextField
                label="Confirmar contraseña"
                placeholder="Repite tu contraseña"
                secureTextEntry
                autoCapitalize="none"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                onSubmitEditing={() => void handleSavePassword()}
              />

              {error ? (
                <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
                  {error}
                </AppText>
              ) : null}

              <Button
                label="Guardar contraseña"
                variant="primary"
                fullWidth
                loading={submitting}
                onPress={() => void handleSavePassword()}
              />
            </View>
          )}
        </SurfaceCard>
      </KeyboardAvoidingView>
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
    maxWidth: 440,
    gap: tokens.space['6'],
    alignItems: 'center',
  },
  logoHeader: {
    alignItems: 'center',
  },
  card: {
    width: '100%',
    gap: tokens.space['4'],
    padding: tokens.space['6'],
  },
  topRow: {
    alignItems: 'flex-start',
  },
  stepContent: {
    gap: tokens.space['4'],
  },
  heading: {
    gap: tokens.space['1'],
  },
});
