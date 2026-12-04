<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WeeklyReportSender;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    /**
     * Actualiza la configuración del reporte semanal.
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'weekly_report_enabled' => 'required|boolean',
            'report_email' => 'nullable|email|max:255',
        ]);

        $settings = $request->user()->settings()->firstOrCreate([]);
        $settings->update([
            'weekly_report_enabled' => $data['weekly_report_enabled'],
            'report_email' => $data['report_email'] ?? null,
        ]);

        return response()->json(['settings' => $settings]);
    }

    /**
     * Envío inmediato (prueba / envío manual).
     */
    public function sendNow(Request $request, WeeklyReportSender $sender): JsonResponse
    {
        $sent = $sender->send($request->user());

        if (! $sent) {
            return response()->json([
                'message' => 'No hay materias con alumnos para reportar.',
            ], 422);
        }

        return response()->json([
            'message' => 'Reporte enviado. Revisa tu correo.',
            'last_report_at' => $request->user()->settings()->first()?->last_report_at,
        ]);
    }
}
