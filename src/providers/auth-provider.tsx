import type { Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, use, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { authenticate, isLockEnabled } from '@/lib/app-lock';
import { identifyUser } from '@/lib/analytics';
import { setMonitoringUser } from '@/lib/monitoring';
import { supabase } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
  /** Kayıtlı oturum Keychain'den okunurken true. */
  isLoading: boolean;
  /** Şifre sıfırlama kodu doğrulandı, yeni şifre bekleniyor. */
  isRecovering: boolean;
  setRecovering: (value: boolean) => void;
  /** Face ID kilidi açık ve henüz doğrulanmadı. */
  isLocked: boolean;
  unlock: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecovering, setRecovering] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const appState = useRef(AppState.currentState);

  // Açılışta kayıtlı oturumu oku ve oturum değişikliklerini dinle.
  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data } = await supabase.auth.getSession();
      const locked = data.session ? await isLockEnabled() : false;
      if (!mounted) return;
      setSession(data.session);
      setMonitoringUser(data.session?.user.id ?? null);
      if (data.session) identifyUser(data.session.user.id);
      setIsLocked(locked);
      setIsLoading(false);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setMonitoringUser(newSession?.user.id ?? null);
      identifyUser(newSession?.user.id ?? null);
      if (!newSession) {
        setRecovering(false);
        setIsLocked(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Uygulama arka plana gidip geri geldiğinde kilit açıksa tekrar kilitle.
  // iOS'ta geçiş "active → inactive → background" sırasıyla olur. Yalnızca "background"
  // durumunda kilitlenir; Face ID penceresi veya Kontrol Merkezi gibi kısa "inactive"
  // durumları kilidi tetiklemez.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (next) => {
      const wentToBackground = appState.current !== 'background' && next === 'background';
      appState.current = next;
      if (wentToBackground && (await isLockEnabled())) {
        const { data } = await supabase.auth.getSession();
        if (data.session) setIsLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  const unlock = async () => {
    if (await authenticate()) setIsLocked(false);
  };

  return (
    <AuthContext value={{ session, isLoading, isRecovering, setRecovering, isLocked, unlock }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı.');
  return ctx;
}
