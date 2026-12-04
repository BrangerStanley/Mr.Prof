'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import { SaveIndicator } from '@/components/SaveIndicator';
import { useAttendance } from '@/hooks/useAttendance';
import { AttendanceStatus, AttendanceSummaryItem } from '@/types';
import api, { downloadFile } from '@/lib/api';

const STATUS_COLORS: Record<AttendanceStatus, { label: string; cls: string; btnCls: string }> = {
  PRESENTE: { label: 'Presente', cls: 'badge-success', btnCls: 'bg-success/20 text-success border-success/40' },
  TARDE: { label: 'Tarde', cls: 'badge-warning', btnCls: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40' },
  AUSENTE: { label: 'Ausente', cls: 'badge-danger', btnCls: 'bg-danger/20 text-danger border-danger/40' },
  JUSTIFICADO: { label: 'Justificado', cls: 'badge-info', btnCls: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/40' },
};

export default function SubjectAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, status, setRecord, createSession, deleteSession } = useAttendance(id);

  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [newDate, setNewDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [newTopic, setNewTopic] = useState<string>('');
  const [showModalNew, setShowModalNew] = useState(false);
  const [summary, setSummary] = useState<AttendanceSummaryItem[]>([]);
  const [viewMode, setViewMode] = useState<'register' | 'summary'>('register');

  useEffect(() => {
    if (data?.sessions && data.sessions.length > 0 && !activeSessionId) {
      setActiveSessionId(data.sessions[0].id);
    }
  }, [data, activeSessionId]);

  useEffect(() => {
    if (viewMode === 'summary') {
      api.get(`/subjects/${id}/attendance/summary`).then((res) => {
        setSummary(res.data.summary);
      });
    }
  }, [viewMode, id]);

  const activeSession = useMemo(() => {
    if (!data?.sessions) return null;
    return data.sessions.find((s) => s.id === activeSessionId) || data.sessions[0] || null;
  }, [data, activeSessionId]);

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate) return;
    try {
      const session = await createSession(newDate, newTopic);
      setActiveSessionId(session.id);
      setNewTopic('');
      setShowModalNew(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Ya existe una sesión para esta fecha.');
    }
  }

  async function markAll(statusVal: AttendanceStatus) {
    if (!activeSession) return;
    for (const student of data!.students) {
      setRecord(activeSession.id, student.id, statusVal);
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-6">
        {loading && <p className="text-muted">Cargando asistencia...</p>}
        {!loading && !data && <p className="text-danger">No se pudo cargar la asistencia.</p>}

        {data && (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <Link href={`/subjects/${id}`} className="text-sm text-primary hover:underline">
                  ← Volver a notas
                </Link>
                <h1 className="mt-1 text-2xl font-bold text-text">Asistencia: {data.subject.name}</h1>
                <p className="text-sm text-muted">{data.subject.code} · {data.students.length} alumnos inscritos</p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                <button
                  onClick={() => setViewMode('register')}
                  className={`btn btn-sm ${viewMode === 'register' ? 'btn-primary' : 'btn-outline'}`}
                >
                  Tomar lista
                </button>
                <button
                  onClick={() => setViewMode('summary')}
                  className={`btn btn-sm ${viewMode === 'summary' ? 'btn-primary' : 'btn-outline'}`}
                >
                  Resumen general
                </button>
                <button onClick={() => downloadFile(`/subjects/${id}/attendance/export`, `asistencia-${data.subject.code}.csv`)} className="btn btn-outline btn-sm">
                  ⬇ Exportar CSV
                </button>
                <button onClick={() => setShowModalNew(true)} className="btn btn-primary btn-sm">
                  + Nueva clase
                </button>
              </div>
            </div>

            {/* Modal para crear nueva sesión */}
            {showModalNew && (
              <div className="card mb-6 bg-surface2 p-5 animate-fade-in">
                <h2 className="section-title mb-3">Abrir nueva sesión de clase</h2>
                <form onSubmit={handleCreateSession} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="label">Fecha</label>
                    <input
                      type="date"
                      required
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div className="flex-[2]">
                    <label className="label">Tema de la clase (opcional)</label>
                    <input
                      placeholder="Ej. Introducción a límites"
                      value={newTopic}
                      onChange={(e) => setNewTopic(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="btn btn-primary">Crear / Abrir</button>
                    <button type="button" onClick={() => setShowModalNew(false)} className="btn btn-outline">Cancelar</button>
                  </div>
                </form>
              </div>
            )}

            {viewMode === 'register' && (
              <>
                {/* Selector de sesiones / fechas */}
                {data.sessions.length > 0 ? (
                  <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2 scroll-slim">
                    {data.sessions.map((session) => {
                      const active = session.id === (activeSession?.id);
                      return (
                        <button
                          key={session.id}
                          onClick={() => setActiveSessionId(session.id)}
                          className={`flex shrink-0 flex-col rounded-xl border px-4 py-2 text-left transition ${
                            active
                              ? 'border-primary bg-primary text-primary-fg shadow-sm'
                              : 'border-border bg-surface text-text hover:bg-surface2'
                          }`}
                        >
                          <span className="text-xs font-semibold opacity-80">{session.date}</span>
                          <span className="max-w-[180px] truncate text-sm font-bold">
                            {session.topic || 'Clase sin tema'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="card mb-6 p-8 text-center">
                    <p className="text-muted mb-3">No hay sesiones de asistencia registradas aún.</p>
                    <button onClick={() => setShowModalNew(true)} className="btn btn-primary">
                      + Crear primera clase hoy
                    </button>
                  </div>
                )}

                {/* Vista de lista para la sesión activa */}
                {activeSession && (
                  <div className="card p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <h2 className="section-title">Clase del {activeSession.date}</h2>
                        {activeSession.topic && <p className="text-sm text-primary font-medium">Tema: {activeSession.topic}</p>}
                      </div>
                      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                        <span className="col-span-2 text-xs text-muted sm:col-span-1">Marcar todos:</span>
                        <button onClick={() => markAll('PRESENTE')} className="btn btn-outline btn-sm text-success">Todos Presentes</button>
                        <button onClick={() => markAll('AUSENTE')} className="btn btn-outline btn-sm text-danger">Todos Ausentes</button>
                        <button onClick={async () => {
                          if (confirm('¿Eliminar esta sesión de asistencia?')) {
                            await deleteSession(activeSession.id);
                          }
                        }} className="btn btn-ghost btn-sm text-danger">Eliminar sesión</button>
                      </div>
                    </div>

                    <div className="divide-y divide-border">
                      {data.students.map((student) => {
                        const record = activeSession.records[student.id] || { status: 'PRESENTE' };
                        return (
                          <div key={student.id} className="flex flex-wrap items-center justify-between py-3 gap-3">
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-text">
                                {student.full_name.charAt(0).toUpperCase()}
                              </span>
                              <div>
                                <p className="font-semibold text-text">{student.full_name}</p>
                                <p className="num text-xs text-muted">{student.national_id || 'Sin cédula'}</p>
                              </div>
                            </div>
                            <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:items-center">
                              {data.statuses.map((st) => {
                                const isSelected = record.status === st;
                                const style = STATUS_COLORS[st];
                                return (
                                  <button
                                    key={st}
                                    onClick={() => setRecord(activeSession.id, student.id, st)}
                                    className={`rounded-lg border px-2 py-2 text-xs font-semibold transition sm:px-3 sm:py-1.5 ${
                                      isSelected
                                        ? style.btnCls + ' ring-2 ring-primary/30 shadow-xs'
                                        : 'border-border bg-surface text-muted hover:bg-surface2'
                                    }`}
                                  >
                                    {style.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {viewMode === 'summary' && (
              <div className="card overflow-hidden p-0">
                <div className="p-4 border-b border-border bg-surface2">
                  <h2 className="section-title">Resumen acumulado de asistencia</h2>
                  <p className="text-xs text-muted">Total de clases impartidas: {summary[0]?.total_sessions ?? 0}</p>
                </div>
                <div className="overflow-x-auto scroll-slim">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface2 text-xs uppercase text-muted border-b border-border">
                      <tr>
                        <th className="px-4 py-3">Alumno</th>
                        <th className="px-3 py-3 text-center">Presente</th>
                        <th className="px-3 py-3 text-center">Tarde</th>
                        <th className="px-3 py-3 text-center">Ausente</th>
                        <th className="px-3 py-3 text-center">Justificado</th>
                        <th className="px-4 py-3 text-right">% Asistencia</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {summary.map((item) => (
                        <tr key={item.id} className="hover:bg-surface2/50">
                          <td className="px-4 py-3 font-medium text-text">
                            {item.full_name}
                            <span className="block num text-xs text-muted">{item.national_id || 'Sin cédula'}</span>
                          </td>
                          <td className="px-3 py-3 text-center num font-semibold text-success">{item.presente}</td>
                          <td className="px-3 py-3 text-center num font-semibold text-amber-600">{item.tarde}</td>
                          <td className="px-3 py-3 text-center num font-semibold text-danger">{item.ausente}</td>
                          <td className="px-3 py-3 text-center num font-semibold text-blue-600">{item.justificado}</td>
                          <td className="px-4 py-3 text-right num font-bold text-text">
                            {item.percentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <SaveIndicator status={status} />
    </div>
  );
}
