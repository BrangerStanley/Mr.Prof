'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppNav } from '@/components/AppNav';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/api';
import { Subject } from '@/types';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [studentsTotal, setStudentsTotal] = useState(0);
  const [loadError, setLoadError] = useState('');

  // Sin sesión: en vez de pantalla blanca, volver al login.
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  const load = useCallback(() => {
    if (!user) return;
    setLoadError('');
    api
      .get('/subjects')
      .then((r) => setSubjects(r.data.subjects))
      .catch(() => setLoadError('No se pudieron cargar las materias.'));
    api
      .get('/students', { params: { per_page: 1 } })
      .then((r) => setStudentsTotal(r.data.meta?.total ?? 0))
      .catch(() => setLoadError('No se pudo conectar con el servidor.'));
  }, [user]);

  useEffect(() => {
    if (loading || !user) return;
    load();
  }, [loading, user, load]);

  if (loading) return <Shell><p className="text-muted">Cargando...</p></Shell>;
  if (!user) return <Shell><p className="text-muted">Redirigiendo al inicio de sesión…</p></Shell>;

  const rubricsTotal = subjects.reduce((acc, s) => acc + (s.rubrics?.length ?? 0), 0);

  return (
    <Shell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text sm:text-2xl">Hola, {user.name}</h1>
          <p className="text-xs text-muted sm:text-sm">Este es el resumen de tu actividad docente.</p>
        </div>
        <Link href="/subjects/new" className="btn btn-primary">
          + Nueva materia
        </Link>
      </div>

      {loadError && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          <span>{loadError}</span>
          <button onClick={load} className="btn btn-outline btn-sm shrink-0">
            Reintentar
          </button>
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Materias" value={subjects.length} accent />
        <StatCard label="Evaluaciones" value={rubricsTotal} />
        <StatCard label="Alumnos registrados" value={studentsTotal} />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title">Mis materias</h2>
        <Link href="/subjects" className="text-sm font-medium text-primary hover:underline">
          Ver todas →
        </Link>
      </div>

      {subjects.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-muted">Aún no tienes materias creadas.</p>
          <Link href="/subjects/new" className="btn btn-primary mt-4">
            Crear la primera
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <div key={s.id} className="card overflow-hidden transition hover:shadow-float">
              <div className="flex items-center justify-between bg-primary-soft px-4 py-3">
                <h3 className="font-bold text-text">{s.name}</h3>
                {s.code && <span className="badge-neutral">{s.code}</span>}
              </div>
              <div className="px-4 py-3">
                <p className="text-sm text-muted">
                  Aprueba desde {s.passing_score}/{s.max_score} pts
                </p>
                <div className="mt-3 flex items-center gap-5 text-sm text-text">
                  <span className="flex items-center gap-1.5">
                    <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
                    </svg>
                    {s.enrollments_count ?? 0} alumnos
                  </span>
                  <span className="flex items-center gap-1.5">
                    <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 19V6a2 2 0 0 1 2-2h9l5 5v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
                    </svg>
                    {s.rubrics?.length ?? 0} evaluaciones
                  </span>
                </div>
              </div>
              <div className="flex gap-2 border-t border-border px-4 py-3">
                <Link href={`/subjects/${s.id}`} className="btn btn-outline btn-sm flex-1">
                  Abrir matriz
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`card p-5 ${accent ? 'bg-primary-soft' : ''}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="num mt-1 text-3xl font-bold text-primary">{value}</p>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-6">{children}</main>
    </div>
  );
}
