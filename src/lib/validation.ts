import { MIN_PASSWORD_LENGTH } from '@/constants/config';
import i18n from '@/i18n';

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)) ? null : i18n.t('auth.validation.email');
}

export function validateNewPassword(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return i18n.t('auth.validation.passwordLength', { min: MIN_PASSWORD_LENGTH });
  }
  if (password !== confirm) {
    return i18n.t('auth.validation.passwordMismatch');
  }
  return null;
}
