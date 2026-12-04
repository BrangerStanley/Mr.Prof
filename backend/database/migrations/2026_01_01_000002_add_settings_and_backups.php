<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Cédula opcional
        Schema::table('students', function (Blueprint $table) {
            $table->string('national_id')->nullable()->change();
        });

        // Preferencias por usuario (frecuencia de respaldo)
        Schema::create('user_settings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('backup_frequency')->default('off'); // off | daily | weekly | monthly
            $table->timestamp('last_backup_at')->nullable();
            $table->timestamps();
        });

        // Registro de respaldos generados
        Schema::create('backups', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('filename');
            $table->string('path');
            $table->unsignedBigInteger('size')->default(0);
            $table->string('type')->default('manual'); // manual | auto
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('backups');
        Schema::dropIfExists('user_settings');
        Schema::table('students', function (Blueprint $table) {
            $table->string('national_id')->nullable(false)->change();
        });
    }
};
