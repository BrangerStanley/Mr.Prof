'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import { SubjectRoster } from '@/components/SubjectRoster';

export default function SubjectStudentsPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-4xl px-3 py-5 sm:px-4 sm:py-6">
        <Link href={`/subjects/${id}`} className="text-sm text-primary hover:underline">
          ← Volver a la materia
        </Link>
        <div className="mt-1 mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-text">Alumnos de la materia</h1>
            <p className="text-sm text-muted">
              Inscribe, registra o importa alumnos y gestiona sus expedientes.
            </p>
          </div>
          <Link href={`/subjects/${id}`} className="btn btn-primary btn-sm">
            Ver notas →
          </Link>
        </div>

        <SubjectRoster subjectId={id} />
      </main>
    </div>
  );
}
