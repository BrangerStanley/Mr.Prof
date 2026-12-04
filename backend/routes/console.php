<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Revisa a diario qué usuarios tienen respaldo automático pendiente
// (la frecuencia real se evalúa dentro del comando).
Schedule::command('backups:run')->dailyAt('02:00');

// Reporte semanal por correo (notas + asistencias): viernes 16:00.
// El comando evita doble envío dentro de la misma semana.
Schedule::command('reports:email-weekly')->weeklyOn(5, '16:00');
