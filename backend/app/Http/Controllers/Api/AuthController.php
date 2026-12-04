<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\User;
use App\Notifications\VerifyEmailNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role' => 'DOCENTE',
        ]);

        // Envía el enlace de verificación (en dev queda en storage/logs/laravel.log).
        $user->notify(new VerifyEmailNotification());

        return response()->json([
            'user' => $user,
            'token' => $user->createToken('app')->plainTextToken,
            'message' => 'Cuenta creada. Revisa tu correo para verificar tu email.',
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Las credenciales proporcionadas son incorrectas.'],
            ]);
        }

        return response()->json([
            'user' => $user,
            'token' => $user->createToken('app')->plainTextToken,
        ]);
    }

    /**
     * Envía enlace de restablecimiento. Siempre responde 200 para no
     * revelar qué correos existen (protección contra enumeración).
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|email']);

        Password::broker()->sendResetLink($request->only('email'));

        return response()->json([
            'message' => 'Si el correo existe, recibirás un enlace para restablecer tu contraseña.',
        ]);
    }

    /**
     * Aplica la nueva contraseña desde el enlace del correo.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => 'required|string',
            'email' => 'required|email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $status = Password::broker()->reset(
            $request->only('token', 'email', 'password', 'password_confirmation'),
            function (User $user, string $password) {
                $user->forceFill(['password' => Hash::make($password)])->save();

                // Revoca todas las sesiones existentes tras el cambio.
                $user->tokens()->delete();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            $messages = [
                Password::INVALID_USER => 'No existe una cuenta con ese correo.',
                Password::INVALID_TOKEN => 'El enlace no es válido o ya expiró. Solicita uno nuevo.',
                Password::RESET_THROTTLED => 'Demasiados intentos. Espera unos minutos.',
            ];

            throw ValidationException::withMessages([
                'email' => [$messages[$status] ?? 'No se pudo restablecer la contraseña.'],
            ]);
        }

        return response()->json(['message' => 'Contraseña restablecida. Inicia sesión.']);
    }

    /**
     * Confirma el correo desde el enlace firmado y redirige al frontend.
     */
    public function verifyEmail(Request $request, string $id, string $hash): RedirectResponse
    {
        $user = User::find($id);

        if (! $user || ! hash_equals(sha1((string) $user->email), $hash)) {
            abort(403, 'El enlace de verificación no es válido.');
        }

        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        return redirect()->away(config('app.frontend_url').'/login?verified=1');
    }

    /**
     * Reenvía el correo de verificación (autenticado, aunque sin verificar).
     */
    public function resendVerification(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return response()->json(['message' => 'Tu correo ya está verificado.']);
        }

        $user->notify(new VerifyEmailNotification());

        return response()->json(['message' => 'Correo de verificación reenviado. Revisa tu bandeja.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $request->user()]);
    }

    public function logout(Request $request): JsonResponse
    {
        $current = $request->user()->currentAccessToken();
        if ($current) {
            $current->delete();
        }

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email,' . $user->id,
        ]);

        $user->update($data);

        return response()->json(['user' => $user]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => 'required',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['La contraseña actual no es correcta.'],
            ]);
        }

        $user->update(['password' => Hash::make($data['password'])]);

        // Cierra las demás sesiones por seguridad, conservando la actual
        $current = $user->currentAccessToken();
        if ($current) {
            $user->tokens()->where('id', '!=', $current->id)->delete();
        }

        return response()->json(['message' => 'Contraseña actualizada.']);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        return response()->json(['message' => 'Todas las sesiones cerradas.']);
    }

    /**
     * Eliminación definitiva de cuenta y datos (requisito de Play Store).
     * Requiere contraseña. Borra DB (cascada) + archivos en disco.
     */
    public function destroyAccount(Request $request): JsonResponse
    {
        $request->validate(['password' => 'required|string']);

        $user = $request->user();

        if (! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'password' => ['La contraseña no es correcta.'],
            ]);
        }

        $studentIds = $user->students()->pluck('id')->values();

        DB::transaction(function () use ($user, $studentIds) {
            // Filas primero: documents.uploaded_by restringe el borrado del usuario.
            Document::query()
                ->whereIn('student_id', $studentIds)
                ->orWhere('uploaded_by', $user->id)
                ->delete();

            $user->tokens()->delete();

            // Cascadas: alumnos (notas/inscripciones/asistencias), materias
            // (rúbricas/sesiones), settings, respaldos.
            $user->delete();
        });

        // Archivos en disco que no caen por cascada.
        foreach ($studentIds as $sid) {
            Storage::disk('local')->deleteDirectory('documents/'.$sid);
        }
        Storage::disk('local')->deleteDirectory('backups/'.$user->id);

        return response()->json([
            'message' => 'Tu cuenta y todos tus datos fueron eliminados definitivamente.',
        ]);
    }
}
