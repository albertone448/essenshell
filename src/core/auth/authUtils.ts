export const MIN_PASSWORD_LENGTH = 8;
export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6,8}$/;

export type IdentifierClassification =
  | { kind: 'email'; value: string }
  | { kind: 'username'; value: string }
  | { kind: 'invalid'; value: string; error: string };

/** Classifies a login/recovery identifier as email or username with Brand Book error messages. */
export function classifyIdentifier(raw: string): IdentifierClassification {
  const trimmed = raw.trim().toLowerCase();

  if (trimmed.length === 0) {
    return { kind: 'invalid', value: '', error: 'Escribe tu correo o nombre de usuario.' };
  }

  if (trimmed.includes('@')) {
    if (!EMAIL_REGEX.test(trimmed)) {
      return { kind: 'invalid', value: trimmed, error: 'Escribe un correo válido.' };
    }
    return { kind: 'email', value: trimmed };
  }

  if (/[^a-z0-9_]/.test(trimmed)) {
    return { kind: 'invalid', value: trimmed, error: 'Sin espacios ni símbolos.' };
  }

  if (!USERNAME_REGEX.test(trimmed)) {
    return { kind: 'invalid', value: trimmed, error: 'Usa entre 3 y 20 caracteres.' };
  }

  return { kind: 'username', value: trimmed };
}

/** Masks an email address for UI display (e.g. a•••@gmail.com). */
export function maskEmail(email: string): string {
  const [localPart, domainPart] = email.split('@');
  if (!localPart || !domainPart) {
    return '•••';
  }
  return `${localPart.slice(0, 1)}•••@${domainPart}`;
}

/** Validates minimum password length required by Essenshell Auth policy. */
export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  return null;
}

/** Validates an in-session password change requiring the current password and confirmation. */
export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (currentPassword.length === 0) {
    return 'Escribe tu contraseña actual.';
  }

  const newPasswordError = validatePassword(newPassword);
  if (newPasswordError) {
    return newPasswordError;
  }

  if (newPassword !== confirmPassword) {
    return 'Las contraseñas no coinciden.';
  }

  if (newPassword === currentPassword) {
    return 'La nueva contraseña debe ser distinta a la actual.';
  }

  return null;
}

/** Validates the numeric one-time recovery code sent by email. */
export function validateOtpCode(raw: string): string | null {
  const cleaned = raw.trim();
  if (!OTP_REGEX.test(cleaned)) {
    return 'Escribe el código numérico de 6 dígitos.';
  }
  return null;
}

/** Computes a 2-letter avatar monogram from profile display name, username, or email. */
export function getUserInitials(
  displayName?: string | null,
  username?: string | null,
  email?: string | null,
): string {
  const source = (displayName || username || email || 'ES').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
