'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Rubric, RubricType } from '@/types';

const TYPES: { value: RubricType; label: string }[] = [
  { value: 'EXAMEN', label: 'Examen' },
  { value: 'TAREA', label: 'Tarea' },
  { value: 'PROYECTO', label: 'Proyecto' },
  { value: 'PARTICIPACION', label: 'Participación' },
];

interface Props {
  open: boolean;
  subjectId: string;
  rubric: Rubric | null;
  maxScore: number;
  usedPoints: number;
  onClose: () => void;
  onSaved: () => void;
}

export function RubricFormModal({
  open,
  subjectId,
  rubric,
  maxScore,
  usedPoints,
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState<{ title: string; type: RubricType; weight_points: number }>({
    title: '',
    type: 'EXAMEN',
    weight_points: 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      rubric
        ? { title: rubric.title, type: rubric.type, weight_points: rubric.weight_points }
        : { title: '', type: 'EXAMEN', weight_points: 0 }
    );
  }, [open, rubric]);

  if (!open) return null;

  const editing = Boolean(rubric);
  const available = Math.round((maxScore - usedPoints + (rubric?.weight_points ?? 0)) * 100) / 100;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        type: form.type,
        weight_points: form.weight_points,
      };
      if (rubric) {
        await api.put(`/rubrics/${rubric.id}`, payload);
      } else {
        await api.post(`/subjects/${subjectId}/rubrics`, payload);
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo guardar la evaluación.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card max-h-[90dvh] w-full max-w-md overflow-y-auto p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title">
            {editing ? 'Editar evaluación' : 'Nueva evaluación'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-surface2 hover:text-text"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Título *</label>
            <input
              required
              autoFocus
              placeholder="Ej: Examen parcial"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Tipo</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as RubricType })}
                className="input"
              >
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Puntos *</label>
              <input
                required
                type="number"
                min={0.01}
                max={available > 0 ? available : undefined}
                step={0.01}
                value={form.weight_points || ''}
                onChange={(e) => setForm({ ...form, weight_points: +e.target.value })}
                className="input num"
              />
            </div>
          </div>

          <p className="text-xs text-muted">
            Puntos disponibles: <span className="num font-semibold text-text">{available}</span> de{' '}
            <span className="num">{maxScore}</span>. La suma de evaluaciones no puede superar el máximo.
          </p>

          <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:justify-end">
            <button type="button" onClick={onClose} className="btn btn-outline">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear evaluación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
