<?php

namespace Tests\Feature;

use App\Models\AttendanceSession;
use App\Models\Document;
use App\Models\EvaluationRubric;
use App\Models\Grade;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AuthorizationTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private User $intruder;
    private Subject $subject;
    private Student $student;
    private EvaluationRubric $rubric;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create();
        $this->intruder = User::factory()->create();

        $this->subject = Subject::create([
            'user_id' => $this->owner->id,
            'name' => 'Matemáticas',
            'max_score' => 100,
            'passing_score' => 60,
        ]);

        $this->student = Student::create([
            'user_id' => $this->owner->id,
            'full_name' => 'Ana Pérez',
            'national_id' => 'V-12345678',
        ]);

        StudentEnrollment::create([
            'student_id' => $this->student->id,
            'subject_id' => $this->subject->id,
        ]);

        $this->rubric = EvaluationRubric::create([
            'subject_id' => $this->subject->id,
            'title' => 'Examen 1',
            'type' => 'EXAMEN',
            'weight_points' => 40,
            'sort_order' => 1,
        ]);
    }

    // --- Acceso a datos ajenos (IDOR) ---

    public function test_intruder_cannot_read_subject_matrix(): void
    {
        $this->actingAs($this->intruder, 'sanctum')
            ->getJson("/api/subjects/{$this->subject->id}/matrix")
            ->assertForbidden();
    }

    public function test_intruder_cannot_save_grade_in_foreign_subject(): void
    {
        $this->actingAs($this->intruder, 'sanctum')
            ->postJson("/api/subjects/{$this->subject->id}/grades/cell", [
                'student_id' => $this->student->id,
                'rubric_id' => $this->rubric->id,
                'score' => 10,
            ])
            ->assertForbidden();
    }

    public function test_intruder_cannot_download_foreign_document(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documents/x/file.pdf', 'secreto');

        $document = Document::create([
            'student_id' => $this->student->id,
            'title' => 'Cédula',
            'category' => 'IDENTIFICACION',
            'file_path' => 'documents/x/file.pdf',
            'uploaded_by' => $this->owner->id,
        ]);

        $this->actingAs($this->intruder, 'sanctum')
            ->getJson("/api/documents/{$document->id}/download")
            ->assertForbidden();
    }

    public function test_owner_can_download_own_document(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('documents/x/file.pdf', 'secreto');

        $document = Document::create([
            'student_id' => $this->student->id,
            'title' => 'Cédula',
            'category' => 'IDENTIFICACION',
            'file_path' => 'documents/x/file.pdf',
            'uploaded_by' => $this->owner->id,
        ]);

        $this->actingAs($this->owner, 'sanctum')
            ->get("/api/documents/{$document->id}/download")
            ->assertOk();
    }

    public function test_intruder_cannot_enroll_own_student_into_foreign_subject(): void
    {
        $intruderStudent = Student::create([
            'user_id' => $this->intruder->id,
            'full_name' => 'Alumno Intruso',
        ]);

        $this->actingAs($this->intruder, 'sanctum')
            ->postJson("/api/students/{$intruderStudent->id}/enroll", [
                'subject_id' => $this->subject->id,
            ])
            ->assertForbidden();
    }

    public function test_intruder_cannot_read_foreign_student(): void
    {
        $this->actingAs($this->intruder, 'sanctum')
            ->getJson("/api/students/{$this->student->id}")
            ->assertForbidden();
    }

    public function test_owner_can_enroll_own_student_into_own_subject(): void
    {
        $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/students/{$this->student->id}/enroll", [
                'subject_id' => $this->subject->id,
            ])
            ->assertCreated();
    }

    // --- Integridad de notas ---

    public function test_grade_cannot_exceed_rubric_weight(): void
    {
        $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/subjects/{$this->subject->id}/grades/cell", [
                'student_id' => $this->student->id,
                'rubric_id' => $this->rubric->id,
                'score' => 999,
            ])
            ->assertStatus(422);
    }

    public function test_grade_for_unenrolled_student_is_rejected(): void
    {
        $orphan = Student::create([
            'user_id' => $this->owner->id,
            'full_name' => 'No Inscrito',
        ]);

        $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/subjects/{$this->subject->id}/grades/cell", [
                'student_id' => $orphan->id,
                'rubric_id' => $this->rubric->id,
                'score' => 10,
            ])
            ->assertStatus(422);
    }

    public function test_grade_for_foreign_rubric_is_rejected(): void
    {
        $foreignSubject = Subject::create([
            'user_id' => $this->intruder->id,
            'name' => 'Ajena',
            'max_score' => 100,
            'passing_score' => 60,
        ]);
        $foreignRubric = EvaluationRubric::create([
            'subject_id' => $foreignSubject->id,
            'title' => 'Ajena',
            'weight_points' => 50,
        ]);

        $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/subjects/{$this->subject->id}/grades/cell", [
                'student_id' => $this->student->id,
                'rubric_id' => $foreignRubric->id,
                'score' => 10,
            ])
            ->assertStatus(422);
    }

    // --- Cálculo unificado de notas ---

    public function test_matrix_total_matches_student_average(): void
    {
        Grade::create([
            'student_id' => $this->student->id,
            'rubric_id' => $this->rubric->id,
            'score' => 35,
        ]);

        $matrix = $this->actingAs($this->owner, 'sanctum')
            ->getJson("/api/subjects/{$this->subject->id}/matrix")
            ->assertOk()
            ->json();

        $this->assertEquals(35.0, $matrix['rows'][0]['total']);

        // El expediente debe reportar el mismo total (puntos absolutos),
        // promediado entre las materias del alumno.
        $student = $this->actingAs($this->owner, 'sanctum')
            ->getJson("/api/students/{$this->student->id}")
            ->assertOk()
            ->json()['student'];

        $this->assertEquals(35.0, $student['final_average']);
    }

    // --- Suma de rúbricas ---

    public function test_rubric_sum_cannot_exceed_max_score(): void
    {
        // Ya hay 40 pts; max_score = 100. Intentar agregar 70 → 110 > 100.
        $this->actingAs($this->owner, 'sanctum')
            ->postJson("/api/subjects/{$this->subject->id}/rubrics", [
                'title' => 'Demasiado',
                'type' => 'TAREA',
                'weight_points' => 70,
            ])
            ->assertStatus(422);
    }

    // --- Asistencia ---

    public function test_attendance_export_does_not_assume_present(): void
    {
        $session = AttendanceSession::create([
            'subject_id' => $this->subject->id,
            'date' => '2026-03-01',
        ]);
        // Sin AttendanceRecord para el alumno (registro faltante).

        $response = $this->actingAs($this->owner, 'sanctum')
            ->get("/api/subjects/{$this->subject->id}/attendance/export");

        $response->assertOk();
        $csv = $response->streamedContent();

        $this->assertStringContainsString('SIN REGISTRO', $csv);
        $this->assertStringNotContainsString(',PRESENTE', $csv);
    }
}
