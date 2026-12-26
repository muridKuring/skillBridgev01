import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { getSupabaseAuthErrorMessage } from '../constants/labels';
import { ApiError } from '../services/api';
import {
  authService,
  type BackendUser,
  type RegisterPayload,
} from '../services/authServices';
import {
  AuthContext,
  type RegisterResult,
  type UserProfile,
} from './AuthStateContext';
import { agentService } from '../services/agentService';

const LEGACY_DEMO_STORAGE_KEY = 'sb_demo_user';

function clearLocalSessionData() {
  try {
    localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
  } catch {
    // abaikan bila storage tidak tersedia
  }
  agentService.clearAllChats();
}

function mapToUserProfile(session: Session, backendUser: BackendUser): UserProfile {
  const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
  const metaFullName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : '';
  const metaEducation =
    typeof meta.education_status === 'string'
      ? meta.education_status
      : typeof meta.role_or_segment === 'string'
        ? meta.role_or_segment
        : '';

  return {
    id: backendUser.id || session.user.id,
    fullName:
      backendUser.name ||
      metaFullName ||
      session.user.email?.split('@')[0] ||
      'Pengguna',
    email: backendUser.email || session.user.email || '',
    educationStatus: backendUser.role_or_segment || metaEducation || 'Pelajar',
    whatsapp: typeof meta.whatsapp === 'string' ? meta.whatsapp : undefined,
    isDemo: Boolean(backendUser.is_demo),
    dailyEmailLimit:
      typeof backendUser.daily_email_limit === 'number'
        ? backendUser.daily_email_limit
        : 5,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const syncSeqRef = useRef(0);
  const manualAuthRef = useRef(false);

  const hydrateSession = useCallback(
    async (
      session: Session,
      options: { throwOnError?: boolean } = {},
    ): Promise<UserProfile | null> => {
      const currentSeq = ++syncSeqRef.current;

      try {
        const backendUser = await authService.fetchMe(session.access_token);
        if (currentSeq !== syncSeqRef.current) return null;

        const profile = mapToUserProfile(session, backendUser);
        setUser(profile);
        return profile;
      } catch (err) {
        if (currentSeq !== syncSeqRef.current) return null;

        if (err instanceof ApiError && err.status === 401) {
          clearLocalSessionData();
          await authService.logout().catch(() => {});
          setUser(null);
        } else if (options.throwOnError) {
          clearLocalSessionData();
          await authService.logout().catch(() => {});
          setUser(null);
        } else {
          console.error('[SkillBridge] Gagal menyinkronkan profil backend:', err);
        }

        if (options.throwOnError) {
          throw err;
        }
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    // Bersihkan sisa sesi demo mock lama dari localStorage
    try {
      localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
    } catch {
      /* abaikan bila storage tidak tersedia */
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (!isMounted) return;
        if (session) {
          await hydrateSession(session);
        } else {
          setUser(null);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || manualAuthRef.current) return;

      if (!session) {
        syncSeqRef.current += 1;
        clearLocalSessionData();
        setUser(null);
        setLoading(false);
        return;
      }

      void hydrateSession(session);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateSession]);

  const login = async (email: string, password: string) => {
    manualAuthRef.current = true;
    try {
      const data = await authService.loginWithEmail(email, password);
      if (!data.session) {
        throw new Error(
          'Sesi masuk tidak terbentuk. Pastikan email Anda sudah terverifikasi.',
        );
      }
      await hydrateSession(data.session, { throwOnError: true });
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new Error(getSupabaseAuthErrorMessage(err), { cause: err });
    } finally {
      manualAuthRef.current = false;
    }
  };

  const register = async (payload: RegisterPayload): Promise<RegisterResult> => {
    manualAuthRef.current = true;
    try {
      const data = await authService.registerWithEmail(payload);
      if (data.session) {
        await hydrateSession(data.session, { throwOnError: true });
        return { needsEmailConfirmation: false };
      }
      return { needsEmailConfirmation: true };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new Error(getSupabaseAuthErrorMessage(err), { cause: err });
    } finally {
      manualAuthRef.current = false;
    }
  };

  const loginAsDemo = async () => {
    manualAuthRef.current = true;
    try {
      const data = await authService.loginAsDemo();
      if (!data.session) {
        throw new Error(
          'Sesi akun demo gagal dibuat. Periksa konfigurasi akun demo di Supabase.',
        );
      }
      await hydrateSession(data.session, { throwOnError: true });
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new Error(getSupabaseAuthErrorMessage(err), { cause: err });
    } finally {
      manualAuthRef.current = false;
    }
  };

  const logout = async () => {
    syncSeqRef.current += 1;
    clearLocalSessionData();
    setUser(null);
    await authService.logout().catch(() => {});
  };

  const refreshProfile = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setUser(null);
      return;
    }
    await hydrateSession(data.session);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginAsDemo,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}