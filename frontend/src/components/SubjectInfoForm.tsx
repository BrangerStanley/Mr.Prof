'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { Subject } from '@/types';

interface Props {
  subject: Pick<Subject, 'id' | 'name' | 'code' | 'max_score' | 'passing_score'>;
  rubricsTotal: number;
  onSaved: () => void;
}

export function SubjectInfoForm({ subject, rubricsTotal, onSaved }: Props) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: subject.name,
    code: subject.code ?? '',
    max_score: subject.max_score,
    passing_score: subject.passing_score,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({
      name: subject.name,
      code: subject.code ?? '',
      max_score: subject.max_score,
      passing_score: subject.passing_score,
    });
  }, [subject.id, subject.name, subject.code, subject.max_score, subject.passing_score]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api.patch(`/subjects/${subject.id}`, {
        name: form.name.trim(),
        code: form.code.trim() || null,
        max_score: form.max_score,
        passing_score: form.passing_score,
      });
      setMessage('Materia actualizada.');
      onSaved();
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo actualizar la materia.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        `¿Eliminar la materia "${subject.name}"? Se borrarán sus evaluaciones, notas e inscripciones.`
      )
    )
      return;
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/subjects/${subject.id}`);
      router.push('/subjects');
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo eliminar la materia.');
      setDeleting(false);
    }
  }

  const pendingPoints = Math.round((form.max_score - rubricsTotal) * 100) / 100;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
      <section className="card p-5">
        <h2 className="section-title mb-4">Datos de la materia</h2>

        {message && (
          <div className="mb-4 rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-sm text-success">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Código</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Puntaje máximo</label>
              <input
                required
                type="number"
                min={1}
                step={0.01}
                value={form.max_score}
                onChange={(e) => setForm({ ...form, max_score: +e.target.value })}
                className="input num"
              />
            </div>
            <div>
              <label className="label">Aprueba con</label>
              <input
                required
                type="number"
                min={0}
                step={0.01}
                value={form.passing_score}
                onChange={(e) => setForm({ ...form, passing_score: +e.target.value })}
                className="input num"
              />
            </div>
          </div>
          <p className="text-xs text-muted">
            Evaluaciones asignadas: <span className="num font-semibold text-text">{rubricsTotal}</span>{' '}
            pts. Te quedan <span className="num font-semibold text-text">{pendingPoints}</span> pts por
            repartir.
          </p>
          <button disabled={saving} className="btn btn-primary w-full sm:w-auto">
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </form>
      </section>

      <div className="space-y-4">
        <section className="card p-5">
          <h2 className="section-title mb-3">Resumen</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Puntaje máximo</dt>
              <dd className="num font-semibold text-text">{subject.max_score}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Aprueba con</dt>
              <dd className="num font-semibold text-text">{subject.passing_score}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Puntos en evaluaciones</dt>
              <dd className="num font-semibold text-text">{rubricsTotal}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Sin asignar</dt>
              <dd className={`num font-semibold ${pendingPoints < 0 ? 'text-danger' : 'text-text'}`}>
                {pendingPoints}
              </dd>
            </div>
          </dl>
        </section>

        <section className="card border-danger/30 p-5">
          <h2 className="section-title mb-1 text-danger">Zona de riesgo</h2>
          <p className="mb-3 text-xs text-muted">
            Eliminar la materia borra sus evaluaciones, notas e inscripciones de forma permanente.
          </p>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="btn btn-danger btn-sm w-full"
          >
            {deleting ? 'Eliminando...' : 'Eliminar materia'}
          </button>
        </section>
      </div>
    </div>
  );
}
