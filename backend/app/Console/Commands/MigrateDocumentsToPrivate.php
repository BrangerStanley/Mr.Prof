<?php

namespace App\Console\Commands;

use App\Models\Document;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class MigrateDocumentsToPrivate extends Command
{
    protected $signature = 'documents:migrate-to-private';

    protected $description = 'Mueve documentos del disco público al disco privado y actualiza file_path';

    public function handle(): int
    {
        $publicDisk = Storage::disk('public');
        $localDisk = Storage::disk('local');

        $documents = Document::query()->orderBy('created_at')->get();
        $moved = 0;
        $skipped = 0;
        $missing = 0;

        foreach ($documents as $document) {
            $path = $document->file_path;

            // Ya está en el disco privado
            if ($localDisk->exists($path)) {
                $skipped++;
                continue;
            }

            // Buscar en el disco público (paths guardados con el prefijo documents/)
            if ($publicDisk->exists($path)) {
                $localDisk->put($path, $publicDisk->get($path));
                $publicDisk->delete($path);
                $moved++;
                $this->line("Movido: {$path}");
                continue;
            }

            $missing++;
            $this->warn("No encontrado: {$path} (doc {$document->id})");
        }

        $this->info("Documentos movidos: {$moved} | Ya privados: {$skipped} | No encontrados: {$missing}");

        return self::SUCCESS;
    }
}
