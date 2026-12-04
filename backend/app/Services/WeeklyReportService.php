<?php

namespace App\Services;

use App\Models\Grade;
use App\Models\User;
use App\Support\Csv;
use Barryvdh\DomPDF\Facade\Pdf;

/**
 * Reporte semanal de NOTAS + ASISTENCIAS (sin documentos ni datos médicos).
 * Genera CSV (sección de notas y sección de asistencia) y PDF resumen.
 */
class WeeklyReportService
{
    /**
     * Construye la estructura del reporte para el docente.
     */
    public function build(User $user): array
    {
        $list = $user->subjects()
            ->with(['rubrics', 'enrollments.student'])
            ->get();

        $subjects = [];
        $studentsIds = [];

        foreach ($list as $subject) {
            {
                $rubrics = $subject->rubrics->values();
                $enrollments = $subject->enrollments;

                // Una sola query de notas por materia.
                $grades = Grade::whereIn('student_id', $enrollments->pluck('student_id'))
                    ->whereIn('rubric_id', $rubrics->pluck('id'))
                    ->get()
                    ->groupBy('student_id');

                $gradeRows = [];
                foreach ($enrollments as $enrollment) {
                    $student = $enrollment->student;
                    $studentsIds[$student->id] = true;

                    $studentGrades = $grades->get($student->id, collect());
                    $scores = [];
                    $total = 0;

                    foreach ($rubrics as $rubric) {
                        $grade = $studentGrades->firstWhere('rubric_id', $rubric->id);
                        $score = $grade ? (float) $grade->score : 0;
                        $scores[$rubric->title] = $score;
                        $total += $score;
                    }

                    $gradeRows[] = [
                        'national_id' => $student->national_id,
                        'full_name' => $student->full_name,
                        'scores' => $scores,
                        'total' => round($total, 2),
                        'state' => $total >= (float) $subject->passing_score ? 'Aprobado' : 'Reprobado',
                    ];
                }

                $attendanceRows = $this->attendanceRows($subject);

                $subjects[] = [
                    'name' => $subject->name,
                    'code' => $subject->code,
                    'max_score' => (float) $subject->max_score,
                    'passing_score' => (float) $subject->passing_score,
                    'rubrics' => $rubrics->map(fn ($r) => [
                        'title' => $r->title,
                        'weight_points' => (float) $r->weight_points,
                    ])->all(),
                    'grades' => $gradeRows,
                    'attendance' => $attendanceRows,
                ];
            }
        }

        return [
            'meta' => [
                'app' => 'Mr. Prof',
                'generated_at' => now()->toDateTimeString(),
                'week_label' => $this->weekLabel(),
                'user' => ['name' => $user->name, 'email' => $user->email],
            ],
            'subjects' => $subjects,
            'summary' => [
                'subjects_count' => count($subjects),
                'students_count' => count($studentsIds),
            ],
        ];
    }

    /**
     * Resumen de asistencia por alumno para una materia.
     */
    private function attendanceRows($subject): array
    {
        $sessions = $subject->attendanceSessions()->with('records')->get();
        $totalSessions = $sessions->count();

        $rows = [];
        foreach ($subject->enrollments as $enrollment) {
            $student = $enrollment->student;
            $records = $sessions->flatMap(fn ($s) => $s->records)->where('student_id', $student->id);

            $presente = $records->where('status', 'PRESENTE')->count();
            $ausente = $records->where('status', 'AUSENTE')->count();
            $tarde = $records->where('status', 'TARDE')->count();
            $justificado = $records->where('status', 'JUSTIFICADO')->count();

            $registered = $presente + $ausente + $tarde + $justificado;
            $attended = $presente + $tarde + $justificado;
            $percentage = $registered > 0 ? round(($attended / $registered) * 100, 1) : 100;

            $rows[] = [
                'national_id' => $student->national_id,
                'full_name' => $student->full_name,
                'presente' => $presente,
                'ausente' => $ausente,
                'tarde' => $tarde,
                'justificado' => $justificado,
                'registered' => $registered,
                'total_sessions' => $totalSessions,
                'percentage' => $percentage,
            ];
        }

        return $rows;
    }

    /**
     * CSV con sección de NOTAS y sección de ASISTENCIA (delimitador ";"
     * para compatibilidad con Excel en español).
     */
    public function toCsv(array $report): string
    {
        $out = fopen('php://temp', 'r+');

        fputcsv($out, Csv::row(['REPORTE SEMANAL DE NOTAS', $report['meta']['week_label'], 'Generado: '.$report['meta']['generated_at']]), ';');
        fputcsv($out, [], ';');

        foreach ($report['subjects'] as $subject) {
            fputcsv($out, Csv::row(['Materia', 'Cédula', 'Alumno', ...array_column($subject['rubrics'], 'title'), 'Total', 'Estado']), ';');
            foreach ($subject['grades'] as $row) {
                fputcsv($out, Csv::row([
                    $subject['name'],
                    $row['national_id'] ?? 'S/C',
                    $row['full_name'],
                    ...array_values($row['scores']),
                    $row['total'],
                    $row['state'],
                ]), ';');
            }
            fputcsv($out, [], ';');
        }

        fputcsv($out, Csv::row(['REPORTE SEMANAL DE ASISTENCIA', $report['meta']['week_label']]), ';');
        fputcsv($out, ['Materia', 'Cédula', 'Alumno', 'Presentes', 'Ausentes', 'Tardes', 'Justificados', 'Sesiones con registro', 'Sesiones totales', '% Asistencia'], ';');
        foreach ($report['subjects'] as $subject) {
            foreach ($subject['attendance'] as $row) {
                fputcsv($out, Csv::row([
                    $subject['name'],
                    $row['national_id'] ?? 'S/C',
                    $row['full_name'],
                    $row['presente'],
                    $row['ausente'],
                    $row['tarde'],
                    $row['justificado'],
                    $row['registered'],
                    $row['total_sessions'],
                    $row['percentage'],
                ]), ';');
            }
        }

        rewind($out);
        $csv = stream_get_contents($out);
        fclose($out);

        return $csv;
    }

    /**
     * PDF resumen con tablas por materia.
     */
    public function toPdf(array $report): string
    {
        return Pdf::loadView('pdf.weekly-report', $report)
            ->setPaper('a4', 'landscape')
            ->output();
    }

    /**
     * Etiqueta de la semana actual (lunes a domingo).
     */
    public function weekLabel(): string
    {
        $monday = now()->startOfWeek();

        return $monday->format('Y-m-d') . ' al ' . $monday->copy()->endOfWeek()->format('Y-m-d');
    }

    /**
     * ¿El usuario tiene algo que reportar?
     */
    public function hasData(array $report): bool
    {
        return $report['summary']['subjects_count'] > 0;
    }
}
