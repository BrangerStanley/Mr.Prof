<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_settings', function (Blueprint $table) {
            // Reporte semanal por correo (notas + asistencias)
            $table->boolean('weekly_report_enabled')->default(false);
            $table->string('report_email')->nullable(); // null = email de la cuenta
            $table->timestamp('last_report_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('user_settings', function (Blueprint $table) {
            $table->dropColumn(['weekly_report_enabled', 'report_email', 'last_report_at']);
        });
    }
};
