<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use App\Support\Csv;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LaunchFixesTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithStudents(): User
    {
        $user = User::factory()->create();

        foreach ([
            ['full_name' => 'Ana Pérez', 'national_id' => 'V-11111111'],
            ['full_name' => 'Carlos Gómez', 'national_id' => 'V-22222222'],
            ['full_name' => 'María López', 'national_id' => 'V-33333333'],
        ] as $s) {
            Student::create(['user_id' => $user->id] + $s);
        }

        return $user;
    }

    public function test_student_search_filters_on_server_across_all_pages(): void
    {
        $user = $this->createUserWithStudents();

        // Búsqueda por nombre
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?q=Carlos')
            ->assertOk()
            ->assertJsonCount(1, 'students')
            ->assertJsonPath('students.0.full_name', 'Carlos Gómez')
            ->assertJsonPath('meta.total', 1);

        // Búsqueda por cédula
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?q=22222')
            ->assertOk()
            ->assertJsonCount(1, 'students')
            ->assertJsonPath('meta.total', 1);

        // Sin coincidencias
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?q=inexistente')
            ->assertOk()
            ->assertJsonCount(0, 'students');

        // Query vacía = todo
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?q=')
            ->assertOk()
            ->assertJsonPath('meta.total', 3);
    }

    public function test_student_search_respects_pagination(): void
    {
        $user = User::factory()->create();
        foreach (range(1, 3) as $i) {
            Student::create(['user_id' => $user->id, 'full_name' => "Alumno $i"]);
        }

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?per_page=2&q=Alumno')
            ->assertOk()
            ->assertJsonCount(2, 'students')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2);
    }

    public function test_deleting_student_removes_documents_from_disk(): void
    {
        $user = $this->createUserWithStudents();
        $student = $user->students()->first();

        Storage::disk('local')->put('documents/'.$student->id.'/cert.pdf', 'pdf-bytes');
        $this->assertTrue(Storage::disk('local')->exists('documents/'.$student->id.'/cert.pdf'));

        $this->actingAs($user, 'sanctum')
            ->deleteJson("/api/students/{$student->id}")
            ->assertOk();

        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        $this->assertFalse(Storage::disk('local')->exists('documents/'.$student->id.'/cert.pdf'));
    }

    public function test_csv_injection_values_are_neutralized(): void
    {
        // Fórmulas peligrosas -> prefijo con apóstrofe
        $this->assertSame("'=1+1", Csv::safe('=1+1'));
        $this->assertSame("'+cmd|' /C calc'!A0", Csv::safe("+cmd|' /C calc'!A0"));
        $this->assertSame("'@SUM(A1:A9)", Csv::safe('@SUM(A1:A9)'));
        $this->assertSame("'-2+3", Csv::safe('-2+3'));

        // Valores normales intactos
        $this->assertSame('Ana Pérez', Csv::safe('Ana Pérez'));
        $this->assertSame('V-12345678', Csv::safe('V-12345678'));
        $this->assertSame(45, Csv::safe(45));
        $this->assertSame(45.5, Csv::safe(45.5));
        $this->assertNull(Csv::safe(null));

        // Filas mixtas
        $row = Csv::row(['=hack', 'Ana', 45]);
        $this->assertSame("'=hack", $row[0]);
        $this->assertSame('Ana', $row[1]);
        $this->assertSame(45, $row[2]);
    }

    public function test_attendance_export_sanitizes_formula_names(): void
    {
        $user = User::factory()->create();

        $subject = \App\Models\Subject::create([
            'user_id' => $user->id, 'name' => 'Cálculo', 'code' => 'CAL101',
            'max_score' => 100, 'passing_score' => 60,
        ]);
        $evil = Student::create([
            'user_id' => $user->id,
            'full_name' => '=HYPERLINK("http://evil.com","click")',
            'national_id' => 'V-99999999',
        ]);
        \App\Models\StudentEnrollment::create([
            'student_id' => $evil->id,
            'subject_id' => $subject->id,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->get("/api/subjects/{$subject->id}/attendance/export");

        $response->assertOk();
        $csv = $response->streamedContent();

        $this->assertStringNotContainsString("\n\"=HYPERLINK", $csv);
        $this->assertStringContainsString("'=HYPERLINK", $csv);
    }

    // --- Borrado de cuenta (requisito Play Store) ---

    public function test_account_deletion_requires_correct_password(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/auth/account', ['password' => 'clave-mala'])
            ->assertStatus(422);

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_account_deletion_removes_all_data_and_files(): void
    {
        $user = User::factory()->create();
        $user->createToken('app');

        $subject = \App\Models\Subject::create([
            'user_id' => $user->id, 'name' => 'Cálculo', 'code' => 'CAL101',
            'max_score' => 100, 'passing_score' => 60,
        ]);
        $rubric = \App\Models\EvaluationRubric::create([
            'subject_id' => $subject->id, 'title' => 'Examen', 'type' => 'EXAMEN',
            'weight_points' => 50, 'sort_order' => 1,
        ]);
        $student = Student::create([
            'user_id' => $user->id, 'full_name' => 'Ana', 'national_id' => 'V-1',
        ]);
        \App\Models\StudentEnrollment::create([
            'student_id' => $student->id, 'subject_id' => $subject->id,
        ]);
        \App\Models\Grade::create([
            'student_id' => $student->id, 'rubric_id' => $rubric->id, 'score' => 40,
        ]);
        $user->settings()->create(['weekly_report_enabled' => true]);

        // Archivos en disco: documento del alumno y respaldo del usuario
        Storage::disk('local')->put('documents/'.$student->id.'/cert.pdf', 'x');
        Storage::disk('local')->put('backups/'.$user->id.'/respaldo.json', '{}');

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/auth/account', ['password' => 'password'])
            ->assertOk();

        // Cuenta y datos
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('subjects', ['id' => $subject->id]);
        $this->assertDatabaseMissing('evaluation_rubrics', ['id' => $rubric->id]);
        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        $this->assertDatabaseMissing('student_enrollments', ['subject_id' => $subject->id]);
        $this->assertDatabaseMissing('grades', ['student_id' => $student->id]);
        $this->assertDatabaseMissing('user_settings', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $user->id]);

        // Archivos en disco
        $this->assertFalse(Storage::disk('local')->exists('documents/'.$student->id.'/cert.pdf'));
        $this->assertFalse(Storage::disk('local')->exists('backups/'.$user->id.'/respaldo.json'));
    }

    public function test_unverified_user_can_delete_their_account(): void
    {
        $user = User::factory()->unverified()->create();

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/auth/account', ['password' => 'password'])
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }
}
