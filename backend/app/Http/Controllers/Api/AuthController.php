<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LoginTelegram;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            if ($user) {
                app(LoginTelegram::class)->refused($user, $request, 'Mot de passe incorrect.');
            }
            throw ValidationException::withMessages([
                'email' => ['Identifiants invalides.'],
            ]);
        }

        if (! $user->is_admin) {
            app(LoginTelegram::class)->refused($user, $request, 'Compte sans accès au back-office.');
            throw ValidationException::withMessages([
                'email' => ['Acces reserve aux administrateurs.'],
            ]);
        }

        $token = $user->createToken('admin-spa', ['admin'])->plainTextToken;
        app(LoginTelegram::class)->succeeded($user, $request);

        return response()->json([
            'token' => $token,
            'user'  => $this->payload($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->payload($request->user()));
    }

    private function payload(User $user): array
    {
        return [
            'id'                  => $user->id,
            'name'                => $user->name,
            'email'               => $user->email,
            'is_admin'            => (bool) $user->is_admin,
            'role'                => $user->role,
            'permissions'         => $user->permissions(),
            'is_head_of_scouting' => (bool) $user->is_head_of_scouting,
            'scouting_scope'      => $user->scouting_scope,
        ];
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['ok' => true]);
    }
}
