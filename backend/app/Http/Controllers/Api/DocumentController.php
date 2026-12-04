<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\EnsuresOwnership;
use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    use EnsuresOwnership;

    public function index(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $documents = $student->documents()->latest()->get();

        return response()->json(['documents' => $documents]);
    }

    public function store(Request $request, Student $student): JsonResponse
    {
        $this->ensureOwnsStudent($request, $student);

        $data = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'required|in:IDENTIFICACION,CERTIFICADOS,INFORMES,MEDICO,OTRO',
            'file' => 'required|file|max:10240', // 10MB
        ]);

        $file = $request->file('file');
        // Disco privado: nunca servido públicamente vía /storage.
        $path = $file->store('documents/' . $student->id, 'local');

        $document = $student->documents()->create([
            'title' => $data['title'],
            'category' => $data['category'],
            'file_path' => $path,
            'mime_type' => $file->getMimeType(),
            'file_size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        return response()->json(['document' => $document], 201);
    }

    public function destroy(Request $request, Document $document): JsonResponse
    {
        $this->ensureOwnsDocument($request, $document);

        Storage::disk('local')->delete($document->file_path);
        $document->delete();

        return response()->json(['message' => 'Documento eliminado.']);
    }

    /**
     * Descarga/previsualización autenticada.
     * Reemplaza al antiguo /url (que no validaba dueño y exponía el disco público).
     */
    public function download(Request $request, Document $document): StreamedResponse
    {
        $this->ensureOwnsDocument($request, $document);

        abort_unless(Storage::disk('local')->exists($document->file_path), 404, 'Archivo no encontrado.');

        return Storage::disk('local')->download(
            $document->file_path,
            $document->title,
            ['Content-Type' => $document->mime_type ?: 'application/octet-stream']
        );
    }
}
