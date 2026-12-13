import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { track } from '@/lib/analytics';
import { authErrorMessage } from '@/lib/auth-errors';
import { rememberEmail } from '@/lib/remembered-email';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

type VerifyType = 'signup' | 'recovery';

// E-postaya gelen tek kullanımlık kodu doğrular.
// signup: hesap doğrulanır ve kullanıcı içeri girer.
// recovery: kullanıcı yeni şifre belirleme ekranına geçer.
export default function VerifyScreen() {
  const params = useLocalSearchParams<{ email: string; type: VerifyType }>();
  const email = params.email ?? '';
  const type: VerifyType = params.type === 'recovery' ? 'recovery' : 'signup';
  const { setRecovering } = useAuth();
  const { t } = useTranslation();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const verify = async () => {
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,8}$/.test(token)) return setError(t('auth.verify.incomplete'));

    setError(null);
    setLoading(true);
    // Şifre sıfırlamada, oturum açılır açılmaz sekmeler yerine yeni şifre ekranına gidilsin.
    if (type === 'recovery') setRecovering(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token, type });
    setLoading(false);

    if (verifyError) {
      if (type === 'recovery') setRecovering(false);
      setError(authErrorMessage(verifyError));
    } else if (type === 'signup') {
      await rememberEmail(email);
      track('email_verified');
    }
  };

  const resend = async () => {
    setError(null);
    setInfo(null);
    setResending(true);
    const { error: resendError } =
      type === 'signup'
        ? await supabase.auth.resend({ type: 'signup', email })
        : await supabase.auth.resetPasswordForEmail(email);
    setResending(false);
    if (resendError) setError(authErrorMessage(resendError));
    else setInfo(t('auth.verify.resent'));
  };

  return (
    <FormScreen
      title={t('auth.verify.title')}
      subtitle={`${t('auth.verify.subtitle', { email })}${info ? `\n\n${info}` : ''}`}
      error={error}>
      <TextField
        label={t('auth.verify.code')}
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={10}
        returnKeyType="go"
        onSubmitEditing={verify}
      />
      <Button title={t('auth.verify.submit')} onPress={verify} loading={loading} />
      <Button title={t('auth.verify.resend')} variant="text" onPress={resend} loading={resending} />
    </FormScreen>
  );
}
