import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg p-4 text-center">
      <div className="card max-w-md p-8">
        <p className="num text-4xl font-bold text-primary">404</p>
        <h1 className="mt-2 text-xl font-bold text-text">Página no encontrada</h1>
        <p className="mt-2 text-sm text-muted">
          La página que buscas no existe o fue movida.
        </p>
        <Link href="/dashboard" className="btn btn-primary mt-6 inline-flex">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
