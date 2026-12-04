'use client';

import { useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';

export default function VerifyEmailPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function resend() {
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/resend-verification');
      setMessage(res.data.message);
    } catch (err: any) {
      const data = err.response?.data;
      setError(
        data?.code === 'email_not_verified'
          ? 'Debes iniciar sesión para reenviar el correo.'
          : data?.message || 'No se pudo reenviar el correo.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md">
        <div className="card p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft">
            <svg className="h-7 w-7 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-text">Verifica tu correo</h1>
          <p className="mt-2 text-sm text-muted">
            Te enviamos un enlace de verificación a tu correo electrónico.
            Haz clic en él para activar tu cuenta.
          </p>

          {message && (
            <div className="mt-4 rounded-xl border border-success/20 bg-success-soft px-4 py-2.5 text-sm text-success">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button onClick={resend} disabled={loading} className="btn btn-primary w-full">
              {loading ? 'Enviando…' : 'Reenviar correo de verificación'}
            </button>
            <Link href="/login" className="btn btn-outline w-full">
              Volver a iniciar sesión
            </Link>
          </div>

          <p className="mt-4 text-xs text-muted">
            En desarrollo el enlace queda en <code>backend/storage/logs/laravel.log</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
