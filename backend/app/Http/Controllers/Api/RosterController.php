<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RosterController extends Controller
{
    use EnsuresOwnership;

    // Alumnos inscritos en la materia
    public function index(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $students = $subject->enrollments()
            ->with('student')
            ->get()
            ->map(fn ($e) => [
                'enrollment_id' => $e->id,
                'id' => $e->student->id,
                'national_id' => $e->student->national_id,
                'full_name' => $e->student->full_name,
                'status' => $e->status,
            ]);

        return response()->json(['students' => $students]);
    }

    // Inscribe un alumno existente o crea uno nuevo y lo inscribe
    public function store(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $data = $request->validate([
            'student_id' => 'nullable|uuid|exists:students,id',
            'full_name' => 'required_without:student_id|string|max:255',
            'national_id' => 'nullable|string|max:20',
        ]);

        if (! empty($data['student_id'])) {
            $student = $request->user()->students()->findOrFail($data['student_id']);
        } else {
            $student = $this->findOrCreateStudent(
                $request->user()->id,
                $data['full_name'],
                $data['national_id'] ?? null
            );
        }

        $enrollment = StudentEnrollment::firstOrCreate([
            'student_id' => $student->id,
            'subject_id' => $subject->id,
        ]);

        return response()->json(['enrollment' => $enrollment, 'student' => $student], 201);
    }

    public function destroy(Request $request, Subject $subject, Student $student): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);
        // El alumno también debe pertenecer al docente.
        $this->ensureOwnsStudent($request, $student);

        StudentEnrollment::where('student_id', $student->id)
            ->where('subject_id', $subject->id)
            ->delete();

        return response()->json(['message' => 'Alumno removido de la materia.']);
    }

    // Importa una lista CSV (crea alumnos si no existen y los inscribe)
    public function import(Request $request, Subject $subject): JsonResponse
    {
        $this->ensureOwnsSubject($request, $subject);

        $request->validate([
            'file' => 'required|file|mimes:csv,txt|max:2048',
        ]);

        $handle = fopen($request->file('file')->getRealPath(), 'r');
        if (! $handle) {
            return response()->json(['message' => 'No se pudo leer el archivo.'], 422);
        }

        // Detectar delimitador en la primera línea
        $firstLine = fgets($handle);
        rewind($handle);
        $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';

        $rows = [];
        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rows[] = $row;
        }
        fclose($handle);

        if (empty($rows)) {
            return response()->json(['message' => 'El archivo está vacío.'], 422);
        }

        // Detectar columnas por encabezado
        $nameIdx = 0;
        $cedulaIdx = 1;
        $header = array_map(fn ($c) => $this->normalize((string) $c), $rows[0]);
        $isHeader = false;
        foreach ($header as $i => $h) {
            if (in_array($h, ['full_name', 'nombre', 'name', 'estudiante', 'alumno'], true)) {
                $nameIdx = $i;
                $isHeader = true;
            }
            if (in_array($h, ['national_id', 'cedula', 'ci', 'id', 'identificacion'], true)) {
                $cedulaIdx = $i;
                $isHeader = true;
            }
        }
        if ($isHeader) {
            array_shift($rows);
        }

        $created = 0;
        $enrolled = 0;
        $skipped = 0;

        // Dedupe DENTRO del propio archivo (evita duplicados por re-importación
        // cuando no hay cédula que permita identificar al alumno).
        $seenInFile = [];

        foreach ($rows as $row) {
            $name = trim((string) ($row[$nameIdx] ?? ''));
            $cedula = trim((string) ($row[$cedulaIdx] ?? ''));
            if ($name === '') {
                $skipped++;
                continue;
            }

            $dedupeKey = $cedula !== ''
                ? 'id:' . $this->normalize($cedula)
                : 'name:' . $this->normalize($name);

            if (isset($seenInFile[$dedupeKey])) {
                $skipped++;
                continue;
            }
            $seenInFile[$dedupeKey] = true;

            $student = $this->findOrCreateStudent($request->user()->id, $name, $cedula ?: null, $created);
            $enrollment = StudentEnrollment::firstOrCreate([
                'student_id' => $student->id,
                'subject_id' => $subject->id,
            ]);
            if ($enrollment->wasRecentlyCreated) {
                $enrolled++;
            }
        }

        return response()->json([
            'message' => 'Importación completada.',
            'created' => $created,
            'enrolled' => $enrolled,
            'skipped' => $skipped,
        ]);
    }

    private function findOrCreateStudent(string $userId, string $name, ?string $cedula, &$createdCounter = null): Student
    {
        if ($cedula) {
            $student = Student::where('user_id', $userId)->where('national_id', $cedula)->first();
            if ($student) {
                return $student;
            }
        }

        // Sin cédula: evitar duplicados por nombre normalizado del mismo docente.
        $student = Student::where('user_id', $userId)
            ->whereNull('national_id')
            ->get()
            ->first(fn ($s) => $this->normalize($s->full_name) === $this->normalize($name));

        if ($student) {
            return $student;
        }

        $student = Student::create([
            'user_id' => $userId,
            'full_name' => $name,
            'national_id' => $cedula,
        ]);

        if ($createdCounter !== null) {
            $createdCounter++;
        }

        return $student;
    }

    private function normalize(string $value): string
    {
        $value = mb_strtolower(trim($value));
        $accents = ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ñ' => 'n'];
        return strtr($value, $accents);
    }
}
