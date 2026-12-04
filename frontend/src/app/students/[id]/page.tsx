'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import api, { previewFile } from '@/lib/api';
import { Student, Subject } from '@/types';

const DOC_CATEGORIES = ['IDENTIFICACION', 'CERTIFICADOS', 'INFORMES', 'MEDICO', 'OTRO'];

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<Student | null>(null);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [enrollSubjectId, setEnrollSubjectId] = useState('');
  const [docForm, setDocForm] = useState({ title: '', category: 'OTRO', file: null as File | null });
  const [uploading, setUploading] = useState(false);
  const [attendance, setAttendance] = useState<{
    stats: { total: number; presente: number; ausente: number; tarde: number; justificado: number; percentage: number };
    records: Array<{ date: string; subject: string; status: string; note?: string }>;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [form, setForm] = useState({
    full_name: '',
    national_id: '',
    email: '',
    phone: '',
    birth_date: '',
  });

  const load = () => {
    api.get(`/students/${id}`).then((r) => setStudent(r.data.student));
    api.get(`/students/${id}/attendance`).then((r) => setAttendance(r.data));
  };
  useEffect(() => {
    load();
    api.get('/subjects').then((r) => setAllSubjects(r.data.subjects));
  }, [id]);

  async function enroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollSubjectId) return;
    await api.post(`/students/${id}/enroll`, { subject_id: enrollSubjectId });
    setEnrollSubjectId('');
    load();
  }

  async function uploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!docForm.file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('title', docForm.title);
    fd.append('category', docForm.category);
    fd.append('file', docForm.file);
    try {
      await api.post(`/students/${id}/documents`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocForm({ title: '', category: 'OTRO', file: null });
      (e.target as HTMLFormElement).reset();
      load();
    } finally {
      setUploading(false);
    }
  }

  async function deleteDoc(docId: string) {
    if (!confirm('¿Eliminar documento?')) return;
    await api.delete(`/documents/${docId}`);
    load();
  }

  async function viewDoc(doc: { id: string; mime_type?: string | null }) {
    // Previsualización autenticada (el backend valida dueño); disco privado.
    await previewFile(`/documents/${doc.id}/download`, doc.mime_type);
  }

  function startEdit() {
    if (!student) return;
    setForm({
      full_name: student.full_name ?? '',
      national_id: student.national_id ?? '',
      email: student.email ?? '',
      phone: student.phone ?? '',
      birth_date: student.birth_date ?? '',
    });
    setEditError('');
    setEditMessage('');
    setEditing(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    setEditError('');
    setSaving(true);
    try {
      const res = await api.patch(`/students/${id}`, {
        full_name: form.full_name.trim(),
        national_id: form.national_id.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        birth_date: form.birth_date || null,
      });
      setStudent((prev) =>
        prev ? { ...prev, ...res.data.student } : res.data.student
      );
      setEditing(false);
      setEditMessage('Datos del alumno actualizados.');
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-bg">
        <AppNav />
        <p className="p-6 text-muted">Cargando expediente...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-4 sm:py-6">
        <Link href="/students" className="text-sm text-primary hover:underline">
          ← Alumnos
        </Link>

        {/* Ficha del alumno */}
        <div className="card mt-2 mb-6 bg-primary-soft/50 p-4 sm:p-6">
          {editing ? (
            <form onSubmit={saveEdit} className="space-y-4">
              <h2 className="section-title">Editar alumno</h2>

              {editError && (
                <div className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label">Nombre completo *</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Cédula</label>
                  <input
                    value={form.national_id}
                    onChange={(e) => setForm({ ...form, national_id: e.target.value })}
                    className="input num"
                  />
                </div>
                <div>
                  <label className="label">Fecha de nacimiento</label>
                  <input
                    type="date"
                    value={form.birth_date}
                    onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn btn-outline btn-sm"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface text-xl font-bold text-primary shadow-sm sm:h-16 sm:w-16 sm:text-2xl">
                    {student.full_name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-xl font-bold text-text sm:text-2xl">{student.full_name}</h1>
                    <p className="num text-sm text-muted">
                      {student.national_id ? `C.I. ${student.national_id}` : 'Sin cédula'}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text">
                      {student.email && <span className="truncate">📧 {student.email}</span>}
                      {student.phone && <span>📞 {student.phone}</span>}
                      {student.birth_date && <span>🎂 {student.birth_date}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <button onClick={startEdit} className="btn btn-outline btn-sm">
                    Editar
                  </button>
                  {student.final_average !== undefined && (
                    <div className="text-right">
                      <p className="text-xs text-muted sm:text-sm">Promedio general</p>
                      <p className={`num text-2xl font-bold sm:text-3xl ${student.final_average >= 60 ? 'text-success' : 'text-danger'}`}>
                        {student.final_average.toFixed(1)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
              {editMessage && (
                <div className="mt-3 rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-sm text-success">
                  {editMessage}
                </div>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Materias */}
          <section className="card p-5">
            <h2 className="section-title mb-3">Materias ({student.enrollments?.length ?? 0})</h2>
            <form onSubmit={enroll} className="mb-3 flex gap-2">
              <select
                value={enrollSubjectId}
                onChange={(e) => setEnrollSubjectId(e.target.value)}
                className="input flex-1"
              >
                <option value="">Seleccionar materia...</option>
                {allSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <button className="btn btn-primary btn-sm">Inscribir</button>
            </form>
            <ul className="divide-y divide-border">
              {student.enrollments?.map((en) => (
                <li key={en.id} className="flex items-center justify-between py-2.5 text-sm">
                  <Link href={`/subjects/${en.subject_id}`} className="font-medium text-primary hover:underline">
                    {en.subject?.name ?? 'Materia'}
                  </Link>
                  <span className="badge-success">{en.status}</span>
                </li>
              ))}
              {(student.enrollments?.length ?? 0) === 0 && (
                <li className="py-4 text-sm text-muted">Sin materias inscritas.</li>
              )}
            </ul>
          </section>

          {/* Documentos */}
          <section className="card p-5">
            <h2 className="section-title mb-3">Expediente digital ({student.documents?.length ?? 0})</h2>
            <form onSubmit={uploadDoc} className="mb-4 space-y-2">
              <input
                required
                placeholder="Título del documento"
                value={docForm.title}
                onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                className="input"
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={docForm.category}
                  onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
                  className="input sm:flex-1"
                >
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="file"
                  required
                  onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] ?? null })}
                  className="w-full text-sm text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-text"
                />
              </div>
              <button disabled={uploading} className="btn btn-primary btn-sm w-full">
                {uploading ? 'Subiendo...' : '+ Adjuntar archivo'}
              </button>
            </form>
            <ul className="divide-y divide-border">
              {student.documents?.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-xs font-bold text-text">
                      {(d.title.split('.').pop() ?? 'DOC').slice(0, 3).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text">{d.title}</p>
                      <p className="text-xs text-muted">{d.category}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => viewDoc(d)} className="text-xs font-medium text-primary hover:underline">
                      Ver
                    </button>
                    <button onClick={() => deleteDoc(d.id)} className="text-xs font-medium text-danger hover:underline">
                      Eliminar
                    </button>
                  </div>
                </li>
              ))}
              {(student.documents?.length ?? 0) === 0 && (
                <li className="py-4 text-sm text-muted">Sin documentos aún.</li>
              )}
            </ul>
          </section>
        </div>

        {/* Asistencia */}
        {attendance && (
          <section className="card mt-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="section-title">Asistencia acumulada</h2>
              <span className="num text-xl font-bold text-primary">{attendance.stats.percentage}% de asistencia</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-center">
              <div className="card bg-success-soft p-3">
                <p className="text-xs text-muted">Presente</p>
                <p className="num text-lg font-bold text-success">{attendance.stats.presente}</p>
              </div>
              <div className="card bg-amber-500/10 p-3">
                <p className="text-xs text-muted">Tarde</p>
                <p className="num text-lg font-bold text-amber-700 dark:text-amber-300">{attendance.stats.tarde}</p>
              </div>
              <div className="card bg-danger-soft p-3">
                <p className="text-xs text-muted">Ausente</p>
                <p className="num text-lg font-bold text-danger">{attendance.stats.ausente}</p>
              </div>
              <div className="card bg-blue-500/10 p-3">
                <p className="text-xs text-muted">Justificado</p>
                <p className="num text-lg font-bold text-blue-700 dark:text-blue-300">{attendance.stats.justificado}</p>
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto scroll-slim divide-y divide-border">
              {attendance.records.map((rec, idx) => (
                <div key={idx} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <span className="font-semibold text-text">{rec.subject || 'Materia'}</span>
                    <span className="ml-2 text-xs text-muted">{rec.date}</span>
                  </div>
                  <span className={`badge ${
                    rec.status === 'PRESENTE' ? 'badge-success' :
                    rec.status === 'TARDE' ? 'badge-warning' :
                    rec.status === 'JUSTIFICADO' ? 'badge-info' : 'badge-danger'
                  }`}>
                    {rec.status}
                  </span>
                </div>
              ))}
              {attendance.records.length === 0 && (
                <p className="py-4 text-sm text-muted text-center">Sin registros de asistencia aún.</p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
