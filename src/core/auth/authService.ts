import { classifyIdentifier, maskEmail } from '@/core/auth/authUtils';
import {
  isSupabaseConfigured,
  type ProfileRow,
  supabase,
  supabasePublishableKey,
  supabaseUrl,
} from '@/core/supabase';

interface EdgeSessionResponse {
  access_token: string;
  refresh_token: string;
  error?: string;
}

interface EdgeRecoverRequestResponse {
  ok?: boolean;
  maskedEmail?: string | null;
  error?: string;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado en este entorno (.env.local).');
  }
}

async function callPublicEdgeFunction<TResponse>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<{ data: TResponse | null; error: string | null }> {
  assertConfigured();

  const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabasePublishableKey,
    },
    body: JSON.stringify(body),
  });

  const json = (await response.json().catch(() => null)) as (TResponse & { error?: string }) | null;

  if (!response.ok) {
    return {
      data: null,
      error: json?.error ?? 'No pudimos completar la solicitud. Intenta de nuevo.',
    };
  }

  return { data: json, error: null };
}

/** Signs in with either email (direct Supabase Auth) or username (Edge Function). */
export async function signInWithIdentifier(
  rawIdentifier: string,
  password: string,
): Promise<{ error: string | null }> {
  const classified = classifyIdentifier(rawIdentifier);
  if (classified.kind === 'invalid') {
    return { error: classified.error };
  }

  if (classified.kind === 'email') {
    assertConfigured();
    const { error } = await supabase.auth.signInWithPassword({
      email: classified.value,
      password,
    });
    if (error) {
      return { error: 'Correo o contraseña incorrectos.' };
    }
    return { error: null };
  }

  const { data, error } = await callPublicEdgeFunction<EdgeSessionResponse>('login-with-username', {
    username: classified.value,
    password,
  });

  if (error || !data?.access_token || !data?.refresh_token) {
    return { error: error ?? 'Usuario o contraseña incorrectos.' };
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });

  if (sessionError) {
    return { error: 'No pudimos guardar la sesión. Intenta de nuevo.' };
  }

  return { error: null };
}

export interface RecoveryRequestResult {
  kind: 'email' | 'username';
  normalized: string;
  maskedEmail: string | null;
  error: string | null;
}

/** Requests a 6-digit password recovery code via email or username without leaking email. */
export async function requestPasswordRecovery(
  rawIdentifier: string,
): Promise<RecoveryRequestResult> {
  const classified = classifyIdentifier(rawIdentifier);
  if (classified.kind === 'invalid') {
    return { kind: 'email', normalized: '', maskedEmail: null, error: classified.error };
  }

  if (classified.kind === 'email') {
    assertConfigured();
    const { error } = await supabase.auth.resetPasswordForEmail(classified.value);
    if (error) {
      return {
        kind: 'email',
        normalized: classified.value,
        maskedEmail: null,
        error: 'No pudimos enviar el código en este momento. Intenta de nuevo.',
      };
    }

    return {
      kind: 'email',
      normalized: classified.value,
      maskedEmail: maskEmail(classified.value),
      error: null,
    };
  }

  const { data, error } = await callPublicEdgeFunction<EdgeRecoverRequestResponse>(
    'recover-with-username',
    {
      action: 'request',
      username: classified.value,
    },
  );

  if (error) {
    return { kind: 'username', normalized: classified.value, maskedEmail: null, error };
  }

  return {
    kind: 'username',
    normalized: classified.value,
    maskedEmail: data?.maskedEmail ?? null,
    error: null,
  };
}

/** Verifies the 6-digit recovery code and establishes a recovery session. */
export async function verifyRecoveryCode(
  kind: 'email' | 'username',
  normalized: string,
  token: string,
): Promise<{ error: string | null }> {
  const cleanToken = token.trim();

  if (kind === 'email') {
    assertConfigured();
    const { error } = await supabase.auth.verifyOtp({
      email: normalized,
      token: cleanToken,
      type: 'recovery',
    });

    if (error) {
      return { error: 'El código no es válido o ya venció.' };
    }
    return { error: null };
  }

  const { data, error } = await callPublicEdgeFunction<EdgeSessionResponse>(
    'recover-with-username',
    {
      action: 'verify',
      username: normalized,
      token: cleanToken,
    },
  );

  if (error || !data?.access_token || !data?.refresh_token) {
    return { error: error ?? 'El código no es válido o ya venció.' };
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });

  if (sessionError) {
    return { error: 'No pudimos validar tu sesión de recuperación.' };
  }

  return { error: null };
}

/** Updates the currently authenticated user's password. */
export async function updateCurrentUserPassword(
  newPassword: string,
): Promise<{ error: string | null }> {
  assertConfigured();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { error: 'No pudimos actualizar la contraseña. Intenta con otra contraseña.' };
  }
  return { error: null };
}

/** Verifies the user's current password before updating to a new one. */
export async function changePasswordWithCurrent(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ error: string | null }> {
  assertConfigured();

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });

  if (verifyError) {
    return { error: 'La contraseña actual no es correcta.' };
  }

  return updateCurrentUserPassword(newPassword);
}

/** Fetches the current user's profile row under RLS. */
export async function fetchUserProfile(userId: string): Promise<ProfileRow | null> {
  if (!isSupabaseConfigured) {
    return null;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as ProfileRow;
}

/** Marks the first-login module selection onboarding as completed for the user. */
export async function markOnboardingCompleted(userId: string): Promise<{ error: string | null }> {
  assertConfigured();
  const { error } = await supabase
    .from('profiles')
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    return { error: 'No pudimos guardar tu configuración inicial.' };
  }

  return { error: null };
}
