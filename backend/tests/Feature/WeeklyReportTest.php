<?php

namespace Tests\Feature;

use App\Mail\WeeklyReportMail;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Document;
use App\Models\EvaluationRubric;
use App\Models\Grade;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class WeeklyReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->user = $this->createTeacherWithData();
    }

    private function createTeacherWithData(): User
    {
        $user = User::factory()->create();

        $subject = Subject::create([
            'user_id' => $user->id,
            'name' => 'Matemáticas',
            'code' => 'MAT101',
            'max_score' => 100,
            'passing_score' => 60,
        ]);

        $rubric = EvaluationRubric::create([
            'subject_id' => $subject->id,
            'title' => 'Examen 1',
            'type' => 'EXAMEN',
            'weight_points' => 50,
            'sort_order' => 1,
        ]);

        $student = Student::create([
            'user_id' => $user->id,
            'full_name' => 'Ana Pérez',
            'national_id' => 'V-12345678',
        ]);

        StudentEnrollment::create([
            'student_id' => $student->id,
            'subject_id' => $subject->id,
        ]);

        Grade::create([
            'student_id' => $student->id,
            'rubric_id' => $rubric->id,
            'score' => 45,
        ]);

        $session = AttendanceSession::create([
            'subject_id' => $subject->id,
            'date' => '2026-11-20',
        ]);

        AttendanceRecord::create([
            'session_id' => $session->id,
            'student_id' => $student->id,
            'status' => 'AUSENTE',
        ]);

        // Documento que NUNCA debe aparecer en el reporte.
        Document::create([
            'student_id' => $student->id,
            'title' => 'Certificado medico secreto',
            'category' => 'MEDICO',
            'file_path' => 'documents/x/secret.pdf',
            'uploaded_by' => $user->id,
        ]);

        return $user;
    }

    private function enableReport(?string $email = null): void
    {
        $this->user->settings()->firstOrCreate([])->update([
            'weekly_report_enabled' => true,
            'report_email' => $email,
        ]);
    }

    // --- Comando programado ---

    public function test_command_sends_weekly_report_once_per_week(): void
    {
        $this->enableReport();

        $this->artisan('reports:email-weekly')->assertSuccessful();
        Mail::assertQueued(WeeklyReportMail::class, 1);

        // Segunda ejecución en la misma semana: no reenvía.
        $this->artisan('reports:email-weekly')->assertSuccessful();
        Mail::assertQueued(WeeklyReportMail::class, 1);

        // Con --force sí reenvía.
        $this->artisan('reports:email-weekly --force')->assertSuccessful();
        Mail::assertQueued(WeeklyReportMail::class, 2);
    }

    public function test_command_skips_disabled_users(): void
    {
        // Sin activar (default false)
        $this->artisan('reports:email-weekly')->assertSuccessful();
        Mail::assertNothingQueued();
    }

    public function test_command_skips_users_without_data(): void
    {
        $empty = User::factory()->create();
        $empty->settings()->create(['weekly_report_enabled' => true]);

        $this->artisan('reports:email-weekly')->assertSuccessful();
        Mail::assertNothingQueued();
    }

    public function test_last_report_at_is_updated_after_send(): void
    {
        $this->enableReport();

        $this->artisan('reports:email-weekly');

        $this->assertNotNull($this->user->fresh()->settings->last_report_at);
    }

    // --- Contenido del correo ---

    public function test_mail_contains_csv_and_pdf_with_grades_and_attendance(): void
    {
        $this->enableReport();

        $this->artisan('reports:email-weekly');

        Mail::assertQueued(WeeklyReportMail::class, function (WeeklyReportMail $mail) {
            // Asunto con la semana
            $this->assertStringContainsString('Reporte semanal', $mail->envelope()->subject);

            // Destino por defecto: email de la cuenta
            $this->assertEquals($this->user->email, $mail->envelope()->to[0]->address);

            // Dos adjuntos: CSV y PDF
            $names = array_map(fn ($a) => $a->as, $mail->attachments());
            $this->assertCount(2, $names);
            $this->assertStringEndsWith('.csv', $names[0]);
            $this->assertStringEndsWith('.pdf', $names[1]);

            // CSV: notas y asistencia con cédula
            $csv = $mail->csvData;
            $this->assertStringContainsString('REPORTE SEMANAL DE NOTAS', $csv);
            $this->assertStringContainsString('REPORTE SEMANAL DE ASISTENCIA', $csv);
            $this->assertStringContainsString('V-12345678', $csv);
            $this->assertStringContainsString('Ana Pérez', $csv);
            $this->assertStringContainsString('Examen 1', $csv);
            $this->assertStringContainsString(';45;45;Reprobado', $csv);
            $this->assertStringContainsString('Ausentes', $csv);
            $this->assertStringContainsString(';0;1;0;0;1;1;0', $csv);

            // Nunca documentos ni datos médicos
            $this->assertStringNotContainsString('Certificado medico secreto', $csv);
            $this->assertStringNotContainsString('MEDICO', $csv);

            // PDF generado
            $this->assertStringStartsWith('%PDF', $mail->pdfData);

            return true;
        });
    }

    public function test_report_email_override_is_used(): void
    {
        $this->enableReport('respaldo@ejemplo.com');

        $this->artisan('reports:email-weekly');

        Mail::assertQueued(WeeklyReportMail::class, function (WeeklyReportMail $mail) {
            $this->assertEquals('respaldo@ejemplo.com', $mail->envelope()->to[0]->address);
            return true;
        });
    }

    // --- Endpoints ---

    public function test_update_report_settings(): void
    {
        $this->actingAs($this->user, 'sanctum')
            ->patchJson('/api/reports/settings', [
                'weekly_report_enabled' => true,
                'report_email' => 'nuevo@ejemplo.com',
            ])
            ->assertOk()
            ->assertJsonPath('settings.weekly_report_enabled', true)
            ->assertJsonPath('settings.report_email', 'nuevo@ejemplo.com');
    }

    public function test_update_report_settings_rejects_invalid_email(): void
    {
        $this->actingAs($this->user, 'sanctum')
            ->patchJson('/api/reports/settings', [
                'weekly_report_enabled' => true,
                'report_email' => 'no-es-email',
            ])
            ->assertStatus(422);
    }

    public function test_send_now_sends_report(): void
    {
        $this->actingAs($this->user, 'sanctum')
            ->postJson('/api/reports/weekly/send')
            ->assertOk();

        Mail::assertQueued(WeeklyReportMail::class, 1);
        $this->assertNotNull($this->user->fresh()->settings->last_report_at);
    }

    public function test_send_now_returns_422_without_data(): void
    {
        $empty = User::factory()->create();

        $this->actingAs($empty, 'sanctum')
            ->postJson('/api/reports/weekly/send')
            ->assertStatus(422);

        Mail::assertNothingQueued();
    }

    public function test_send_now_is_rate_limited(): void
    {
        $empty = User::factory()->create();

        // El límite es 5/hora; el 6º intento debe ser 429.
        foreach (range(1, 5) as $i) {
            $this->actingAs($empty, 'sanctum')
                ->postJson('/api/reports/weekly/send')
                ->assertStatus(422);
        }

        $this->actingAs($empty, 'sanctum')
            ->postJson('/api/reports/weekly/send')
            ->assertStatus(429);
    }
}
