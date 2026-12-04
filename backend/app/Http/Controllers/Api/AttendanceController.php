<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Student;
use App\Models\Subject;
use App\Support\Csv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    use EnsuresOwnership;

    public function index(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $subject->load(['enrollments.student', 'attendanceSessions.records']);

        $students = $subject->enrollments->map(fn ($e) => [
            'id' => $e->student->id,
            'national_id' => $e->student->national_id,
            'full_name' => $e->student->full_name,
        ])->values();

        $sessions = $subject->attendanceSessions->map(function ($session) {
            $records = $session->records->mapWithKeys(fn ($r) => [
                $r->student_id => [
                    'status' => $r->status,
                    'note' => $r->note,
                ],
            ]);

            return [
                'id' => $session->id,
                'date' => $session->date->format('Y-m-d'),
                'topic' => $session->topic,
                'notes' => $session->notes,
                'records' => $records,
            ];
        })->values();

        return response()->json([
            'subject' => $subject->only(['id', 'name', 'code']),
            'students' => $students,
            'sessions' => $sessions,
            'statuses' => ['PRESENTE', 'AUSENTE', 'TARDE', 'JUSTIFICADO'],
        ]);
    }

    public function storeSession(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'date' => 'required|date',
            'topic' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
        ]);

        $session = AttendanceSession::updateOrCreate(
            ['subject_id' => $subject->id, 'date' => $data['date']],
            [
                'topic' => $data['topic'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]
        );

        // Asegurar que todos los alumnos actuales tengan un registro en esta sesión
        $enrolledStudentIds = $subject->enrollments()->pluck('student_id');
        foreach ($enrolledStudentIds as $studentId) {
            AttendanceRecord::firstOrCreate(
                ['session_id' => $session->id, 'student_id' => $studentId],
                ['status' => 'PRESENTE']
            );
        }

        $session->load('records');

        return response()->json([
            'session' => [
                'id' => $session->id,
                'date' => $session->date->format('Y-m-d'),
                'topic' => $session->topic,
                'notes' => $session->notes,
                'records' => $session->records->mapWithKeys(fn ($r) => [
                    $r->student_id => ['status' => $r->status, 'note' => $r->note],
                ]),
            ],
        ], 201);
    }

    public function destroySession(Request $request, AttendanceSession $session): JsonResponse
    {
        $this->ensureOwnsSubject($request, $session->subject);
        $session->delete();

        return response()->json(['message' => 'Sesión eliminada.']);
    }

    public function saveBatch(Request $request, AttendanceSession $session): JsonResponse
    {
        $this->ensureOwnsSubject($request, $session->subject);

        $data = $request->validate([
            'records' => 'required|array|min:1|max:200',
            'records.*.student_id' => 'required|uuid',
            'records.*.status' => 'required|string|in:PRESENTE,AUSENTE,TARDE,JUSTIFICADO',
            'records.*.note' => 'nullable|string|max:255',
        ]);

        $enrolledIds = $session->subject->enrollments()->pluck('student_id')->all();

        DB::transaction(function () use ($session, $data, $enrolledIds) {
            foreach ($data['records'] as $rec) {
                if (! in_array($rec['student_id'], $enrolledIds, true)) {
                    abort(422, 'Uno o más alumnos no están inscritos en esta materia.');
                }
                AttendanceRecord::updateOrCreate(
                    ['session_id' => $session->id, 'student_id' => $rec['student_id']],
                    [
                        'status' => $rec['status'],
                        'note' => $rec['note'] ?? null,
                    ]
                );
            }
        });

        return response()->json([
            'message' => 'Asistencia guardada.',
            'saved_at' => now()->toIso8601String(),
        ]);
    }

    public function summary(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $subject->load(['enrollments.student', 'attendanceSessions.records']);
        $totalSessions = $subject->attendanceSessions->count();

        $summary = $subject->enrollments->map(function ($enrollment) use ($subject, $totalSessions) {
            $student = $enrollment->student;
            $records = $subject->attendanceSessions->flatMap(fn ($s) => $s->records)->where('student_id', $student->id);

            $presente = $records->where('status', 'PRESENTE')->count();
            $ausente = $records->where('status', 'AUSENTE')->count();
            $tarde = $records->where('status', 'TARDE')->count();
            $justificado = $records->where('status', 'JUSTIFICADO')->count();

            // El porcentaje se calcula sobre las sesiones con registro del alumno,
            // no sobre el total de sesiones (que incluye sesiones previas a su inscripción).
            $registered = $presente + $ausente + $tarde + $justificado;
            $attended = $presente + $tarde + $justificado;
            $percentage = $registered > 0 ? round(($attended / $registered) * 100, 1) : 100;

            return [
                'id' => $student->id,
                'full_name' => $student->full_name,
                'national_id' => $student->national_id,
                'presente' => $presente,
                'ausente' => $ausente,
                'tarde' => $tarde,
                'justificado' => $justificado,
                'total_sessions' => $registered,
                'percentage' => $percentage,
            ];
        })->values();

        return response()->json([
            'total_sessions' => $totalSessions,
            'summary' => $summary,
        ]);
    }

    public function studentHistory(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $records = $student->attendanceRecords()->with('session.subject')->latest()->get();

        $total = $records->count();
        $presente = $records->where('status', 'PRESENTE')->count();
        $ausente = $records->where('status', 'AUSENTE')->count();
        $tarde = $records->where('status', 'TARDE')->count();
        $justificado = $records->where('status', 'JUSTIFICADO')->count();
        $attended = $presente + $tarde + $justificado;
        $percentage = $total > 0 ? round(($attended / $total) * 100, 1) : 100;

        return response()->json([
            'stats' => compact('total', 'presente', 'ausente', 'tarde', 'justificado', 'percentage'),
            'records' => $records->map(fn ($r) => [
                'date' => optional($r->session)->date?->format('Y-m-d'),
                'subject' => optional(optional($r->session)->subject)->name,
                'status' => $r->status,
                'note' => $r->note,
            ]),
        ]);
    }

    public function export(Request $request, Subject $subject): StreamedResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $subject->load(['enrollments.student', 'attendanceSessions.records']);
        $sessions = $subject->attendanceSessions;
        $students = $subject->enrollments->map(fn ($e) => $e->student);

        $filename = 'asistencia-'.$subject->code.'-'.now()->format('Ymd').'.csv';

        return response()->streamDownload(function () use ($students, $sessions) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, Csv::row(['Cedula', 'Nombre', ...$sessions->pluck('date')->map(fn ($d) => $d->format('Y-m-d'))->all()]));

            foreach ($students as $student) {
                $row = [$student->national_id ?? 'S/C', $student->full_name];
                foreach ($sessions as $session) {
                    $rec = $session->records->firstWhere('student_id', $student->id);
                    // Nunca asumir PRESENTE: un registro faltante no es asistencia.
                    $row[] = $rec ? $rec->status : 'SIN REGISTRO';
                }
                fputcsv($handle, Csv::row($row));
            }
            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
