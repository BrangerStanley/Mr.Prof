<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SubjectController extends Controller
{
    use EnsuresOwnership;

    public function index(Request $request): JsonResponse
    {
        $subjects = $request->user()->subjects()
            ->withCount('enrollments')
            ->with('rubrics')
            ->latest()
            ->get();

        return response()->json(['subjects' => $subjects]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:50',
            'max_score' => 'required|numeric|min:1|max:1000',
            'passing_score' => 'required|numeric|min:0|max:1000',
        ]);

        $subject = $request->user()->subjects()->create($data);

        return response()->json(['subject' => $subject], 201);
    }

    public function show(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $subject->load(['rubrics', 'enrollments.student']);

        return response()->json(['subject' => $subject]);
    }

    public function update(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'code' => 'nullable|string|max:50',
            'max_score' => 'sometimes|numeric|min:1|max:1000',
            'passing_score' => 'sometimes|numeric|min:0|max:1000',
        ]);

        $maxScore = (float) ($data['max_score'] ?? $subject->max_score);
        $passingScore = (float) ($data['passing_score'] ?? $subject->passing_score);

        if ($passingScore > $maxScore) {
            abort(422, 'El puntaje de aprobación no puede superar el puntaje máximo.');
        }

        $rubricsTotal = (float) $subject->rubrics()->sum('weight_points');
        if ($maxScore < $rubricsTotal) {
            abort(
                422,
                'El puntaje máximo (' . round($maxScore, 2) . ') no puede ser menor que la suma de las evaluaciones ('
                . round($rubricsTotal, 2) . ').'
            );
        }

        $subject->update($data);

        return response()->json(['subject' => $subject]);
    }

    public function destroy(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);
        $subject->delete();

        return response()->json(['message' => 'Materia eliminada.']);
    }
}
