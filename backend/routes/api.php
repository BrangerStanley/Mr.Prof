<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BackupController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\GradeController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\RosterController;
use App\Http\Controllers\Api\RubricController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\SubjectController;
use App\Http\Middleware\EnsureVerified;
use Illuminate\Support\Facades\Route;

// --- Públicas ---
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])
    ->middleware('throttle:forgot-password');
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])
    ->middleware('throttle:forgot-password');
// Enlace firmado del correo de verificación (lo abre el navegador).
Route::get('/auth/verify-email/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware('signed')
    ->name('verification.verify');

// --- Protegidas (Sanctum) ---
Route::middleware('auth:sanctum')->group(function () {
    // Disponibles sin correo verificado (estado / sesión / reenvío / baja).
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
    Route::delete('/auth/account', [AuthController::class, 'destroyAccount'])
        ->middleware('throttle:3,1');
    Route::post('/auth/resend-verification', [AuthController::class, 'resendVerification'])
        ->middleware('throttle:resend-verification');

    // Todo lo demás exige correo verificado.
    Route::middleware(EnsureVerified::class)->group(function () {
        Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);
        Route::post('/auth/change-password', [AuthController::class, 'changePassword']);

    // Materias
    Route::get('/subjects', [SubjectController::class, 'index']);
    Route::post('/subjects', [SubjectController::class, 'store']);
    Route::apiResource('subjects', SubjectController::class)->except(['index', 'store']);

    // Alumnos de una materia (roster + CSV)
    Route::get('/subjects/{subject}/students', [RosterController::class, 'index']);
    Route::post('/subjects/{subject}/students', [RosterController::class, 'store']);
    Route::post('/subjects/{subject}/students/import', [RosterController::class, 'import']);
    Route::delete('/subjects/{subject}/students/{student}', [RosterController::class, 'destroy']);

    // Rúbricas de evaluación
    Route::post('/subjects/{subject}/rubrics', [RubricController::class, 'store']);
    Route::post('/subjects/{subject}/rubrics/reorder', [RubricController::class, 'reorder']);
    Route::put('/rubrics/{rubric}', [RubricController::class, 'update']);
    Route::delete('/rubrics/{rubric}', [RubricController::class, 'destroy']);

    // Notas / Matriz
    Route::get('/subjects/{subject}/matrix', [GradeController::class, 'matrix']);
    Route::post('/subjects/{subject}/grades/cell', [GradeController::class, 'saveCell']);
    Route::post('/subjects/{subject}/grades/batch', [GradeController::class, 'saveBatch']);

    // Asistencias
    Route::get('/subjects/{subject}/attendance', [AttendanceController::class, 'index']);
    Route::post('/subjects/{subject}/attendance/sessions', [AttendanceController::class, 'storeSession']);
    Route::get('/subjects/{subject}/attendance/summary', [AttendanceController::class, 'summary']);
    Route::get('/subjects/{subject}/attendance/export', [AttendanceController::class, 'export']);
    Route::delete('/attendance/sessions/{session}', [AttendanceController::class, 'destroySession']);
    Route::post('/attendance/sessions/{session}/records/batch', [AttendanceController::class, 'saveBatch']);
    Route::get('/students/{student}/attendance', [AttendanceController::class, 'studentHistory']);

    // Alumnos / Expedientes
    Route::apiResource('students', StudentController::class);
    Route::post('/students/{student}/enroll', [StudentController::class, 'enroll']);
    Route::delete('/students/{student}/enrollments/{enrollment}', [StudentController::class, 'unenroll']);

    // Documentos
    Route::get('/students/{student}/documents', [DocumentController::class, 'index']);
    Route::post('/students/{student}/documents', [DocumentController::class, 'store']);
    Route::delete('/documents/{document}', [DocumentController::class, 'destroy']);
    Route::get('/documents/{document}/download', [DocumentController::class, 'download']);

    // Notificaciones
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markAsRead']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);

    // Respaldos
    Route::get('/backups', [BackupController::class, 'index']);
    Route::post('/backups', [BackupController::class, 'store']);
    Route::patch('/backups/settings', [BackupController::class, 'updateSettings']);
    Route::get('/backups/{backup}/download', [BackupController::class, 'download'])->name('backups.download');
    Route::post('/backups/{backup}/restore', [BackupController::class, 'restore']);
    Route::delete('/backups/{backup}', [BackupController::class, 'destroy']);

    // Reporte semanal por correo (notas + asistencias)
    Route::patch('/reports/settings', [ReportController::class, 'updateSettings']);
    Route::post('/reports/weekly/send', [ReportController::class, 'sendNow'])
        ->middleware('throttle:report-send');
    });
});
