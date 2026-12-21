<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\LoginTelegram;
use App\Services\TelegramNotifier;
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

    /**
     * The signed-in member's own personal link to the bot, opened straight
     * away (no email): pressing Start links their Telegram to their account.
     */
    public function telegramLink(Request $request, TelegramNotifier $telegram): JsonResponse
    {
        $link = $telegram->issueStartLink($request->user());
        if ($link === null) {
            return response()->json(['message' => 'Le bot Telegram est indisponible : aucun lien n\'a pu être préparé.'], 502);
        }

        return response()->json(['link' => $link]);
    }

    /**
     * The signed-in member replaces their password: required after a login
     * with a temporary one, allowed any time. Other sessions are closed.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'confirmed', User::passwordRule(), 'different:current_password'],
        ], [
            'current_password.required' => 'Indiquez votre mot de passe actuel.',
            'password.required'         => 'Choisissez un nouveau mot de passe.',
            'password.confirmed'        => 'Les deux mots de passe ne correspondent pas.',
            'password.min'              => 'Le mot de passe doit contenir au moins 10 caractères.',
            'password.letters'          => 'Le mot de passe doit contenir au moins une lettre.',
            'password.numbers'          => 'Le mot de passe doit contenir au moins un chiffre.',
            'password.different'        => 'Choisissez un mot de passe différent du mot de passe provisoire.',
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Mot de passe actuel incorrect.'],
            ]);
        }

        $user->forceFill([
            'password'             => Hash::make($data['password']),
            'must_change_password' => false,
            'password_changed_at'  => now(),
        ])->save();

        // Keep this session, close the others.
        $current = $user->currentAccessToken();
        $user->tokens()->when($current, fn ($q) => $q->where('id', '!=', $current->id))->delete();

        return response()->json(['user' => $this->payload($user->fresh())]);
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
            'must_change_password' => (bool) $user->must_change_password,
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
