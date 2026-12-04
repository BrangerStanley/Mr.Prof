'use client';

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

/**
 * Pastilla flotante que refleja el estado del autoguardado silencioso.
 * Se posiciona en la esquina inferior central/derecha y desaparece
 * cuando no hay cambios pendientes.
 */
export function SaveIndicator({ status }: { status: SaveStatus }) {
  const hidden = status === 'idle';

  const config = {
    pending: { text: 'Cambios sin guardar', cls: 'bg-surface text-muted border-border' },
    saving: { text: 'Guardando...', cls: 'bg-surface text-text border-border' },
    saved: { text: 'Guardado', cls: 'bg-success-soft text-success border-transparent' },
    error: { text: 'Error al guardar', cls: 'bg-danger-soft text-danger border-transparent' },
    idle: { text: '', cls: '' },
  }[status];

  return (
    <div
      aria-live="polite"
      className={`fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] left-1/2 z-40 w-max max-w-[92vw] -translate-x-1/2 transition-all duration-300 ${
        hidden ? 'pointer-events-none translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium shadow-float ${config.cls}`}>
        {status === 'saving' && (
          <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
        {status === 'saved' && (
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {status === 'error' && (
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 8v5M12 16.5v.5" strokeLinecap="round" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        )}
        {status === 'pending' && <span className="h-2 w-2 rounded-full bg-muted" />}
        <span>{config.text}</span>
      </div>
    </div>
  );
}
