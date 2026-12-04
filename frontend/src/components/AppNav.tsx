'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

const LINKS = [
  { href: '/dashboard', label: 'Inicio' },
  { href: '/subjects', label: 'Materias' },
  { href: '/students', label: 'Alumnos' },
  { href: '/settings', label: 'Configuración' },
];

export function AppNav() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const initials = user?.name?.charAt(0)?.toUpperCase() ?? '?';

  return (
    <header className="safe-top sticky top-0 z-30 bg-primary text-primary-fg shadow-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-1.5 transition hover:bg-white/10 md:hidden"
            aria-label="Menú"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
            </svg>
          </button>
          <Link href="/dashboard" className="text-xl font-bold tracking-tight">
            Mr.Prof
          </Link>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.href + '/');
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active ? 'bg-white/15' : 'hover:bg-white/10'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <Link href="/settings" aria-label="Perfil" className="shrink-0">
          {user?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar_url} alt={user.name} className="h-9 w-9 rounded-full object-cover ring-2 ring-white/40" />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm font-bold ring-2 ring-white/30">
              {initials}
            </span>
          )}
        </Link>
      </div>

      {/* Menú móvil */}
      {open && (
        <nav className="animate-fade-in border-t border-white/10 bg-primary px-4 py-2 md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-3 text-sm font-medium hover:bg-white/10"
            >
              {l.label}
            </Link>
          ))}
          <button
            onClick={logout}
            className="mt-1 block w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-white/80 hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </nav>
      )}
    </header>
  );
}
