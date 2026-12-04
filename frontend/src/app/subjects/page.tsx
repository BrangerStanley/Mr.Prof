'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import api from '@/lib/api';
import { Subject } from '@/types';

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/subjects')
      .then((r) => {
        setSubjects(r.data.subjects);
        setLoadError('');
      })
      .catch(() => setLoadError('No se pudieron cargar las materias.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-4xl px-3 py-5 sm:px-4 sm:py-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-text">Materias</h1>
            <p className="text-sm text-muted">Gestiona tus materias y sus evaluaciones.</p>
          </div>
          <Link href="/subjects/new" className="btn btn-primary">
            + Nueva materia
          </Link>
        </div>

        {loadError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
            <span>{loadError}</span>
            <button onClick={load} className="btn btn-outline btn-sm shrink-0">
              Reintentar
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-muted">Cargando...</p>
        ) : subjects.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-muted">Aún no tienes materias creadas.</p>
            <Link href="/subjects/new" className="btn btn-primary mt-4">
              Crear la primera
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {subjects.map((s) => (
              <li key={s.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-primary-soft px-4 py-3">
                  <div>
                    <Link href={`/subjects/${s.id}`} className="font-bold text-text hover:underline">
                      {s.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {s.code ? `${s.code} · ` : ''}
                      {s.enrollments_count ?? 0} alumnos · {s.rubrics?.length ?? 0} evaluaciones
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/subjects/${s.id}/students`} className="btn btn-outline btn-sm">
                      Alumnos
                    </Link>
                    <Link href={`/subjects/${s.id}`} className="btn btn-primary btn-sm">
                      Abrir matriz
                    </Link>
                  </div>
                </div>
                {s.rubrics && s.rubrics.length > 0 && (
                  <div className="flex flex-wrap gap-2 px-4 py-3">
                    {s.rubrics.map((r) => (
                      <span key={r.id} className="badge-neutral">
                        {r.title} · {r.weight_points} pts
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
