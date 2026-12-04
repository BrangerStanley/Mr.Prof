'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { MatrixCell, MatrixData } from '@/types';
import { SaveStatus } from '@/components/SaveIndicator';

/**
 * Carga la matriz de notas y gestiona el autoguardado silencioso:
 * - Debounce de 800ms al editar celdas.
 * - Guardado en lote al salir de la página.
 * - Expone el estado (pending/saving/saved/error) para el indicador flotante.
 */
export function useGradeMatrix(subjectId: string) {
  const [data, setData] = useState<MatrixData | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const pendingCells = useRef<Map<string, MatrixCell>>(new Map());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/subjects/${subjectId}/matrix`);
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    load();
  }, [load]);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setStatus('idle'), 2500);
  }, []);

  const flush = useCallback(async () => {
    if (pendingCells.current.size === 0) return;

    const cells = Array.from(pendingCells.current.values());
    pendingCells.current.clear();

    setStatus('saving');
    try {
      const res = await api.post(`/subjects/${subjectId}/grades/batch`, { cells });
      setSavedAt(res.data.saved_at);
      setStatus('saved');
      scheduleHide();
    } catch {
      // Reencolar las celdas fallidas para no perder cambios.
      cells.forEach((c) => pendingCells.current.set(`${c.student_id}:${c.rubric_id}`, c));
      setStatus('error');
    }
  }, [subjectId, scheduleHide]);

  const setCells = useCallback(
    (cells: MatrixCell[]) => {
      if (cells.length === 0) return;

      // Actualización optimista de la UI (varias celdas a la vez).
      setData((prev) => {
        if (!prev) return prev;
        const byStudent = new Map<string, Record<string, number>>();
        cells.forEach((c) => {
          const current = byStudent.get(c.student_id) ?? {};
          current[c.rubric_id] = c.score;
          byStudent.set(c.student_id, current);
        });

        return {
          ...prev,
          rows: prev.rows.map((row) => {
            const updates = byStudent.get(row.id);
            if (!updates) return row;
            const newScores = { ...row.scores, ...updates };
            const total = Object.values(newScores).reduce((a, b) => a + b, 0);
            const percentage =
              prev.subject.max_score > 0
                ? Math.round((total / prev.subject.max_score) * 10000) / 100
                : 0;
            return {
              ...row,
              scores: newScores,
              total: Math.round(total * 100) / 100,
              percentage,
            };
          }),
        };
      });

      cells.forEach((c) => {
        pendingCells.current.set(`${c.student_id}:${c.rubric_id}`, c);
      });

      setStatus('pending');
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(flush, 800);
    },
    [flush]
  );

  const setCell = useCallback(
    (studentId: string, rubricId: string, score: number) => {
      setCells([{ student_id: studentId, rubric_id: rubricId, score }]);
    },
    [setCells]
  );

  // Flush al desmontar / cerrar / cambiar de pestaña
  useEffect(() => {
    const handler = () => flush();
    const visHandler = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', handler);
    document.addEventListener('visibilitychange', visHandler);
    return () => {
      window.removeEventListener('beforeunload', handler);
      document.removeEventListener('visibilitychange', visHandler);
      flush();
    };
  }, [flush]);

  return { data, loading, status, savedAt, setCell, setCells, reload: load };
}
