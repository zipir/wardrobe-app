import { AuthError } from '@supabase/supabase-js';

import i18n from '@/i18n';

// Supabase hata kodlarını kullanıcının dilinde anlaşılır mesajlara çevirir.
const KEYS = {
  invalid_credentials: 'auth.errors.invalid_credentials',
  email_not_confirmed: 'auth.errors.email_not_confirmed',
  user_already_exists: 'auth.errors.user_exists',
  email_exists: 'auth.errors.user_exists',
  weak_password: 'auth.errors.weak_password',
  same_password: 'auth.errors.same_password',
  otp_expired: 'auth.errors.otp_expired',
  over_email_send_rate_limit: 'auth.errors.email_rate_limit',
  over_request_rate_limit: 'auth.errors.request_rate_limit',
  email_address_invalid: 'auth.errors.email_invalid',
  email_address_not_authorized: 'auth.errors.email_not_authorized',
  validation_failed: 'auth.errors.validation_failed',
} as const;

export function authErrorMessage(error: unknown) {
  if (error instanceof AuthError && error.code && error.code in KEYS) {
    return i18n.t(KEYS[error.code as keyof typeof KEYS]);
  }
  if (error instanceof Error && /network|fetch/i.test(error.message)) {
    return i18n.t('auth.errors.network');
  }
  return i18n.t('auth.errors.unknown');
}
