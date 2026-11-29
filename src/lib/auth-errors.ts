import { AuthError } from '@supabase/supabase-js';

// Supabase hata kodlarını kullanıcının anlayacağı Türkçe mesajlara çevirir.
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-posta veya şifre hatalı.',
  email_not_confirmed: 'E-posta adresin henüz doğrulanmadı. Sana gönderilen kodu gir.',
  user_already_exists: 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.',
  email_exists: 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.',
  weak_password: 'Şifre çok zayıf. Daha uzun ve tahmin edilmesi zor bir şifre seç.',
  same_password: 'Yeni şifre eskisinden farklı olmalı.',
  otp_expired: 'Kodun süresi dolmuş veya kod hatalı. Yeni kod isteyebilirsin.',
  over_email_send_rate_limit: 'Çok sık e-posta istendi. Birkaç dakika sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.',
  email_address_invalid: 'Geçerli bir e-posta adresi gir.',
  email_address_not_authorized: 'Bu adrese şu an e-posta gönderilemiyor.',
  validation_failed: 'Girdiğin bilgileri kontrol et.',
};

export function authErrorMessage(error: unknown) {
  if (error instanceof AuthError && error.code && MESSAGES[error.code]) {
    return MESSAGES[error.code];
  }
  if (error instanceof Error && /network|fetch/i.test(error.message)) {
    return 'İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.';
  }
  return 'Beklenmeyen bir hata oluştu. Lütfen tekrar dene.';
}
