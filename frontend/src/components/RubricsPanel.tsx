'use client';

import { Rubric } from '@/types';

const TYPE_LABEL: Record<Rubric['type'], string> = {
  EXAMEN: 'Examen',
  TAREA: 'Tarea',
  PROYECTO: 'Proyecto',
  PARTICIPACION: 'Participación',
};

interface Props {
  rubrics: Rubric[];
  maxScore: number;
  onAdd: () => void;
  onEdit: (rubric: Rubric) => void;
  onDelete: (rubric: Rubric) => void;
  onMove: (rubric: Rubric, direction: -1 | 1) => void;
}

export function RubricsPanel({
  rubrics,
  maxScore,
  onAdd,
  onEdit,
  onDelete,
  onMove,
}: Props) {
  const total = Math.round(rubrics.reduce((acc, r) => acc + r.weight_points, 0) * 100) / 100;
  const pending = Math.round((maxScore - total) * 100) / 100;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card bg-primary-soft p-4">
          <p className="text-xs text-muted">Evaluaciones</p>
          <p className="num text-2xl font-bold text-text">{rubrics.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Puntos asignados</p>
          <p className="num text-2xl font-bold text-text">
            {total} <span className="text-sm font-normal text-muted">/ {maxScore}</span>
          </p>
        </div>
        <div className={`card p-4 ${pending < 0 ? 'border-danger/30' : ''}`}>
          <p className="text-xs text-muted">Sin asignar</p>
          <p className={`num text-2xl font-bold ${pending < 0 ? 'text-danger' : 'text-text'}`}>
            {pending}
          </p>
        </div>
      </div>

      {pending !== 0 && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            pending < 0
              ? 'border-danger/20 bg-danger-soft text-danger'
              : 'border-border bg-surface2 text-muted'
          }`}
        >
          {pending < 0
            ? 'Las evaluaciones superan el puntaje máximo de la materia.'
            : `Aún puedes repartir ${pending} puntos entre nuevas evaluaciones.`}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">Evaluaciones de la materia</h2>
        <button onClick={onAdd} className="btn btn-primary btn-sm">
          + Nueva evaluación
        </button>
      </div>

      <div className="card divide-y divide-border">
        {rubrics.map((r, index) => (
          <div key={r.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-xs font-bold text-text">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-text">{r.title}</p>
                <p className="text-xs text-muted">
                  {TYPE_LABEL[r.type] ?? r.type} · {r.weight_points} pts
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => onMove(r, -1)}
                  disabled={index === 0}
                  title="Mover arriba"
                  className="rounded px-1 text-xs text-muted hover:text-primary disabled:opacity-30"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onClick={() => onMove(r, 1)}
                  disabled={index === rubrics.length - 1}
                  title="Mover abajo"
                  className="rounded px-1 text-xs text-muted hover:text-primary disabled:opacity-30"
                >
                  ▼
                </button>
              </div>
              <button onClick={() => onEdit(r)} className="btn btn-outline btn-sm flex-1 sm:flex-none">
                Editar
              </button>
              <button
                onClick={() => onDelete(r)}
                className="btn btn-outline btn-sm flex-1 !text-danger hover:bg-danger-soft sm:flex-none"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        {rubrics.length === 0 && (
          <div className="px-4 py-12 text-center text-sm text-muted">
            Aún no hay evaluaciones. Crea la primera para empezar a registrar notas.
          </div>
        )}
      </div>
    </div>
  );
}
