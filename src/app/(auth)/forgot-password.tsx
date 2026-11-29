import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { normalizeEmail, validateEmail } from '@/lib/validation';

export default function ForgotPasswordScreen() {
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
      title="Şifremi unuttum"
      subtitle="E-posta adresini yaz; şifreni yenilemen için bir kod gönderelim."
      error={error}>
      <TextField
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="go"
        onSubmitEditing={sendCode}
      />
      <Button title="Kod gönder" onPress={sendCode} loading={loading} />
    </FormScreen>
  );
}
