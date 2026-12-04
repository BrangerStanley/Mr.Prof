'use client';

import { useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo enviar el correo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-3xl font-bold text-primary">Mr.Prof</h1>
            <p className="mt-1 text-sm text-muted">Recuperar contraseña</p>
          </div>

          {sent ? (
            <div className="space-y-4 text-center">
              <div className="rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm text-success">
                Si el correo existe, recibirás un enlace para restablecer tu contraseña.
              </div>
              <p className="text-xs text-muted">Revisa también tu carpeta de correo no deseado.</p>
              <Link href="/login" className="btn btn-outline w-full">
                Volver a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
                  {error}
                </div>
              )}
              <div>
                <label className="label">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="input"
                />
              </div>
              <button disabled={loading} className="btn btn-primary w-full">
                {loading ? 'Enviando…' : 'Enviar enlace'}
              </button>
              <p className="text-center text-sm text-muted">
                <Link href="/login" className="font-medium text-primary hover:underline">
                  Volver a iniciar sesión
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
