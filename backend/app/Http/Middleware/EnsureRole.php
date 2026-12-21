<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restricts a route to some back-office roles: ->middleware('role:superadmin,scout').
 * The founder has full access and passes every check; 'role:fondateur' keeps
 * a route to the founder alone (contact messages).
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $role = $request->user()?->role;
        if ($role !== 'fondateur' && ! in_array($role, $roles, true)) {
            return response()->json(['message' => 'Cette partie de la plateforme n\'est pas ouverte à votre rôle.'], 403);
        }

        return $next($request);
    }
}
