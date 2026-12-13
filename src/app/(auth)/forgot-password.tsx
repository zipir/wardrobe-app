import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { normalizeEmail, validateEmail } from '@/lib/validation';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sendCode = async () => {
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);

    setError(null);
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email));
    setLoading(false);

    if (resetError) return setError(authErrorMessage(resetError));
    router.push({ pathname: '/verify', params: { email: normalizeEmail(email), type: 'recovery' } });
  };

  return (
    <FormScreen
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      error={error}>
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="go"
        onSubmitEditing={sendCode}
      />
      <Button title={t('auth.forgot.submit')} onPress={sendCode} loading={loading} />
    </FormScreen>
  );
}
