import { MIN_PASSWORD_LENGTH } from '@/constants/config';

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)) ? null : 'Geçerli bir e-posta adresi gir.';
}

export function validateNewPassword(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalı.`;
  }
  if (password !== confirm) {
    return 'Şifreler birbiriyle aynı değil.';
  }
  return null;
}
