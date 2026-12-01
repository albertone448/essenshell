import {
  classifyIdentifier,
  getUserInitials,
  maskEmail,
  validateOtpCode,
  validatePassword,
  validatePasswordChange,
} from '@/core/auth/authUtils';

describe('authUtils', () => {
  describe('classifyIdentifier', () => {
    it('classifies valid emails and normalizes case/whitespace', () => {
      expect(classifyIdentifier('  Alberto@Gmail.com ')).toEqual({
        kind: 'email',
        value: 'alberto@gmail.com',
      });
    });

    it('classifies valid usernames and rejects spaces/symbols or invalid lengths', () => {
      expect(classifyIdentifier('Albertone_448')).toEqual({
        kind: 'username',
        value: 'albertone_448',
      });

      expect(classifyIdentifier('albert one')).toEqual({
        kind: 'invalid',
        value: 'albert one',
        error: 'Sin espacios ni símbolos.',
      });

      expect(classifyIdentifier('ab')).toEqual({
        kind: 'invalid',
        value: 'ab',
        error: 'Usa entre 3 y 20 caracteres.',
      });
    });
  });

  describe('maskEmail', () => {
    it('masks the local part keeping only the first character and domain', () => {
      expect(maskEmail('albertone448@gmail.com')).toBe('a•••@gmail.com');
    });
  });

  describe('validatePassword & validateOtpCode', () => {
    it('enforces minimum 8-character passwords', () => {
      expect(validatePassword('1234567')).not.toBeNull();
      expect(validatePassword('12345678')).toBeNull();
    });

    it('validates 6-digit recovery OTP codes', () => {
      expect(validateOtpCode('123456')).toBeNull();
      expect(validateOtpCode('12ab56')).not.toBeNull();
      expect(validateOtpCode('123')).not.toBeNull();
    });

    it('validates in-session password change with current password and confirmation', () => {
      expect(validatePasswordChange('', 'newpass123', 'newpass123')).toBe(
        'Escribe tu contraseña actual.',
      );
      expect(validatePasswordChange('oldpass123', 'short', 'short')).not.toBeNull();
      expect(validatePasswordChange('oldpass123', 'newpass123', 'otherpass123')).toBe(
        'Las contraseñas no coinciden.',
      );
      expect(validatePasswordChange('samepass123', 'samepass123', 'samepass123')).toBe(
        'La nueva contraseña debe ser distinta a la actual.',
      );
      expect(validatePasswordChange('oldpass123', 'newpass123', 'newpass123')).toBeNull();
    });
  });

  describe('getUserInitials', () => {
    it('extracts two uppercase initials cleanly', () => {
      expect(getUserInitials('Alberto Navarro', null, null)).toBe('AN');
      expect(getUserInitials('Alberto', null, null)).toBe('AL');
      expect(getUserInitials(null, 'albertone448', null)).toBe('AL');
    });
  });
});
