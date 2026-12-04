'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { RosterStudent, Student, Subject } from '@/types';

interface Props {
  subjectId: string;
  onChanged?: () => void;
}

export function SubjectRoster({ subjectId, onChanged }: Props) {
  const [subject, setSubject] = useState<Subject | null>(null);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [quick, setQuick] = useState({ full_name: '', national_id: '' });
  const [importResult, setImportResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [s, r, st] = await Promise.all([
        api.get(`/subjects/${subjectId}`),
        api.get(`/subjects/${subjectId}/students`),
        api.get('/students', { params: { per_page: 100 } }),
      ]);
      setSubject(s.data.subject);
      setRoster(r.data.students);
      setAllStudents(st.data.students);
      setError('');
    } catch {
      setError('No se pudieron cargar los alumnos de la materia.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectId]);

  const enrolledIds = useMemo(() => new Set(roster.map((r) => r.id)), [roster]);
  const available = allStudents.filter((s) => !enrolledIds.has(s.id));

  async function addExisting(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/subjects/${subjectId}/students`, { student_id: selectedStudentId });
      setSelectedStudentId('');
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo inscribir al alumno.');
    } finally {
      setBusy(false);
    }
  }

  async function addQuick(e: React.FormEvent) {
    e.preventDefault();
    if (!quick.full_name.trim()) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/subjects/${subjectId}/students`, {
        full_name: quick.full_name.trim(),
        national_id: quick.national_id.trim() || null,
      });
      setQuick({ full_name: '', national_id: '' });
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo registrar al alumno.');
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setImportResult('');
    setError('');
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post(`/subjects/${subjectId}/students/import`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(
        `Importación: ${res.data.created} creados, ${res.data.enrolled} inscritos, ${res.data.skipped} omitidos.`
      );
      await load();
      onChanged?.();
    } catch (err: any) {
      setImportResult(err.response?.data?.message || 'Error al importar el archivo.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function remove(studentId: string) {
    if (!confirm('¿Quitar este alumno de la materia?')) return;
    await api.delete(`/subjects/${subjectId}/students/${studentId}`);
    await load();
    onChanged?.();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {subject?.name ? `${subject.name} · ` : ''}
        {roster.length} inscritos
      </p>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="section-title mb-3">Inscribir alumno existente</h2>
          <form onSubmit={addExisting} className="flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="input flex-1"
            >
              <option value="">Seleccionar alumno...</option>
              {available.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                  {s.national_id ? ` · ${s.national_id}` : ''}
                </option>
              ))}
            </select>
            <button disabled={busy || !selectedStudentId} className="btn btn-primary">
              Inscribir
            </button>
          </form>
          {available.length === 0 && (
            <p className="mt-2 text-xs text-muted">
              Todos tus alumnos ya están inscritos. Registra uno nuevo al lado.
            </p>
          )}
        </section>

        <section className="card p-5">
          <h2 className="section-title mb-3">Registrar alumno nuevo</h2>
          <form onSubmit={addQuick} className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr_auto]">
            <input
              required
              placeholder="Nombre completo *"
              value={quick.full_name}
              onChange={(e) => setQuick({ ...quick, full_name: e.target.value })}
              className="input"
            />
            <input
              placeholder="Cédula"
              value={quick.national_id}
              onChange={(e) => setQuick({ ...quick, national_id: e.target.value })}
              className="input"
            />
            <button disabled={busy} className="btn btn-primary">
              + Agregar
            </button>
          </form>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="section-title mb-1">Importar lista (CSV)</h2>
        <p className="mb-3 text-xs text-muted">
          El archivo debe tener una columna <span className="font-semibold">nombre</span> y
          opcionalmente <span className="font-semibold">cedula</span>. Ejemplo:{' '}
          <code>nombre,cedula</code>
        </p>
        <label className="btn btn-outline cursor-pointer">
          {busy ? 'Procesando...' : 'Seleccionar archivo CSV'}
          <input type="file" accept=".csv,text/csv" onChange={importCsv} className="hidden" />
        </label>
        {importResult && <p className="mt-2 text-sm text-primary">{importResult}</p>}
      </section>

      <section>
        <h2 className="section-title mb-3">Inscritos ({roster.length})</h2>
        <ul className="space-y-2">
          {roster.map((s) => (
            <li
              key={s.enrollment_id}
              className="card flex flex-wrap items-center gap-2 bg-primary-soft/60 px-3 py-2.5 sm:gap-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface font-bold text-primary shadow-sm">
                {s.full_name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/students/${s.id}`}
                  className="truncate font-semibold text-text hover:text-primary hover:underline"
                >
                  {s.full_name}
                </Link>
                <p className="num text-xs text-muted">
                  {s.national_id ? `C.I. ${s.national_id}` : 'Sin cédula'}
                </p>
              </div>
              <span className={`shrink-0 ${s.status === 'ACTIVO' ? 'badge-success' : 'badge-neutral'}`}>
                {s.status}
              </span>
              <button
                onClick={() => remove(s.id)}
                className="shrink-0 text-xs font-medium text-danger hover:underline"
              >
                Quitar
              </button>
            </li>
          ))}
          {roster.length === 0 && (
            <li className="card px-4 py-10 text-center text-sm text-muted">
              Aún no hay alumnos inscritos.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
