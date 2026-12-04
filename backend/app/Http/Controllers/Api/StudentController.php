<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\StudentEnrollment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StudentController extends Controller
{
    use EnsuresOwnership;

    // Lista de alumnos del docente (expedientes, paginado + búsqueda)
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max($request->integer('per_page', 15), 1), 100);
        $q = trim((string) $request->query('q', ''));

        $students = $request->user()->students()
            ->when($q !== '', function ($query) use ($q) {
                $like = '%'.$q.'%';
                $query->where(fn ($w) => $w->where('full_name', 'like', $like)
                    ->orWhere('national_id', 'like', $like));
            })
            ->withCount('documents')
            ->with('enrollments.subject')
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        return response()->json([
            'students' => $students->items(),
            'meta' => [
                'current_page' => $students->currentPage(),
                'last_page' => $students->lastPage(),
                'per_page' => $students->perPage(),
                'total' => $students->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'national_id' => 'nullable|string|max:20|unique:students,national_id',
            'full_name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:30',
            'birth_date' => 'nullable|date',
        ]);

        $student = $request->user()->students()->create($data);

        return response()->json(['student' => $student], 201);
    }

    public function show(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $student->load([
            'enrollments.subject.rubrics',
            'documents' => fn ($q) => $q->latest(),
            'grades.rubric.subject',
        ]);

        // Promedio general: media de los TOTALES por materia (puntos absolutos).
        // Debe coincidir con la columna "Total" de la matriz.
        $totalsBySubject = $student->grades->groupBy(fn ($g) => $g->rubric?->subject_id)
            ->map(fn ($grades) => $grades->sum('score'));

        $student->final_average = $totalsBySubject->isNotEmpty()
            ? round($totalsBySubject->avg(), 2)
            : 0;

        return response()->json(['student' => $student]);
    }

    public function update(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $data = $request->validate([
            'national_id' => 'nullable|string|max:20|unique:students,national_id,' . $student->id,
            'full_name' => 'sometimes|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:30',
            'birth_date' => 'nullable|date',
        ]);

        $student->update($data);

        return response()->json(['student' => $student]);
    }

    public function destroy(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        // Los documentos (filas) caen en cascada; los archivos en disco no.
        $documentsPath = 'documents/'.$student->id;
        if (Storage::disk('local')->exists($documentsPath)) {
            Storage::disk('local')->deleteDirectory($documentsPath);
        }

        $student->delete();

        return response()->json(['message' => 'Alumno eliminado.']);
    }

    // Inscribir alumno en una materia
    public function enroll(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $data = $request->validate(['subject_id' => 'required|uuid']);

        // La materia DEBE pertenecer al docente autenticado (evita
        // inscribir alumnos propios en materias ajenas).
        $subject = $this->findOwnedSubject($request, $data['subject_id']);

        $enrollment = StudentEnrollment::firstOrCreate([
            'student_id' => $student->id,
            'subject_id' => $subject->id,
        ]);

        return response()->json(['enrollment' => $enrollment], 201);
    }

    public function unenroll(Request $request, Student $student, StudentEnrollment $enrollment): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);
        abort_if($enrollment->student_id !== $student->id, 404);

        $enrollment->delete();

        return response()->json(['message' => 'Inscripción removida.']);
    }
}
