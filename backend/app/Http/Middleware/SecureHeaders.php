<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Headers de seguridad en todas las respuestas.
 */
class SecureHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Evita MIME-sniffing de la respuesta.
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        // Impide que la app sea embebida en iframes (clickjacking).
        $response->headers->set('X-Frame-Options', 'DENY');

        // No exponer el referer completo en navegaciones cruzadas.
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');

        // Desactiva APIs del navegador que no usamos.
        $response->headers->set(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
        );

        // Aísla el origen del documento (anti-NXS/Spectre).
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $response->headers->set('Cross-Origin-Resource-Policy', 'same-origin');

        // HSTS solo cuando hay TLS (en HTTP puro no aplica y el navegador lo ignora).
        if ($request->secure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }
}
