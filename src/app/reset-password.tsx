import { useState } from 'react';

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
    <FormScreen title="Yeni şifre" subtitle="Hesabın için yeni bir şifre belirle." error={error}>
      <TextField
        label={`Yeni şifre (en az ${MIN_PASSWORD_LENGTH} karakter)`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Yeni şifre tekrar"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={save}
      />
      <Button title="Şifreyi kaydet" onPress={save} loading={loading} />
      <Button title="Vazgeç" variant="text" onPress={cancel} />
    </FormScreen>
  );
}
