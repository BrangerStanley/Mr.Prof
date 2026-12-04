<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Grade;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GradeController extends Controller
{
    use EnsuresOwnership;

    // Devuelve la matriz completa: alumnos + rúbricas + notas
    public function matrix(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $subject->load(['rubrics', 'enrollments.student']);

        $students = $subject->enrollments->map(fn ($e) => $e->student)->filter();
        $rubrics = $subject->rubrics;
        $maxScore = (float) $subject->max_score;

        $grades = Grade::whereIn('student_id', $students->pluck('id'))
            ->whereIn('rubric_id', $rubrics->pluck('id'))
            ->get()
            ->groupBy('student_id');

        $matrix = $students->map(function ($student) use ($grades, $rubrics, $maxScore) {
            $studentGrades = $grades->get($student->id, collect());
            $total = 0;

            $scores = $rubrics->mapWithKeys(function ($rubric) use ($studentGrades, &$total) {
                $grade = $studentGrades->firstWhere('rubric_id', $rubric->id);
                $score = $grade ? (float) $grade->score : 0;
                $total += $score;

                return [$rubric->id => $score];
            });

            $percentage = $maxScore > 0 ? round(($total / $maxScore) * 100, 2) : 0;

            return [
                'id' => $student->id,
                'national_id' => $student->national_id,
                'full_name' => $student->full_name,
                'email' => $student->email,
                'phone' => $student->phone,
                'scores' => $scores,
                'total' => round($total, 2),
                'percentage' => $percentage,
            ];
        });

        return response()->json([
            'subject' => $subject->only(['id', 'name', 'code', 'max_score', 'passing_score']),
            'rubrics' => $rubrics,
            'rows' => $matrix,
        ]);
    }

    // Autoguardado silencioso de UNA celda
    public function saveCell(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'student_id' => 'required|uuid',
            'rubric_id' => 'required|uuid',
            'score' => 'required|numeric|min:0',
            'comments' => 'nullable|string|max:2000',
        ]);

        // Validar que la rúbrica pertenezca a esta materia
        $rubric = $subject->rubrics()->whereKey($data['rubric_id'])->first();
        abort_unless($rubric, 422, 'La rúbrica no pertenece a esta materia.');

        // El alumno DEBE estar inscrito en esta materia y ser del docente.
        $this->assertEnrolled($subject, $data['student_id']);

        // Tope: la nota no puede exceder los puntos de la rúbrica.
        if ($data['score'] > (float) $rubric->weight_points) {
            abort(422, 'La nota excede los puntos disponibles de la rúbrica.');
        }

        $attributes = ['score' => $data['score']];
        if (array_key_exists('comments', $data)) {
            $attributes['comments'] = $data['comments'];
        }

        $grade = Grade::updateOrCreate(
            ['student_id' => $data['student_id'], 'rubric_id' => $data['rubric_id']],
            $attributes
        );

        // Recalcular total del alumno en esta materia
        $total = Grade::where('student_id', $data['student_id'])
            ->whereIn('rubric_id', $subject->rubrics()->pluck('id'))
            ->sum('score');

        return response()->json([
            'grade' => $grade,
            'total' => round($total, 2),
            'saved_at' => now()->toIso8601String(),
        ]);
    }

    // Guardado en lote (cuando se pega un rango de celdas o al salir de la página)
    public function saveBatch(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'cells' => 'required|array|min:1|max:500',
            'cells.*.student_id' => 'required|uuid',
            'cells.*.rubric_id' => 'required|uuid',
            'cells.*.score' => 'required|numeric|min:0',
            'cells.*.comments' => 'nullable|string|max:2000',
        ]);

        $rubrics = $subject->rubrics()->get()->keyBy('id');
        $enrolledIds = $subject->enrollments()->pluck('student_id')->all();

        DB::transaction(function () use ($data, $rubrics, $enrolledIds) {
            foreach ($data['cells'] as $cell) {
                $rubric = $rubrics->get($cell['rubric_id']);
                if (! $rubric) {
                    continue;
                }
                if (! in_array($cell['student_id'], $enrolledIds, true)) {
                    abort(422, 'Uno o más alumnos no están inscritos en esta materia.');
                }
                if ($cell['score'] > (float) $rubric->weight_points) {
                    abort(422, 'Una nota excede los puntos disponibles de la rúbrica.');
                }
                $attributes = ['score' => $cell['score']];
                if (array_key_exists('comments', $cell)) {
                    $attributes['comments'] = $cell['comments'];
                }

                Grade::updateOrCreate(
                    ['student_id' => $cell['student_id'], 'rubric_id' => $cell['rubric_id']],
                    $attributes
                );
            }
        });

        return response()->json([
            'message' => 'Notas guardadas.',
            'saved_at' => now()->toIso8601String(),
        ]);
    }

    private function assertEnrolled(Subject $subject, string $studentId): void
    {
        $enrolled = $subject->enrollments()->where('student_id', $studentId)->exists();
        abort_unless($enrolled, 422, 'El alumno no está inscrito en esta materia.');
    }
}
