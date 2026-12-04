'use client';

import { useState } from 'react';
import { MatrixCell, MatrixRow, Rubric } from '@/types';

interface Props {
  rows: MatrixRow[];
  rubrics: Rubric[];
  maxScore: number;
  passingScore: number;
  onCellsChange: (cells: MatrixCell[]) => void;
  onAddRubric: () => void;
  onEditRubric: (rubric: Rubric) => void;
  onDeleteRubric: (rubric: Rubric) => void;
}

function clampScore(value: number, max: number) {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round(Math.min(Math.max(safe, 0), max) * 100) / 100;
}

function displayScore(value: number | undefined) {
  if (value === undefined || value === null) return '0';
  return String(value);
}

const TYPE_LABEL: Record<Rubric['type'], string> = {
  EXAMEN: 'Examen',
  TAREA: 'Tarea',
  PROYECTO: 'Proyecto',
  PARTICIPACION: 'Participación',
};

export function GradebookTable({
  rows,
  rubrics,
  maxScore,
  passingScore,
  onCellsChange,
  onAddRubric,
  onEditRubric,
  onDeleteRubric,
}: Props) {
  const [draft, setDraft] = useState<Record<string, string>>({});

  const cellKey = (rowId: string, rubricId: string) => `${rowId}:${rubricId}`;

  function focusCell(ri: number, ci: number) {
    document.getElementById(`cell-${ri}-${ci}`)?.focus();
  }

  function commit(row: MatrixRow, rubric: Rubric, raw: string) {
    const key = cellKey(row.id, rubric.id);
    const parsed = clampScore(parseFloat(raw), rubric.weight_points);
    const previous = row.scores[rubric.id] ?? 0;

    setDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    if (Math.abs(parsed - previous) > 0.005) {
      onCellsChange([{ student_id: row.id, rubric_id: rubric.id, score: parsed }]);
    }
  }

  // Navegación tipo hoja de cálculo: flechas, Enter y Tab.
  function handleKeyDown(
    e: React.KeyboardEvent<HTMLInputElement>,
    ri: number,
    ci: number
  ) {
    const lastRow = rows.length - 1;
    const lastCol = rubrics.length - 1;
    let nr = ri;
    let nc = ci;
    let move = false;

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      nr = Math.min(ri + 1, lastRow);
      move = true;
    } else if (e.key === 'ArrowUp') {
      nr = Math.max(ri - 1, 0);
      move = true;
    } else if (e.key === 'ArrowRight') {
      nc = Math.min(ci + 1, lastCol);
      move = true;
    } else if (e.key === 'ArrowLeft') {
      nc = Math.max(ci - 1, 0);
      move = true;
    } else if (e.key === 'Tab') {
      move = true;
      if (e.shiftKey) {
        if (ci > 0) {
          nc = ci - 1;
        } else if (ri > 0) {
          nr = ri - 1;
          nc = lastCol;
        } else {
          move = false;
        }
      } else if (ci < lastCol) {
        nc = ci + 1;
      } else if (ri < lastRow) {
        nr = ri + 1;
        nc = 0;
      } else {
        move = false;
      }
    }

    if (move) {
      e.preventDefault();
      focusCell(nr, nc);
    }
  }

  // Pegar un rango copiado de Excel (TSV) a partir de la celda activa.
  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>, ri: number, ci: number) {
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;

    const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '');
    if (lines.length === 0) return;

    const cells: MatrixCell[] = [];
    lines.forEach((line, r) => {
      const targetRow = rows[ri + r];
      if (!targetRow) return;
      line.split('\t').forEach((raw, c) => {
        const rubric = rubrics[ci + c];
        if (!rubric) return;
        const parsed = clampScore(parseFloat(raw.replace(',', '.')), rubric.weight_points);
        cells.push({
          student_id: targetRow.id,
          rubric_id: rubric.id,
          score: parsed,
        });
      });
    });

    if (cells.length === 0) return;
    e.preventDefault();
    setDraft({});
    onCellsChange(cells.slice(0, 500));
  }

  const averages = rubrics.map((rubric) => {
    if (rows.length === 0) return 0;
    const sum = rows.reduce((acc, row) => acc + (row.scores[rubric.id] ?? 0), 0);
    return Math.round((sum / rows.length) * 100) / 100;
  });

  const totalAverage =
    rows.length > 0
      ? Math.round((rows.reduce((acc, row) => acc + row.total, 0) / rows.length) * 100) / 100
      : 0;

  const groupPercentage =
    rows.length > 0 && maxScore > 0
      ? Math.round((totalAverage / maxScore) * 10000) / 100
      : 0;

  const groupApproved = rows.filter((r) => r.total >= passingScore).length;

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface2/60 px-3 py-1.5 text-[11px] text-muted">
        <span className="truncate">
          Toca una celda para editar. Puedes pegar desde Excel o usar ↑ ↓ ← →.
        </span>
        <span className="shrink-0 font-medium sm:hidden">Desliza →</span>
      </div>
      <div className="scroll-slim max-h-[calc(100dvh-15rem)] overflow-auto overscroll-x-contain sm:max-h-[70vh]">
        <table className="min-w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-30">
            <tr>
              <th className="sticky left-0 z-40 w-8 border-b border-r border-border bg-surface2 px-1 py-3 text-center text-[11px] font-semibold uppercase tracking-wide text-muted sm:w-10 sm:px-2">
                #
              </th>
              <th className="sticky left-8 z-40 w-40 border-b border-r border-border bg-surface2 px-2 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted shadow-[6px_0_10px_-8px_rgba(0,0,0,0.25)] sm:left-10 sm:w-60 sm:px-4">
                Estudiante
              </th>
              {rubrics.map((r) => (
                <th
                  key={r.id}
                  className="group/col border-b border-border bg-surface2 px-2 py-2 text-center align-top"
                >
                  <div className="flex items-center justify-center gap-1">
                    <div className="min-w-0">
                      <div
                        className="max-w-[5.5rem] truncate text-xs font-semibold uppercase tracking-wide text-muted sm:max-w-[9rem]"
                        title={r.title}
                      >
                        {r.title}
                      </div>
                      <div className="text-[11px] font-normal normal-case text-muted/80">
                        {r.weight_points} pts · {TYPE_LABEL[r.type] ?? r.type}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover/col:opacity-100">
                      <button
                        type="button"
                        onClick={() => onEditRubric(r)}
                        title="Editar evaluación"
                        className="rounded p-0.5 text-muted hover:bg-surface hover:text-primary"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRubric(r)}
                        title="Eliminar evaluación"
                        className="rounded p-0.5 text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </th>
              ))}
              <th className="border-b border-l border-border bg-surface2 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted">
                Total
              </th>
              <th className="border-b border-border bg-surface2 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted">
                %
              </th>
              <th className="border-b border-border bg-surface2 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted">
                Estado
              </th>
              <th className="border-b border-l border-border bg-surface2 px-2 py-3 text-center">
                <button
                  type="button"
                  onClick={onAddRubric}
                  title="Agregar evaluación"
                  className="btn btn-outline btn-sm whitespace-nowrap px-2 sm:px-3"
                >
                  + <span className="hidden sm:inline">Evaluación</span>
                  <span className="sm:hidden">Eval.</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => {
              const approved = row.total >= passingScore;
              return (
                <tr key={row.id} className="group">
                  <td className="sticky left-0 z-20 w-8 border-b border-r border-border bg-surface px-1 py-2 text-center text-[11px] text-muted group-hover:bg-surface2 sm:w-10 sm:px-2">
                    {ri + 1}
                  </td>
                  <td className="sticky left-8 z-20 w-40 border-b border-r border-border bg-surface px-2 py-2 shadow-[6px_0_10px_-8px_rgba(0,0,0,0.25)] group-hover:bg-surface2 sm:left-10 sm:w-60 sm:px-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-text">
                        {row.full_name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="truncate font-medium text-text">{row.full_name}</div>
                        <div className="num truncate text-[11px] text-muted">
                          {row.national_id ? `C.I. ${row.national_id}` : 'Sin cédula'}
                        </div>
                      </div>
                    </div>
                  </td>
                  {rubrics.map((r, ci) => {
                    const key = cellKey(row.id, r.id);
                    const value = key in draft ? draft[key] : displayScore(row.scores[r.id]);
                    return (
                      <td key={r.id} className="border-b border-border px-1 py-1 text-center">
                        <input
                          id={`cell-${ri}-${ci}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={r.weight_points}
                          step={0.01}
                          value={value}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          onFocus={(e) => e.target.select()}
                          onBlur={(e) => commit(row, r, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, ri, ci)}
                          onPaste={(e) => handlePaste(e, ri, ci)}
                          aria-label={`${row.full_name}: ${r.title}`}
                          className="num h-11 w-14 rounded-lg border border-transparent bg-transparent px-1 text-center text-base text-text outline-none transition hover:border-border focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/25 sm:h-9 sm:w-16 sm:text-[15px]"
                        />
                      </td>
                    );
                  })}
                  <td className="border-b border-l border-border px-2 py-2 text-center sm:px-3">
                    <span className={`num text-[15px] font-bold ${approved ? 'text-success' : 'text-danger'}`}>
                      {row.total.toFixed(2)}
                    </span>
                  </td>
                  <td className="border-b border-border px-2 py-2 text-center sm:px-3">
                    <span className="num text-xs text-muted">{row.percentage.toFixed(1)}%</span>
                  </td>
                  <td className="border-b border-border px-2 py-2 text-center sm:px-3">
                    <span className={approved ? 'badge-success' : 'badge-danger'}>
                      {approved ? 'Aprobado' : 'Reprobado'}
                    </span>
                  </td>
                  <td className="border-b border-l border-border px-2 py-2" />
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={rubrics.length + 6} className="px-4 py-16 text-center text-muted">
                  No hay alumnos inscritos en esta materia.
                  <br />
                  Inscribe alumnos desde la pestaña <span className="font-semibold">Alumnos</span>.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="sticky bottom-0 z-20">
              <tr>
                <td className="sticky left-0 z-30 w-8 border-t border-r border-border bg-surface2 px-1 py-2 sm:w-10 sm:px-2" />
                <td className="sticky left-8 z-30 w-40 border-t border-r border-border bg-surface2 px-2 py-2 text-[11px] font-semibold text-muted shadow-[6px_0_10px_-8px_rgba(0,0,0,0.25)] sm:left-10 sm:w-60 sm:px-4 sm:text-xs">
                  Promedio del grupo
                </td>
                {averages.map((avg, i) => (
                  <td key={rubrics[i].id} className="border-t border-border bg-surface2 px-2 py-2 text-center">
                    <span className="num text-xs font-semibold text-text">{avg.toFixed(2)}</span>
                  </td>
                ))}
                <td className="border-t border-l border-border bg-surface2 px-2 py-2 text-center sm:px-3">
                  <span className="num text-xs font-bold text-text">{totalAverage.toFixed(2)}</span>
                </td>
                <td className="border-t border-border bg-surface2 px-2 py-2 text-center sm:px-3">
                  <span className="num text-xs font-semibold text-text">{groupPercentage.toFixed(1)}%</span>
                </td>
                <td className="border-t border-border bg-surface2 px-2 py-2 text-center sm:px-3">
                  <span className="badge-neutral">
                    {groupApproved}/{rows.length} aprobados
                  </span>
                </td>
                <td className="border-t border-l border-border bg-surface2 px-2 py-2" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
