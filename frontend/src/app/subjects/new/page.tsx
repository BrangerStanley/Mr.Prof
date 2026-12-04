'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import api from '@/lib/api';

export default function NewSubjectPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    code: '',
    max_score: 100,
    passing_score: 60,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/subjects', {
        name: form.name,
        code: form.code || null,
        max_score: form.max_score,
        passing_score: form.passing_score,
      });
      router.push(`/subjects/${res.data.subject.id}/students`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo crear la materia.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-2xl px-3 py-5 sm:px-4 sm:py-6">
        <Link href="/dashboard" className="text-sm text-primary hover:underline">
          ← Volver
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-text">Nueva materia</h1>
        <p className="mb-6 text-sm text-muted">
          Crea la materia. Luego podrás inscribir a tus alumnos y registrar notas.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="card p-5">
            <h2 className="section-title mb-4">Datos de la materia</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Nombre de la materia *</label>
                <input
                  required
                  placeholder="Ej: Matemáticas II"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Código</label>
                <input
                  placeholder="MAT201"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Puntaje máx.</label>
                  <input
                    type="number"
                    value={form.max_score}
                    onChange={(e) => setForm({ ...form, max_score: +e.target.value })}
                    className="input num"
                  />
                </div>
                <div>
                  <label className="label">Aprueba con</label>
                  <input
                    type="number"
                    value={form.passing_score}
                    onChange={(e) => setForm({ ...form, passing_score: +e.target.value })}
                    className="input num"
                  />
                </div>
              </div>
            </div>
          </section>

          <button type="submit" disabled={loading} className="btn btn-primary w-full py-3">
            {loading ? 'Creando...' : 'Crear materia y continuar'}
          </button>
        </form>
      </main>
    </div>
  );
}
