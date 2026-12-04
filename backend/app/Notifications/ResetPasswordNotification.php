<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(private string $token) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = config('app.frontend_url').'/reset-password'
            .'?token='.$this->token
            .'&email='.urlencode($notifiable->email);

        return (new MailMessage)
            ->subject('Restablece tu contraseña — Mr.Prof')
            ->line('Recibimos una solicitud para restablecer la contraseña de tu cuenta.')
            ->line('Si no fuiste tú, ignora este correo; tu contraseña no cambiará.')
            ->action('Restablecer contraseña', $url)
            ->line('El enlace expira en 60 minutos.');
    }

    /**
     * Nunca exponer el token en logs/serialización.
     */
    public function toArray(object $notifiable): array
    {
        return [];
    }
}
