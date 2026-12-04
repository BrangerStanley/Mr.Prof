'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import api from '@/lib/api';
import { Student } from '@/types';

interface PageMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [meta, setMeta] = useState<PageMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ national_id: '', full_name: '', email: '', phone: '' });

  const load = (page = 1, q = '') =>
    api
      .get('/students', { params: { page, q: q || undefined } })
      .then((r) => {
        setStudents(r.data.students);
        setMeta(r.data.meta);
        setLoadError('');
      })
      .catch(() => setLoadError('No se pudieron cargar los alumnos. Verifica tu conexión.'));

  // Búsqueda server-side con debounce (encuentra alumnos de TODAS las páginas).
  useEffect(() => {
    const t = setTimeout(() => load(1, search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  async function createStudent(e: React.FormEvent) {
    e.preventDefault();
    await api.post('/students', {
      full_name: form.full_name,
      national_id: form.national_id.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
    });
    setShowForm(false);
    setForm({ national_id: '', full_name: '', email: '', phone: '' });
    load(1, search.trim());
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-3xl px-3 py-5 sm:px-4 sm:py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-text sm:text-2xl">Expedientes de alumnos</h1>
            <p className="text-xs text-muted sm:text-sm">Registra y consulta a tus estudiantes.</p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn btn-primary shrink-0">
            {showForm ? 'Cancelar' : '+ Nuevo alumno'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={createStudent} className="card mb-5 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Nombre completo *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Cédula (opcional)</label>
              <input
                value={form.national_id}
                onChange={(e) => setForm({ ...form, national_id: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Teléfono (opcional)</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Correo (opcional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <button className="btn btn-primary w-full">Crear estudiante</button>
            </div>
          </form>
        )}

        <div className="relative mb-4">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" strokeLinecap="round" />
          </svg>
          <input
            placeholder="Buscar alumno..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>

        {loadError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
            <span>{loadError}</span>
            <button onClick={() => load(1, search.trim())} className="btn btn-outline btn-sm shrink-0">
              Reintentar
            </button>
          </div>
        )}

        <ul className="space-y-2.5">
          {students.map((s) => {
            const complete = (s.documents_count ?? 0) > 0;
            return (
              <li key={s.id}>
                <Link
                  href={`/students/${s.id}`}
                  className="card flex items-center gap-3 bg-primary-soft/60 px-3 py-2.5 transition hover:bg-primary-soft"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-base font-bold text-primary shadow-sm">
                    {s.full_name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-text">{s.full_name}</p>
                    <p className="num text-xs text-muted">
                      {s.national_id ? `ID: ${s.national_id}` : 'Sin cédula'}
                    </p>
                  </div>
                  <span className="hidden text-xs font-medium text-muted sm:block">Expediente</span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${
                      complete ? 'bg-success' : 'bg-danger'
                    }`}
                    title={complete ? 'Con documentos' : 'Sin documentos'}
                  >
                    {complete ? (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <path d="M12 8v5M12 16.5v.5" strokeLinecap="round" />
                      </svg>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
          {students.length === 0 && (
            <li className="card px-4 py-10 text-center text-sm text-muted">
              {search ? 'Sin resultados para la búsqueda' : 'Sin alumnos'}
            </li>
          )}
        </ul>

        {meta.last_page > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              className="btn btn-outline btn-sm"
              disabled={meta.current_page <= 1}
              onClick={() => load(meta.current_page - 1, search.trim())}
            >
              Anterior
            </button>
            <span className="order-last w-full text-center text-muted sm:order-none sm:w-auto">
              Página {meta.current_page} de {meta.last_page} · {meta.total} alumnos
            </span>
            <button
              className="btn btn-outline btn-sm"
              disabled={meta.current_page >= meta.last_page}
              onClick={() => load(meta.current_page + 1, search.trim())}
            >
              Siguiente
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
