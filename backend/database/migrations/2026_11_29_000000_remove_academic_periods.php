<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // SQLite no permite eliminar una columna con FK directamente, así que
        // reconstruimos la tabla `subjects` asignándole el dueño (user_id) que
        // antes se obtenía a través del periodo.
        DB::statement('PRAGMA foreign_keys = OFF');

        Schema::create('subjects_new', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->onDelete('cascade');
            $table->string('name');
            $table->string('code')->nullable();
            $table->decimal('max_score', 5, 2)->default(100.00);
            $table->decimal('passing_score', 5, 2)->default(60.00);
            $table->timestamps();
        });

        DB::statement(
            'INSERT INTO subjects_new (id, user_id, name, code, max_score, passing_score, created_at, updated_at)
             SELECT s.id, p.user_id, s.name, s.code, s.max_score, s.passing_score, s.created_at, s.updated_at
             FROM subjects s
             JOIN academic_periods p ON p.id = s.period_id'
        );

        Schema::drop('subjects');
        Schema::rename('subjects_new', 'subjects');
        Schema::drop('academic_periods');

        DB::statement('PRAGMA foreign_keys = ON');
    }

    public function down(): void
    {
        DB::statement('PRAGMA foreign_keys = OFF');

        Schema::create('academic_periods', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->onDelete('cascade');
            $table->string('name');
            $table->integer('year');
            $table->string('period_type');
            $table->string('status')->default('ACTIVO');
            $table->timestamps();
        });

        $users = DB::table('subjects')->distinct()->pluck('user_id');

        foreach ($users as $userId) {
            DB::table('academic_periods')->insert([
                'id' => (string) \Illuminate\Support\Str::uuid(),
                'user_id' => $userId,
                'name' => 'Periodo general',
                'year' => (int) date('Y'),
                'period_type' => 'ANUAL',
                'status' => 'ACTIVO',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        Schema::create('subjects_new', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('period_id')->constrained('academic_periods')->onDelete('cascade');
            $table->string('name');
            $table->string('code')->nullable();
            $table->decimal('max_score', 5, 2)->default(100.00);
            $table->decimal('passing_score', 5, 2)->default(60.00);
            $table->timestamps();
        });

        DB::statement(
            'INSERT INTO subjects_new (id, period_id, name, code, max_score, passing_score, created_at, updated_at)
             SELECT s.id, p.id, s.name, s.code, s.max_score, s.passing_score, s.created_at, s.updated_at
             FROM subjects s
             JOIN academic_periods p ON p.user_id = s.user_id'
        );

        Schema::drop('subjects');
        Schema::rename('subjects_new', 'subjects');

        DB::statement('PRAGMA foreign_keys = ON');
    }
};
