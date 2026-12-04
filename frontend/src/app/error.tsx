'use client';

import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg p-4 text-center">
      <div className="card max-w-md p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
          <svg className="h-7 w-7 text-danger" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16.5v.5" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-text">Algo salió mal</h1>
        <p className="mt-2 text-sm text-muted">
          Ocurrió un error inesperado. Puedes intentar de nuevo o volver al inicio.
        </p>
        <div className="mt-6 flex gap-3">
          <button onClick={reset} className="btn btn-primary flex-1">
            Reintentar
          </button>
          <Link href="/dashboard" className="btn btn-outline flex-1">
            Inicio
          </Link>
        </div>
        {error?.digest && (
          <p className="num mt-4 text-xs text-muted">Ref: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
