<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Backup;
use App\Services\BackupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class BackupController extends Controller
{
    use EnsuresOwnership;

    public function index(Request $request): JsonResponse
    {
        $backups = $request->user()->backups()->latest()->limit(30)->get();
        $settings = $request->user()->settings()->firstOrCreate([]);

        return response()->json([
            'backups' => $backups,
            'settings' => $settings,
        ]);
    }

    // Genera un respaldo y devuelve la URL de descarga
    public function store(Request $request, BackupService $service): JsonResponse
    {
        $backup = $service->store($request->user(), 'manual');

        return response()->json([
            'backup' => $backup,
            'download_url' => route('backups.download', ['backup' => $backup->id]),
        ], 201);
    }

    // Descarga el archivo JSON
    public function download(Request $request, Backup $backup)
    {
        $this->ensureOwnsBackup($request, $backup);
        abort_unless(Storage::disk('local')->exists($backup->path), 404, 'Archivo no encontrado.');

        return Storage::disk('local')->download($backup->path, $backup->filename);
    }

    public function destroy(Request $request, Backup $backup): JsonResponse
    {
        $this->ensureOwnsBackup($request, $backup);

        Storage::disk('local')->delete($backup->path);
        $backup->delete();

        return response()->json(['message' => 'Respaldo eliminado.']);
    }

    // Restaura el contenido del respaldo en la cuenta (fusión, no destructiva)
    public function restore(Request $request, Backup $backup, BackupService $service): JsonResponse
    {
        $this->ensureOwnsBackup($request, $backup);

        $counts = $service->restore($request->user(), $backup);

        return response()->json([
            'message' => 'Respaldo restaurado.',
            'restored' => $counts,
        ]);
    }

    // Actualiza la frecuencia de respaldo automático
    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'backup_frequency' => 'required|in:off,daily,weekly,monthly',
        ]);

        $settings = $request->user()->settings()->firstOrCreate([]);
        $settings->update(['backup_frequency' => $data['backup_frequency']]);

        return response()->json(['settings' => $settings]);
    }
}
