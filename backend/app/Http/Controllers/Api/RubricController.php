<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\EvaluationRubric;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RubricController extends Controller
{
    use EnsuresOwnership;

    public function store(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'title' => 'required|string|max:255',
            'type' => 'required|in:EXAMEN,TAREA,PROYECTO,PARTICIPACION',
            'weight_points' => 'required|numeric|min:0.01|max:1000',
        ]);

        // La suma de rúbricas no puede exceder el puntaje máximo de la materia.
        $currentTotal = (float) $subject->rubrics()->sum('weight_points');
        if ($currentTotal + $data['weight_points'] > (float) $subject->max_score) {
            abort(
                422,
                'La suma de rúbricas (' . round($currentTotal + $data['weight_points'], 2)
                . ') excede el puntaje máximo de la materia (' . $subject->max_score . ').'
            );
        }

        $lastOrder = $subject->rubrics()->max('sort_order') ?? 0;
        $data['sort_order'] = $lastOrder + 1;

        $rubric = $subject->rubrics()->create($data);

        return response()->json(['rubric' => $rubric], 201);
    }

    public function update(Request $request, EvaluationRubric $rubric): JsonResponse
    {
        $this->ensureOwnsRubric($request, $rubric);

        $data = $request->validate([
            'title' => 'sometimes|string|max:255',
            'type' => 'sometimes|in:EXAMEN,TAREA,PROYECTO,PARTICIPACION',
            'weight_points' => 'sometimes|numeric|min:0.01|max:1000',
            'sort_order' => 'sometimes|integer|min:0',
        ]);

        if (array_key_exists('weight_points', $data)) {
            $othersTotal = (float) $rubric->subject->rubrics()->whereKeyNot($rubric->id)->sum('weight_points');
            if ($othersTotal + $data['weight_points'] > (float) $rubric->subject->max_score) {
                abort(
                    422,
                    'La suma de rúbricas (' . round($othersTotal + $data['weight_points'], 2)
                    . ') excede el puntaje máximo de la materia (' . $rubric->subject->max_score . ').'
                );
            }
        }

        $rubric->update($data);

        return response()->json(['rubric' => $rubric]);
    }

    public function reorder(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'required|uuid',
        ]);

        $owned = $subject->rubrics()->pluck('id')->all();
        $ordered = array_values(array_intersect($data['ids'], $owned));

        abort_if(
            count($ordered) !== count($owned),
            422,
            'La lista de evaluaciones no coincide con las de la materia.'
        );

        DB::transaction(function () use ($ordered) {
            foreach ($ordered as $index => $rubricId) {
                EvaluationRubric::whereKey($rubricId)->update(['sort_order' => $index + 1]);
            }
        });

        return response()->json(['message' => 'Orden actualizado.']);
    }

    public function destroy(Request $request, EvaluationRubric $rubric): JsonResponse
    {
        $this->ensureOwnsRubric($request, $rubric);
        $rubric->delete();

        return response()->json(['message' => 'Rúbrica eliminada.']);
    }
}
