<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Backup;
use App\Models\Document;
use App\Models\EvaluationRubric;
use App\Models\Notification;
use App\Models\Student;
use App\Models\StudentEnrollment;
use App\Models\Subject;
use Illuminate\Http\Request;

/**
 * Autorización centralizada de propiedad de recursos.
 *
 * Evita duplicar `abort_if($resource->user_id !== $request->user()->id)`
 * en cada controlador (patrón que ya provocó un IDOR olvidado en
 * DocumentController::url).
 */
trait EnsuresOwnership
{
    protected function ensureOwnsUser(Request $request, int|string $userId): void
    {
        abort_if((string) $userId !== (string) $request->user()->id, 403, 'No autorizado.');
    }

    protected function ensureOwnsSubject(Request $request, Subject $subject): void
    {
        $this->ensureOwnsUser($request, $subject->user_id);
    }

    protected function ensureOwnsRubric(Request $request, EvaluationRubric $rubric): void
    {
        $this->ensureOwnsSubject($request, $rubric->subject);
    }

    protected function ensureOwnsStudent(Request $request, Student $student): void
    {
        $this->ensureOwnsUser($request, $student->user_id);
    }

    protected function ensureOwnsDocument(Request $request, Document $document): void
    {
        $this->ensureOwnsStudent($request, $document->student);
    }

    protected function ensureOwnsEnrollment(Request $request, StudentEnrollment $enrollment): void
    {
        $this->ensureOwnsStudent($request, $enrollment->student);
    }

    protected function ensureOwnsBackup(Request $request, Backup $backup): void
    {
        $this->ensureOwnsUser($request, $backup->user_id);
    }

    protected function ensureOwnsNotification(Request $request, Notification $notification): void
    {
        $this->ensureOwnsUser($request, $notification->user_id);
    }

    /**
     * Valida que la materia pertenezca al usuario autenticado y la devuelve.
     * Usado en endpoints que reciben un subject_id plano (no por binding).
     */
    protected function findOwnedSubject(Request $request, string $subjectId): Subject
    {
        $subject = Subject::findOrFail($subjectId);
        $this->ensureOwnsSubject($request, $subject);

        return $subject;
    }
}
