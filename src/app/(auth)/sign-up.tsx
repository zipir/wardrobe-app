import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { MIN_PASSWORD_LENGTH } from '@/constants/config';
import { track } from '@/lib/analytics';
import { currentLanguage } from '@/i18n';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { normalizeEmail, validateEmail, validateNewPassword } from '@/lib/validation';

// Kayıt ekranı. Kayıttan sonra e-postaya gelen kodla adres doğrulanır.
export default function SignUpScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const signUp = async () => {
    const validationError = validateEmail(email) ?? validateNewPassword(password, confirm);
    if (validationError) return setError(validationError);

    setError(null);
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: normalizeEmail(email),
      password,
      // Dil, e-postaları ileride kullanıcının dilinde gönderebilmek için hesaba kaydedilir.
      options: { data: { locale: currentLanguage() } },
    });
    setLoading(false);

    if (signUpError) return setError(authErrorMessage(signUpError));
    track('signed_up');
    // E-posta doğrulaması kapalıysa oturum hemen açılır; uygulama sekmelere kendiliğinden geçer.
    if (data.session) return;
    router.push({ pathname: '/verify', params: { email: normalizeEmail(email), type: 'signup' } });
  };

  return (
    <FormScreen title={t('auth.signUp.title')} subtitle={t('auth.signUp.subtitle')} error={error}>
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label={t('auth.passwordWithMin', { min: MIN_PASSWORD_LENGTH })}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label={t('auth.passwordRepeat')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={signUp}
      />
      <Button title={t('auth.signUp.submit')} onPress={signUp} loading={loading} />
    </FormScreen>
  );
}
