<?php

namespace App\Services;

use App\Mail\WeeklyReportMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

/**
 * Despacha el reporte semanal por correo y registra el envío.
 */
class WeeklyReportSender
{
    public function __construct(private WeeklyReportService $report) {}

    /**
     * Genera y envía el reporte. Devuelve true si se envió.
     * Marca last_report_at solo si el envío se encoló correctamente.
     */
    public function send(User $user): bool
    {
        $settings = $user->settings()->firstOrCreate([]);

        $data = $this->report->build($user);

        // Nada que reportar: no enviar correos vacíos.
        if (! $this->report->hasData($data)) {
            return false;
        }

        $to = $settings->report_email ?: $user->email;

        Mail::to($to)->send(new WeeklyReportMail(
            toAddress: $to,
            weekLabel: $data['meta']['week_label'],
            csvData: $this->report->toCsv($data),
            pdfData: $this->report->toPdf($data),
            summary: $data['summary'],
        ));

        $settings->update(['last_report_at' => now()]);

        return true;
    }

    /**
     * ¿Toca enviar esta semana? (evita doble envío en la misma semana)
     */
    public function isDue(User $user): bool
    {
        $last = $user->settings?->last_report_at;

        if (! $last) {
            return true;
        }

        return $last->lt(now()->startOfWeek());
    }
}
