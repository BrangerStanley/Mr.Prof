<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Marca como verificados los usuarios existentes para que
     * la activación de la verificación no bloquee a nadie.
     */
    public function up(): void
    {
        DB::table('users')
            ->whereNull('email_verified_at')
            ->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        // Irreversible a propósito: no se puede saber qué usuarios
        // habían verificado antes de la migración.
    }
};
