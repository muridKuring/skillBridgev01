import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { authService, type RegisterPayload } from '../services/authServices';
import { AuthContext, type UserProfile } from './AuthStateContext';

const DEMO_USER: UserProfile = {
  id: 'demo-alex-morgan-01',
  fullName: 'Alex Morgan',
  email: 'alex.morgan@gmail.com',
  educationStatus: 'Pelajar',
  whatsapp: '081234567890',
  isDemo: true,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const savedDemo = localStorage.getItem('sb_demo_user');
    return savedDemo ? JSON.parse(savedDemo) : null;
  });
  const [loading, setLoading] = useState(
    () => !localStorage.getItem('sb_demo_user'),
  );

  useEffect(() => {
    if (!localStorage.getItem('sb_demo_user')) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          const meta = session.user.user_metadata || {};
          setUser({
            id: session.user.id,
            fullName: meta.full_name || session.user.email?.split('@')[0] || 'Pengguna',
            email: session.user.email || '',
            educationStatus: meta.education_status || 'Mahasiswa',
            whatsapp: meta.whatsapp || '',
            isDemo: false,
          });
        }
        setLoading(false);
      });
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (localStorage.getItem('sb_demo_user')) return;
      if (session?.user) {
        const meta = session.user.user_metadata || {};
        setUser({
          id: session.user.id,
          fullName: meta.full_name || session.user.email?.split('@')[0] || 'Pengguna',
          email: session.user.email || '',
          educationStatus: meta.education_status || 'Mahasiswa',
          whatsapp: meta.whatsapp || '',
          isDemo: false,
        });
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    localStorage.removeItem('sb_demo_user');
    await authService.loginWithEmail(email, password);
  };

  const register = async (payload: RegisterPayload) => {
    localStorage.removeItem('sb_demo_user');
    await authService.registerWithEmail(payload);
  };

  const loginAsDemo = () => {
    localStorage.setItem('sb_demo_user', JSON.stringify(DEMO_USER));
    setUser(DEMO_USER);
  };

  const logout = async () => {
    localStorage.removeItem('sb_demo_user');
    setUser(null);
    await authService.logout().catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginAsDemo, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
