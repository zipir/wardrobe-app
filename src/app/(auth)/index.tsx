import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { track } from '@/lib/analytics';
import { authErrorMessage } from '@/lib/auth-errors';
import { getRememberedEmail, rememberEmail } from '@/lib/remembered-email';
import { supabase } from '@/lib/supabase';
import { normalizeEmail, validateEmail } from '@/lib/validation';

// Giriş ekranı. Başarılı girişte oturum değişir ve uygulama sekmelere kendiliğinden geçer.
export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);

  // Daha önce "Beni hatırla" ile kaydedilen e-posta varsa alana yaz.
  useEffect(() => {
    getRememberedEmail().then((saved) => {
      if (saved) setEmail((current) => current || saved);
    });
  }, []);

  const signIn = async () => {
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    if (!password) return setError('Şifreni gir.');

    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
    });
    setLoading(false);

    if (signInError?.code === 'email_not_confirmed') {
      await supabase.auth.resend({ type: 'signup', email: normalizeEmail(email) });
      router.push({ pathname: '/verify', params: { email: normalizeEmail(email), type: 'signup' } });
      return;
    }
    if (signInError) return setError(authErrorMessage(signInError));
    await rememberEmail(remember ? normalizeEmail(email) : null);
    track('signed_in');
  };

  return (
    <FormScreen title="Gardırop" subtitle="Hesabına giriş yap." error={error}>
      <TextField
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={signIn}
      />
      <Checkbox label="Beni hatırla" checked={remember} onChange={setRemember} />
      <Button title="Giriş yap" onPress={signIn} loading={loading} />
      <Button title="Şifremi unuttum" variant="text" onPress={() => router.push('/forgot-password')} />
      <Button title="Hesap oluştur" variant="secondary" onPress={() => router.push('/sign-up')} />
    </FormScreen>
  );
}
