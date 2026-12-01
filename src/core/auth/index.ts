export { AuthProvider, useAuth, type AuthContextValue } from './AuthProvider';
export {
  fetchUserProfile,
  markOnboardingCompleted,
  requestPasswordRecovery,
  signInWithIdentifier,
  updateCurrentUserPassword,
  verifyRecoveryCode,
  type RecoveryRequestResult,
} from './authService';
export {
  classifyIdentifier,
  getUserInitials,
  maskEmail,
  MIN_PASSWORD_LENGTH,
  USERNAME_REGEX,
  validateOtpCode,
  validatePassword,
  type IdentifierClassification,
} from './authUtils';
export { LoginScreen } from './LoginScreen';
export { RecoverPasswordScreen } from './RecoverPasswordScreen';
