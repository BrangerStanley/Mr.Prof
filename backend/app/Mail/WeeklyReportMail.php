<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Reporte semanal por correo: CSV (notas + asistencia) y PDF resumen.
 * Se encola para no bloquear el programador.
 */
class WeeklyReportMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $toAddress,
        public string $weekLabel,
        public string $csvData,
        public string $pdfData,
        public array $summary,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            to: [$this->toAddress],
            subject: "Reporte semanal Mr. Prof — {$this->weekLabel}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.weekly-report',
            with: [
                'weekLabel' => $this->weekLabel,
                'summary' => $this->summary,
            ],
        );
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->csvData, "reporte-notas-asistencia-{$this->weekLabel}.csv")
                ->withMime('text/csv'),
            Attachment::fromData(fn () => $this->pdfData, "reporte-semanal-{$this->weekLabel}.pdf")
                ->withMime('application/pdf'),
        ];
    }
}
