'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppNav } from '@/components/AppNav';
import { SaveIndicator } from '@/components/SaveIndicator';
import { GradebookTable } from '@/components/GradebookTable';
import { RubricFormModal } from '@/components/RubricFormModal';
import { RubricsPanel } from '@/components/RubricsPanel';
import { SubjectRoster } from '@/components/SubjectRoster';
import { SubjectInfoForm } from '@/components/SubjectInfoForm';
import { useGradeMatrix } from '@/hooks/useGradeMatrix';
import { Rubric } from '@/types';
import api from '@/lib/api';

type Tab = 'notas' | 'evaluaciones' | 'alumnos' | 'info';

const TABS: { id: Tab; label: string }[] = [
  { id: 'notas', label: 'Notas' },
  { id: 'evaluaciones', label: 'Evaluaciones' },
  { id: 'alumnos', label: 'Alumnos' },
  { id: 'info', label: 'Información' },
];

export default function SubjectMatrixPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, status, setCells, reload } = useGradeMatrix(id);
  const [activeTab, setActiveTab] = useState<Tab>('notas');
  const [rubricModal, setRubricModal] = useState<{ open: boolean; rubric: Rubric | null }>({
    open: false,
    rubric: null,
  });
  const [actionError, setActionError] = useState('');

  const rubricsTotal = data
    ? Math.round(data.rubrics.reduce((acc, r) => acc + r.weight_points, 0) * 100) / 100
    : 0;

  function openNewRubric() {
    setActionError('');
    setRubricModal({ open: true, rubric: null });
  }

  function openEditRubric(rubric: Rubric) {
    setActionError('');
    setRubricModal({ open: true, rubric });
  }

  async function moveRubric(rubric: Rubric, direction: -1 | 1) {
    if (!data) return;
    const ids = data.rubrics.map((r) => r.id);
    const index = ids.indexOf(rubric.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ids.length) return;

    [ids[index], ids[target]] = [ids[target], ids[index]];
    setActionError('');
    try {
      await api.post(`/subjects/${id}/rubrics/reorder`, { ids });
      await reload();
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'No se pudo reordenar las evaluaciones.');
    }
  }

  async function handleDeleteRubric(rubric: Rubric) {
    if (
      !confirm(
        `¿Eliminar la evaluación "${rubric.title}"? Se borrarán las notas registradas en ella.`
      )
    )
      return;
    setActionError('');
    try {
      await api.delete(`/rubrics/${rubric.id}`);
      await reload();
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'No se pudo eliminar la evaluación.');
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />
      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-4 sm:py-6">
        {loading && <p className="text-muted">Cargando materia...</p>}
        {!loading && !data && <p className="text-danger">No se pudo cargar la materia.</p>}

        {data && (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <Link href="/subjects" className="text-sm text-primary hover:underline">
                  ← Materias
                </Link>
                <h1 className="mt-1 text-xl font-bold text-text sm:text-2xl">{data.subject.name}</h1>
                <p className="text-xs text-muted sm:text-sm">
                  {data.subject.code ? `${data.subject.code} · ` : ''}
                  Aprueba desde {data.subject.passing_score}/{data.subject.max_score} pts ·{' '}
                  {data.rows.length} alumnos · {data.rubrics.length} evaluaciones
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                <button onClick={() => setActiveTab('info')} className="btn btn-outline btn-sm">
                  Editar materia
                </button>
                <Link href={`/subjects/${id}/attendance`} className="btn btn-outline btn-sm">
                  Asistencia
                </Link>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1 sm:flex sm:flex-wrap">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                    activeTab === tab.id
                      ? 'bg-primary text-primary-fg'
                      : 'text-muted hover:bg-surface2 hover:text-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {actionError && (
              <div className="mb-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger">
                {actionError}
              </div>
            )}

            {activeTab === 'notas' && (
              <>
                {rubricsTotal !== data.subject.max_score && (
                  <div className="mb-3 rounded-xl border border-border bg-surface2 px-4 py-2.5 text-sm text-muted">
                    Las evaluaciones suman <span className="num font-semibold text-text">{rubricsTotal}</span>{' '}
                    de <span className="num">{data.subject.max_score}</span> puntos.{' '}
                    <button
                      onClick={() => setActiveTab('evaluaciones')}
                      className="font-semibold text-primary hover:underline"
                    >
                      Ajustar evaluaciones
                    </button>
                  </div>
                )}
                <GradebookTable
                  rows={data.rows}
                  rubrics={data.rubrics}
                  maxScore={data.subject.max_score}
                  passingScore={data.subject.passing_score}
                  onCellsChange={setCells}
                  onAddRubric={openNewRubric}
                  onEditRubric={openEditRubric}
                  onDeleteRubric={handleDeleteRubric}
                />
              </>
            )}

            {activeTab === 'evaluaciones' && (
              <RubricsPanel
                rubrics={data.rubrics}
                maxScore={data.subject.max_score}
                onAdd={openNewRubric}
                onEdit={openEditRubric}
                onDelete={handleDeleteRubric}
                onMove={moveRubric}
              />
            )}

            {activeTab === 'alumnos' && (
              <SubjectRoster subjectId={id} onChanged={reload} />
            )}

            {activeTab === 'info' && (
              <SubjectInfoForm
                subject={data.subject}
                rubricsTotal={rubricsTotal}
                onSaved={reload}
              />
            )}

            <RubricFormModal
              open={rubricModal.open}
              subjectId={id}
              rubric={rubricModal.rubric}
              maxScore={data.subject.max_score}
              usedPoints={rubricsTotal}
              onClose={() => setRubricModal({ open: false, rubric: null })}
              onSaved={reload}
            />
          </>
        )}
      </main>

      <SaveIndicator status={status} />
    </div>
  );
}
