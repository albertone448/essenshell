import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { signInWithIdentifier } from '@/core/auth/authService';
import { classifyIdentifier } from '@/core/auth/authUtils';
import { BrandLogo } from '@/core/navigation/BrandLogo';
import { tokens, useTheme } from '@/core/theme';
import { AppText, Button, ScreenContainer, SurfaceCard, TextField } from '@/shared/ui';

/** Sign-in screen accepting email or username + password, matching Brand Book p. 23. */
export function LoginScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [identifierError, setIdentifierError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFormError(null);
    const classified = classifyIdentifier(identifier);
    if (classified.kind === 'invalid') {
      setIdentifierError(classified.error);
      return;
    }
    setIdentifierError(undefined);

    if (password.length === 0) {
      setFormError('Escribe tu contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithIdentifier(identifier, password);
      if (result.error) {
        setFormError(result.error);
      }
    } catch {
      setFormError('No pudimos conectar con el servidor. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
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
          <View style={styles.heading}>
            <AppText variant="title-1">Bienvenido</AppText>
            <AppText variant="body-sm" tone="secondary">
              Inicia sesión en tu cuenta.
            </AppText>
          </View>

          <View style={styles.fields}>
            <TextField
              label="Correo o usuario"
              placeholder="usuario o correo@ejemplo.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              value={identifier}
              errorText={identifierError}
              onChangeText={(value) => {
                setIdentifier(value);
                if (identifierError) {
                  setIdentifierError(undefined);
                }
              }}
              returnKeyType="next"
            />

            <View style={styles.passwordGroup}>
              <TextField
                label="Contraseña"
                placeholder="••••••••"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                onSubmitEditing={() => void handleSubmit()}
              />

              <View style={styles.passwordMetaRow}>
                <Button
                  label={showPassword ? 'Ocultar' : 'Mostrar'}
                  variant="text"
                  icon={
                    showPassword ? (
                      <EyeOff
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['brand-text']}
                      />
                    ) : (
                      <Eye
                        size={tokens.icon.size.sm}
                        strokeWidth={tokens.icon.strokeWidth}
                        color={colors['brand-text']}
                      />
                    )
                  }
                  onPress={() => setShowPassword((prev) => !prev)}
                />

                <Button
                  label="¿Olvidaste tu contraseña?"
                  variant="text"
                  onPress={() => router.push('/recover')}
                />
              </View>
            </View>
          </View>

          {formError ? (
            <AppText variant="body-sm" tone="error" accessibilityLiveRegion="polite">
              {formError}
            </AppText>
          ) : null}

          <Button
            label="Entrar"
            variant="primary"
            fullWidth
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
        </SurfaceCard>

        <AppText variant="caption" tone="tertiary" style={styles.footerSignature}>
          essenshell · by Albertone
        </AppText>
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
    gap: tokens.space['5'],
    padding: tokens.space['6'],
  },
  heading: {
    gap: tokens.space['1'],
  },
  fields: {
    gap: tokens.space['4'],
  },
  passwordGroup: {
    gap: tokens.space['1'],
  },
  passwordMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  footerSignature: {
    textAlign: 'center',
  },
});
