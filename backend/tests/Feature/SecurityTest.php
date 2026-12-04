<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\EvaluationRubric;
use App\Models\Grade;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use App\Notifications\VerifyEmailNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    // --- Rate limiting ---

    public function test_login_is_rate_limited(): void
    {
        $user = User::factory()->create(['password' => \Illuminate\Support\Facades\Hash::make('secret-password')]);

        foreach (range(1, 5) as $i) {
            $this->postJson('/api/auth/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertStatus(422);
        }

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_register_is_rate_limited(): void
    {
        foreach (range(1, 3) as $i) {
            $this->postJson('/api/auth/register', [
                'name' => "User $i",
                'email' => "user{$i}@example.com",
                'password' => 'password123',
                'password_confirmation' => 'password123',
            ])->assertStatus(201);
        }

        $this->postJson('/api/auth/register', [
            'name' => 'User 4',
            'email' => 'user4@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(429);
    }

    // --- Headers de seguridad ---

    public function test_security_headers_are_present(): void
    {
        $response = $this->get('/up');

        $response->assertOk();
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('X-Frame-Options', 'DENY');
        $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $this->assertStringContainsString('camera=()', $response->headers->get('Permissions-Policy'));
    }

    // --- Restablecimiento de contraseña ---

    public function test_forgot_password_sends_reset_link(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJsonPath('message', fn ($m) => str_contains($m, 'el correo existe'));

        Notification::assertSentTo($user, ResetPasswordNotification::class);
    }

    public function test_forgot_password_does_not_reveal_unknown_emails(): void
    {
        Notification::fake();

        $this->postJson('/api/auth/forgot-password', ['email' => 'noexiste@example.com'])
            ->assertOk();

        Notification::assertNothingSent();
    }

    public function test_reset_password_works_and_revokes_tokens(): void
    {
        $user = User::factory()->create();
        $user->createToken('app');

        $token = Password::broker()->createToken($user);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'nuevaclave123',
            'password_confirmation' => 'nuevaclave123',
        ])->assertOk();

        $this->assertTrue(
            \Illuminate\Support\Facades\Hash::check('nuevaclave123', $user->fresh()->password)
        );
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_reset_password_rejects_invalid_token(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/auth/reset-password', [
            'token' => 'token-falso',
            'email' => $user->email,
            'password' => 'nuevaclave123',
            'password_confirmation' => 'nuevaclave123',
        ])->assertStatus(422);
    }

    // --- Verificación de correo ---

    public function test_register_sends_verification_notification(): void
    {
        Notification::fake();

        $this->postJson('/api/auth/register', [
            'name' => 'Nuevo',
            'email' => 'nuevo@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        Notification::assertSentTo(User::where('email', 'nuevo@example.com')->first(), VerifyEmailNotification::class);
    }

    public function test_unverified_user_cannot_access_protected_routes(): void
    {
        $user = User::factory()->unverified()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students')
            ->assertStatus(403)
            ->assertJsonPath('code', 'email_not_verified');

        // Pero sí puede consultar su estado y cerrar sesión.
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/auth/me')
            ->assertOk();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/logout')
            ->assertOk();
    }

    public function test_verified_user_can_access_protected_routes(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students')
            ->assertOk();
    }

    public function test_signed_verification_link_marks_email_verified(): void
    {
        $user = User::factory()->unverified()->create();

        $url = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1($user->email),
        ]);

        $response = $this->get($url);

        $response->assertRedirect(config('app.frontend_url').'/login?verified=1');
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_verification_link_rejects_tampered_hash(): void
    {
        $user = User::factory()->unverified()->create();

        $url = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1('otro-correo@example.com'),
        ]);

        $this->get($url)->assertForbidden();
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_resend_verification_works(): void
    {
        Notification::fake();
        $user = User::factory()->unverified()->create();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/auth/resend-verification')
            ->assertOk();

        Notification::assertSentTo($user, VerifyEmailNotification::class);
    }

    // --- Paginación ---

    public function test_students_are_paginated(): void
    {
        $user = User::factory()->create();
        foreach (range(1, 20) as $i) {
            Student::create([
                'user_id' => $user->id,
                'full_name' => "Alumno $i",
                'national_id' => "V-1000000$i",
            ]);
        }

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?page=1')
            ->assertOk()
            ->assertJsonCount(15, 'students')
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.total', 20);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/students?page=2')
            ->assertOk()
            ->assertJsonCount(5, 'students')
            ->assertJsonPath('meta.current_page', 2);
    }

    public function test_subjects_are_listed_for_the_owner(): void
    {
        $user = User::factory()->create();
        foreach (range(1, 3) as $i) {
            Subject::create([
                'user_id' => $user->id,
                'name' => "Materia $i",
                'max_score' => 100,
                'passing_score' => 60,
            ]);
        }

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/subjects')
            ->assertOk()
            ->assertJsonCount(3, 'subjects');
    }

    // --- Restauración de respaldos ---

    public function test_backup_can_be_restored(): void
    {
        // El usuario restaura SU respaldo (con datos) en su cuenta vacía.
        $target = User::factory()->create();

        $backup = $target->backups()->create([
            'filename' => 'test.json',
            'path' => 'backups/'.$target->id.'/test.json',
            'size' => 100,
            'type' => 'manual',
        ]);

        \Illuminate\Support\Facades\Storage::disk('local')->put(
            $backup->path,
            json_encode($this->sampleBackupPayload())
        );

        $this->actingAs($target, 'sanctum')
            ->postJson("/api/backups/{$backup->id}/restore")
            ->assertOk()
            ->assertJsonPath('restored.subjects', 1)
            ->assertJsonPath('restored.rubrics', 1)
            ->assertJsonPath('restored.students', 1)
            ->assertJsonPath('restored.enrollments', 1)
            ->assertJsonPath('restored.grades', 1)
            ->assertJsonPath('restored.attendance', 1);

        $this->assertDatabaseHas('students', ['user_id' => $target->id, 'full_name' => 'Ana Pérez']);
        $this->assertDatabaseHas('grades', ['score' => 45]);
    }

    public function test_restore_is_idempotent(): void
    {
        $source = $this->createTeacherWithData();
        $payload = $this->sampleBackupPayload();

        $backup = $source->backups()->create([
            'filename' => 'test.json',
            'path' => 'backups/'.$source->id.'/test.json',
            'size' => 100,
            'type' => 'manual',
        ]);
        \Illuminate\Support\Facades\Storage::disk('local')->put($backup->path, json_encode($payload));

        // Restaurar dos veces no duplica nada.
        $this->actingAs($source, 'sanctum')->postJson("/api/backups/{$backup->id}/restore")->assertOk();
        $this->actingAs($source, 'sanctum')->postJson("/api/backups/{$backup->id}/restore")->assertOk();

        $this->assertSame(1, Subject::where('name', 'Matemáticas')->count());
        $this->assertSame(1, Student::where('full_name', 'Ana Pérez')->count());
        $this->assertSame(1, Grade::count());
    }

    public function test_restore_rejects_foreign_backup(): void
    {
        $owner = User::factory()->create();
        $backup = $owner->backups()->create([
            'filename' => 'x.json',
            'path' => 'backups/'.$owner->id.'/x.json',
            'size' => 1,
            'type' => 'manual',
        ]);
        \Illuminate\Support\Facades\Storage::disk('local')->put($backup->path, '{}');

        $intruder = User::factory()->create();

        $this->actingAs($intruder, 'sanctum')
            ->postJson("/api/backups/{$backup->id}/restore")
            ->assertStatus(403);
    }

    // --- Helpers ---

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

        return $user;
    }

    private function sampleBackupPayload(): array
    {
        return [
            'meta' => ['app' => 'Mr.Prof', 'version' => 2],
            'periods' => [
                [
                    'name' => '2026-II',
                    'year' => 2026,
                    'period_type' => 'SEMESTRE',
                    'status' => 'ACTIVO',
                    'subjects' => [
                        [
                            'name' => 'Matemáticas',
                            'code' => 'MAT101',
                            'max_score' => 100,
                            'passing_score' => 60,
                            'rubrics' => [
                                ['title' => 'Examen 1', 'type' => 'EXAMEN', 'weight_points' => 50],
                            ],
                        ],
                    ],
                ],
            ],
            'students' => [
                [
                    'national_id' => 'V-12345678',
                    'full_name' => 'Ana Pérez',
                    'email' => null,
                    'phone' => null,
                    'birth_date' => null,
                    'enrollments' => [
                        ['subject' => 'Matemáticas', 'status' => 'ACTIVO'],
                    ],
                    'grades' => [
                        ['rubric' => 'Examen 1', 'score' => 45, 'comments' => null],
                    ],
                    'documents' => [],
                    'attendance' => [
                        ['date' => '2026-11-20', 'subject' => 'Matemáticas', 'status' => 'AUSENTE', 'note' => null],
                    ],
                ],
            ],
        ];
    }
}
