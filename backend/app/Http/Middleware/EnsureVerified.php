<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Symfony\Component\HttpFoundation\Response;

/**
 * Bloquea el acceso a usuarios con correo sin verificar.
 * Responde JSON con code=email_not_verified para que el frontend
 * pueda redirigir a la pantalla de verificación.
 */
class EnsureVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ($user instanceof MustVerifyEmail && ! $user->hasVerifiedEmail())) {
            if ($request->expectsJson()) {
                return response()->json([
                    'message' => 'Tu correo electrónico no ha sido verificado.',
                    'code' => 'email_not_verified',
                ], 403);
            }

            return Redirect::away(config('app.frontend_url').'/verify-email');
        }

        return $next($request);
    }
}
