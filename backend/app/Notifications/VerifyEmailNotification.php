<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\URL;

class VerifyEmailNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $notifiable->id, 'hash' => sha1($notifiable->email)]
        );

        return (new MailMessage)
            ->subject('Verifica tu correo — Mr.Prof')
            ->line('Último paso: confirma tu dirección de correo para activar tu cuenta.')
            ->action('Verificar correo', $url)
            ->line('El enlace expira en 60 minutos.')
            ->line('Si no solicitaste esta cuenta, ignora este correo.');
    }

    /**
     * El token firmado solo viaja en la URL del correo.
     */
    public function toArray(object $notifiable): array
    {
        return [];
    }
}
