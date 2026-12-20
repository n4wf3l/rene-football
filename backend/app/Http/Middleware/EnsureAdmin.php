<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdmin
{
    private const ALLOWED_BEFORE_PASSWORD_CHANGE = ['api/admin/me', 'api/admin/logout', 'api/admin/password'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->is_admin) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        // Temporary password: nothing but choosing a new one (or leaving)
        // until it is replaced.
        if ($user->must_change_password && ! $request->is(...self::ALLOWED_BEFORE_PASSWORD_CHANGE)) {
            return response()->json([
                'message' => 'Choisissez votre mot de passe pour continuer.',
                'code'    => 'password_change_required',
            ], 403);
        }

        return $next($request);
    }
}
