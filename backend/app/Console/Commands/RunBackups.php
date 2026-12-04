<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\BackupService;
use Illuminate\Console\Command;

class RunBackups extends Command
{
    protected $signature = 'backups:run {--force : Genera respaldos aunque no toque por frecuencia}';

    protected $description = 'Genera los respaldos automáticos según la frecuencia configurada por cada usuario';

    public function handle(BackupService $service): int
    {
        $users = User::whereHas('settings', function ($q) {
            $q->where('backup_frequency', '!=', 'off');
        })->with('settings')->get();

        $count = 0;

        foreach ($users as $user) {
            $settings = $user->settings;
            if (! $settings) {
                continue;
            }

            if ($this->option('force') || $this->isDue($settings->backup_frequency, $settings->last_backup_at)) {
                $service->store($user, 'auto');
                $count++;
                $this->line("Respaldo generado para {$user->email}");
            }
        }

        $this->info("Respaldos generados: {$count}");

        return self::SUCCESS;
    }

    private function isDue(string $frequency, $last): bool
    {
        if (! $last) {
            return true;
        }

        return match ($frequency) {
            'daily' => $last->lt(now()->subDay()),
            'weekly' => $last->lt(now()->subWeek()),
            'monthly' => $last->lt(now()->subMonth()),
            default => false,
        };
    }
}
