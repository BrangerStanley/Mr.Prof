<?php

namespace App\Services;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Backup;
use App\Models\EvaluationRubric;
use App\Models\Grade;
use App\Models\StudentEnrollment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class BackupService
{
    /**
     * Construye el snapshot completo de los datos del docente.
     */
    public function build(User $user): array
    {
        $subjects = $user->subjects()
            ->with('rubrics')
            ->get()
            ->map(fn ($s) => [
                'name' => $s->name,
                'code' => $s->code,
                'max_score' => $s->max_score,
                'passing_score' => $s->passing_score,
                'rubrics' => $s->rubrics->map(fn ($r) => [
                    'title' => $r->title,
                    'type' => $r->type,
                    'weight_points' => $r->weight_points,
                ])->values()->all(),
            ])->values()->all();

        $students = $user->students()
            ->with(['enrollments.subject', 'grades.rubric', 'documents', 'attendanceRecords.session.subject'])
            ->get()
            ->map(fn ($st) => [
                'national_id' => $st->national_id,
                'full_name' => $st->full_name,
                'email' => $st->email,
                'phone' => $st->phone,
                'birth_date' => $st->birth_date,
                'enrollments' => $st->enrollments->map(fn ($e) => [
                    'subject' => optional($e->subject)->name,
                    'status' => $e->status,
                ])->values()->all(),
                'grades' => $st->grades->map(fn ($g) => [
                    'rubric' => optional($g->rubric)->title,
                    'score' => $g->score,
                    'comments' => $g->comments,
                ])->values()->all(),
                'documents' => $st->documents->map(fn ($d) => [
                    'title' => $d->title,
                    'category' => $d->category,
                    'mime_type' => $d->mime_type,
                    'file_size' => $d->file_size,
                ])->values()->all(),
                'attendance' => $st->attendanceRecords->map(fn ($ar) => [
                    'date' => optional($ar->session)->date?->format('Y-m-d'),
                    'subject' => optional(optional($ar->session)->subject)->name,
                    'status' => $ar->status,
                    'note' => $ar->note,
                ])->values()->all(),
            ])->values()->all();

        return [
            'meta' => [
                'app' => 'Mr.Prof',
                'version' => 3,
                'generated_at' => now()->toIso8601String(),
                'user' => ['name' => $user->name, 'email' => $user->email],
            ],
            'subjects' => $subjects,
            'students' => $students,
        ];
    }

    /**
     * Genera un archivo JSON en el almacenamiento local y registra el respaldo.
     */
    public function store(User $user, string $type = 'manual'): Backup
    {
        $json = json_encode($this->build($user), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        $filename = 'mrprof-'.$user->id.'-'.now()->format('Ymd-His').'.json';
        $path = 'backups/'.$user->id.'/'.$filename;

        Storage::disk('local')->put($path, $json);

        $backup = $user->backups()->create([
            'filename' => $filename,
            'path' => $path,
            'size' => strlen($json),
            'type' => $type,
        ]);

        // Actualiza la marca de último respaldo
        $user->settings()->firstOrCreate([])->update(['last_backup_at' => now()]);

        return $backup;
    }

    /**
     * Restaura un respaldo en la cuenta del usuario.
     *
     * Operación de FUSIÓN (no destructiva): solo crea lo que falta,
     * coincidiendo por claves naturales (cédula, nombre, título).
     * Devuelve conteos de lo creado.
     */
    public function restore(User $user, Backup $backup): array
    {
        if (! Storage::disk('local')->exists($backup->path)) {
            abort(404, 'El archivo del respaldo ya no existe en el servidor.');
        }

        $data = json_decode((string) Storage::disk('local')->get($backup->path), true);

        if (! is_array($data) || ! isset($data['students'])
            || (! isset($data['subjects']) && ! isset($data['periods']))) {
            abort(422, 'El archivo de respaldo no tiene un formato válido.');
        }

        $counts = [
            'subjects' => 0, 'rubrics' => 0,
            'students' => 0, 'enrollments' => 0, 'grades' => 0, 'attendance' => 0,
        ];

        // Acepta respaldos nuevos (subjects) y antiguos (periods -> subjects).
        $subjectGroups = [];
        if (isset($data['subjects'])) {
            $subjectGroups[] = $data['subjects'];
        } else {
            foreach ($data['periods'] as $p) {
                $subjectGroups[] = $p['subjects'] ?? [];
            }
        }

        return DB::transaction(function () use ($user, $data, $counts, $subjectGroups) {
            // --- Materias y rúbricas ---
            foreach ($subjectGroups as $subjects) {
                foreach ($subjects as $s) {
                    $subject = $user->subjects()->firstOrCreate(
                        ['name' => (string) $s['name']],
                        [
                            'code' => $s['code'] ?? null,
                            'max_score' => $s['max_score'] ?? 100,
                            'passing_score' => $s['passing_score'] ?? 60,
                        ]
                    );
                    if ($subject->wasRecentlyCreated) {
                        $counts['subjects']++;
                    }

                    foreach ($s['rubrics'] ?? [] as $r) {
                        $rubric = $subject->rubrics()->firstOrCreate(
                            ['title' => (string) $r['title']],
                            [
                                'type' => $r['type'] ?? 'EXAMEN',
                                'weight_points' => $r['weight_points'] ?? 0,
                            ]
                        );
                        if ($rubric->wasRecentlyCreated) {
                            $counts['rubrics']++;
                        }
                    }
                }
            }

            // Índices para cruzar por nombre (primera coincidencia).
            $subjectsByName = $user->subjects()
                ->get()
                ->groupBy('name')
                ->map(fn ($group) => $group->first());

            $rubricsByTitle = EvaluationRubric::whereHas('subject', fn ($q) => $q->where('user_id', $user->id))
                ->get()
                ->groupBy('title')
                ->map(fn ($group) => $group->first());

            // --- Alumnos, inscripciones, notas y asistencia ---
            foreach ($data['students'] as $st) {
                $student = null;

                if (! empty($st['national_id'])) {
                    $student = $user->students()->where('national_id', $st['national_id'])->first();
                }
                if (! $student && ! empty($st['full_name'])) {
                    $student = $user->students()->where('full_name', $st['full_name'])->first();
                }
                if (! $student) {
                    $student = $user->students()->create([
                        'national_id' => $st['national_id'] ?? null,
                        'full_name' => $st['full_name'],
                        'email' => $st['email'] ?? null,
                        'phone' => $st['phone'] ?? null,
                        'birth_date' => $st['birth_date'] ?? null,
                    ]);
                    $counts['students']++;
                }

                foreach ($st['enrollments'] ?? [] as $e) {
                    $subject = $subjectsByName[$e['subject'] ?? ''] ?? null;
                    if (! $subject) {
                        continue;
                    }

                    $enrollment = StudentEnrollment::firstOrCreate(
                        ['student_id' => $student->id, 'subject_id' => $subject->id],
                        ['status' => $e['status'] ?? 'ACTIVO']
                    );
                    if ($enrollment->wasRecentlyCreated) {
                        $counts['enrollments']++;
                    }
                }

                foreach ($st['grades'] ?? [] as $g) {
                    $rubric = $rubricsByTitle[$g['rubric'] ?? ''] ?? null;
                    if (! $rubric) {
                        continue;
                    }

                    $exists = Grade::where('student_id', $student->id)
                        ->where('rubric_id', $rubric->id)
                        ->exists();

                    if ($exists) {
                        continue; // Las notas existentes se conservan (no se pisan).
                    }

                    Grade::create([
                        'student_id' => $student->id,
                        'rubric_id' => $rubric->id,
                        'score' => $g['score'] ?? 0,
                        'comments' => $g['comments'] ?? null,
                    ]);
                    $counts['grades']++;
                }

                foreach ($st['attendance'] ?? [] as $a) {
                    $subject = $subjectsByName[$a['subject'] ?? ''] ?? null;
                    if (! $subject || empty($a['date'])) {
                        continue;
                    }

                    $session = AttendanceSession::firstOrCreate(
                        ['subject_id' => $subject->id, 'date' => $a['date']]
                    );

                    $record = AttendanceRecord::firstOrCreate(
                        ['session_id' => $session->id, 'student_id' => $student->id],
                        ['status' => $a['status'] ?? 'PRESENTE', 'note' => $a['note'] ?? null]
                    );
                    if ($record->wasRecentlyCreated) {
                        $counts['attendance']++;
                    }
                }
            }

            return $counts;
        });
    }
}
