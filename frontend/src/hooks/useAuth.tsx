'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { App as CapApp } from '@capacitor/app';
import api from '@/lib/api';
import { User } from '@/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Rutas que un deep link puede abrir dentro de la app (evita
// que un link arbitrario redirija el WebView a otro sitio).
const DEEP_LINK_PATHS = ['/reset-password', '/verify-email', '/forgot-password', '/login', '/register'];

function handleLaunchUrl(url?: string) {
  if (!url) return;
  try {
    const u = new URL(url);
    if (DEEP_LINK_PATHS.some((p) => u.pathname.startsWith(p))) {
      window.location.assign(u.pathname + u.search);
    }
  } catch {
    // URL inválida: ignorar.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Deep link de apertura (enlaces de correo: verificar / restablecer).
    CapApp.getLaunchUrl()
      .then((launch) => handleLaunchUrl(launch?.url))
      .catch(() => {});

    // Hidratar sesión cacheada: la app arranca aunque no haya red.
    try {
      const cached = localStorage.getItem('user');
      if (cached) setUser(JSON.parse(cached));
    } catch {
      localStorage.removeItem('user');
    }

    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      })
      .catch((err) => {
        // Solo invalidar si el servidor rechaza el token; si no hay red,
        // conservar la sesión cacheada para que la app siga siendo útil.
        if (err.response?.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.setItem('user', JSON.stringify(res.data.user));
    setUser(res.data.user);
  }

  async function logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setUser(null);
      window.location.href = '/login';
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
