<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\WeeklyReportSender;
use Illuminate\Console\Command;


class SendWeeklyReports extends Command
{
    protected $signature = 'reports:email-weekly {--force : Envía aunque ya se haya enviado esta semana}';

    protected $description = 'Envía el reporte semanal (notas + asistencias) por correo a los usuarios activados';

    public function handle(WeeklyReportSender $sender): int
    {
        $users = User::whereHas('settings', function ($q) {
            $q->where('weekly_report_enabled', true);
        })->with('settings')->get();

        $sent = 0;
        $skipped = 0;

        foreach ($users as $user) {
            if (! $this->option('force') && ! $sender->isDue($user)) {
                $skipped++;
                continue;
            }

            if ($sender->send($user)) {
                $sent++;
                $this->line("Reporte enviado a {$user->email}");
            } else {
                $this->line("Sin datos para reportar: {$user->email}");
            }
        }

        $this->info("Reportes enviados: {$sent} | Ya enviados esta semana: {$skipped}");

        return self::SUCCESS;
    }
}
