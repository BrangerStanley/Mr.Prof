<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    use HasUuids;

    protected $fillable = ['user_id', 'name', 'code', 'max_score', 'passing_score'];

    protected $casts = [
        'max_score' => 'float',
        'passing_score' => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function rubrics(): HasMany
    {
        return $this->hasMany(EvaluationRubric::class, 'subject_id')->orderBy('sort_order');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(StudentEnrollment::class, 'subject_id');
    }

    public function students(): HasMany
    {
        return $this->hasManyThrough(Student::class, StudentEnrollment::class, 'subject_id', 'id', 'id', 'student_id');
    }

    public function attendanceSessions(): HasMany
    {
        return $this->hasMany(AttendanceSession::class, 'subject_id')->orderBy('date', 'desc');
    }
}
