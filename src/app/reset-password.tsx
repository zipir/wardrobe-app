import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { MIN_PASSWORD_LENGTH } from '@/constants/config';
import { track } from '@/lib/analytics';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { validateNewPassword } from '@/lib/validation';
import { useAuth } from '@/providers/auth-provider';

// Şifre sıfırlama kodu doğrulandıktan sonra yeni şifre belirlenir.
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { setRecovering } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const validationError = validateNewPassword(password, confirm);
    if (validationError) return setError(validationError);

    setError(null);
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) return setError(authErrorMessage(updateError));
    track('password_reset_completed');
    setRecovering(false);
  };

  const cancel = async () => {
    setRecovering(false);
    await supabase.auth.signOut();
  };

  return (
    <FormScreen title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')} error={error}>
      <TextField
        label={t('auth.newPasswordWithMin', { min: MIN_PASSWORD_LENGTH })}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label={t('auth.newPasswordRepeat')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={save}
      />
      <Button title={t('auth.reset.submit')} onPress={save} loading={loading} />
      <Button title={t('common.cancel')} variant="text" onPress={cancel} />
    </FormScreen>
  );
}
