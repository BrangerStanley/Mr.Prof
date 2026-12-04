<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // users (extiende la tabla por defecto de Laravel)
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('DOCENTE')->after('password'); // DOCENTE, ADMIN
            $table->string('national_id')->nullable()->unique()->after('role');
            $table->text('avatar_url')->nullable()->after('national_id');
        });

        Schema::create('academic_periods', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->onDelete('cascade');
            $table->string('name');
            $table->integer('year');
            $table->string('period_type'); // SEMESTRE, TRIMESTRE, ANUAL
            $table->string('status')->default('ACTIVO'); // ACTIVO, CERRADO
            $table->timestamps();
        });

        Schema::create('subjects', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('period_id')->constrained('academic_periods')->onDelete('cascade');
            $table->string('name');
            $table->string('code')->nullable();
            $table->decimal('max_score', 5, 2)->default(100.00);
            $table->decimal('passing_score', 5, 2)->default(60.00);
            $table->timestamps();
        });

        Schema::create('students', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->onDelete('cascade');
            $table->string('national_id');
            $table->string('full_name');
            $table->string('email')->nullable();
            $table->text('avatar_url')->nullable();
            $table->string('phone')->nullable();
            $table->date('birth_date')->nullable();
            $table->timestamps();
        });

        Schema::create('student_enrollments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('student_id')->constrained('students')->onDelete('cascade');
            $table->foreignUuid('subject_id')->constrained('subjects')->onDelete('cascade');
            $table->string('status')->default('ACTIVO'); // ACTIVO, RETIRADO
            $table->timestamps();
            $table->unique(['student_id', 'subject_id']);
        });

        Schema::create('evaluation_rubrics', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('subject_id')->constrained('subjects')->onDelete('cascade');
            $table->string('title');
            $table->string('type')->default('EXAMEN'); // EXAMEN, TAREA, PROYECTO, PARTICIPACION
            $table->decimal('weight_points', 5, 2); // puntos que vale
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('grades', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('student_id')->constrained('students')->onDelete('cascade');
            $table->foreignUuid('rubric_id')->constrained('evaluation_rubrics')->onDelete('cascade');
            $table->decimal('score', 6, 2)->default(0);
            $table->text('comments')->nullable();
            $table->timestamps();
            $table->unique(['student_id', 'rubric_id']);
        });

        Schema::create('documents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('student_id')->constrained('students')->onDelete('cascade');
            $table->string('title');
            $table->string('category')->default('OTRO'); // IDENTIFICACION, CERTIFICADOS, INFORMES, MEDICO, OTRO
            $table->text('file_path');
            $table->string('mime_type')->nullable();
            $table->integer('file_size')->nullable();
            $table->foreignUuid('uploaded_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->onDelete('cascade');
            $table->string('title');
            $table->text('message');
            $table->boolean('is_read')->default(false);
            $table->string('type')->default('INFO'); // INFO, WARNING, SUCCESS, ERROR
            $table->string('link')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('documents');
        Schema::dropIfExists('grades');
        Schema::dropIfExists('evaluation_rubrics');
        Schema::dropIfExists('student_enrollments');
        Schema::dropIfExists('students');
        Schema::dropIfExists('subjects');
        Schema::dropIfExists('academic_periods');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'national_id', 'avatar_url']);
        });
    }
};
