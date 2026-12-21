<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TelegramNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Back-office members (superadmin only, see routes/api.php).
 *
 * A new member always gets a temporary password typed by the superadmin and
 * handed over by them (to replace at the first login), plus an access email:
 * a one-time link (72 h, 'invitations' broker) to choose their own password
 * on /admin/reinitialiser, and a personal link to the agency Telegram bot
 * (pressing Start subscribes them to the alerts, as in the DKFC project). The list shows whether each member has chosen
 * their password and joined the channel (TelegramWebhookController).
 * A superadmin can also set a new temporary password for a member who lost
 * theirs, or send the access email again. Founder accounts are out of a
 * superadmin's reach: only a founder may give the founder role or edit,
 * delete or reset a founder. A member can't change their own role nor
 * delete their own account, so there is always at least one superadmin.
 */
class AdminMemberController extends Controller
{
    public function index(): JsonResponse
    {
        $pending = DB::table('member_invitation_tokens')->pluck('email')->flip();

        $members = User::query()
            ->where('is_admin', true)
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => $this->present($u, $pending->has($u->email)));

        return response()->json(['data' => $members, 'roles' => User::ROLES]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'  => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', Rule::unique('users', 'email')],
            'role'  => ['required', Rule::in(array_keys(User::ROLES))],
            'password' => ['required', 'string', User::passwordRule()],
        ], $this->messages());
        $this->guardFounderRole($request->user(), $data['role']);

        $temporary = $data['password'];
        unset($data['password']);
        // René's own address: his account is the founder's, whoever creates it.
        // Nobody else may know its password (the messages are his alone), so
        // the typed one is not used: he chooses his own with the email link.
        $founder = User::isFounderEmail($data['email']);
        if ($founder) {
            $data['role'] = 'fondateur';
            $temporary = \Illuminate\Support\Str::random(48);
        }

        $member = User::create($data + [
            'password'             => Hash::make($temporary),
            'must_change_password' => true,
            'is_admin'             => true,
        ]);

        $sent = $this->sendAccess($member, $request->user());

        return response()->json([
            'data'             => $this->present($member->fresh(), $sent['email']),
            'email_sent'       => $sent['email'],
            'email_error'      => $sent['error'],
            'telegram_invited' => $sent['telegram'],
            'founder'          => $founder,
        ], 201);
    }

    public function update(Request $request, User $member): JsonResponse
    {
        abort_unless($member->is_admin, 404);
        $this->guardFounderAccount($request->user(), $member);

        $data = $request->validate([
            'name'  => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'email', 'max:190', Rule::unique('users', 'email')->ignore($member->id)],
            'role'  => ['sometimes', 'required', Rule::in(array_keys(User::ROLES))],
        ], $this->messages());

        if (isset($data['role']) && $data['role'] !== $member->role && $member->is($request->user())) {
            throw ValidationException::withMessages([
                'role' => ['Vous ne pouvez pas changer votre propre rôle.'],
            ]);
        }
        if (isset($data['role'])) {
            $this->guardFounderRole($request->user(), $data['role']);
        }

        $oldEmail = $member->email;
        $member->update($data);
        if ($member->email !== $oldEmail) {
            // A pending invitation was addressed to the old email.
            DB::table('member_invitation_tokens')->where('email', $oldEmail)->delete();
        }

        $pending = DB::table('member_invitation_tokens')->where('email', $member->email)->exists();
        return response()->json(['data' => $this->present($member, $pending)]);
    }

    public function destroy(Request $request, User $member): JsonResponse
    {
        abort_unless($member->is_admin, 404);
        $this->guardFounderAccount($request->user(), $member);

        if ($member->is($request->user())) {
            throw ValidationException::withMessages([
                'member' => ['Vous ne pouvez pas supprimer votre propre compte.'],
            ]);
        }

        $member->tokens()->delete();
        DB::table('member_invitation_tokens')->where('email', $member->email)->delete();
        $member->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * New temporary password for a member (lost password, email not reaching
     * them): their sessions are closed and they must replace it at login.
     */
    public function temporaryPassword(Request $request, User $member): JsonResponse
    {
        abort_unless($member->is_admin, 404);
        $this->guardFounderAccount($request->user(), $member);

        if ($member->is($request->user())) {
            throw ValidationException::withMessages([
                'password' => ['Changez votre propre mot de passe depuis votre compte.'],
            ]);
        }

        $data = $request->validate([
            'password' => ['required', 'string', User::passwordRule()],
        ], $this->messages());

        $member->forceFill([
            'password'             => Hash::make($data['password']),
            'must_change_password' => true,
            'password_changed_at'  => null,
        ])->save();
        $member->tokens()->delete();
        DB::table('member_invitation_tokens')->where('email', $member->email)->delete();

        return response()->json(['data' => $this->present($member, false)]);
    }

    /**
     * Sends the access email again: a fresh password link (the previous one
     * stops working) and, unless they are already in the channel, a fresh
     * Telegram invitation.
     */
    public function invite(Request $request, User $member): JsonResponse
    {
        abort_unless($member->is_admin, 404);
        // Allowed for a founder's account too: the email goes to their own
        // address only, so whoever clicks never learns their password.

        // Only what is missing: the whole access while the password isn't
        // chosen yet, the Telegram link alone once it is.
        if (! $member->must_change_password) {
            if ($member->telegram_joined_at && ! $member->telegram_left_at) {
                return response()->json([
                    'message' => "Rien à renvoyer : {$member->name} a choisi son mot de passe et reçoit déjà les alertes Telegram.",
                ], 422);
            }
            $sent = $this->sendTelegramOnly($member);
            if ($sent === null) {
                return response()->json([
                    'message' => 'Le bot Telegram est indisponible : aucun lien n\'a pu être préparé.',
                ], 502);
            }
            if (! $sent['email']) {
                return response()->json([
                    'message' => 'L\'e-mail Telegram n\'a pas pu être envoyé'.($sent['error'] ? ' : '.$sent['error'] : '.'),
                ], 502);
            }

            return response()->json([
                'data'             => $this->present($member->fresh(), DB::table('member_invitation_tokens')->where('email', $member->email)->exists()),
                'sent'             => 'telegram',
                'telegram_invited' => true,
            ]);
        }

        $sent = $this->sendAccess($member, $request->user());
        if (! $sent['email']) {
            return response()->json([
                'message' => 'L\'e-mail d\'accès n\'a pas pu être envoyé'.($sent['error'] ? ' : '.$sent['error'] : '.'),
            ], 502);
        }

        return response()->json([
            'data'             => $this->present($member->fresh(), true),
            'sent'             => 'access',
            'telegram_invited' => $sent['telegram'],
        ]);
    }

    // ------------------------------------------------------------------ helpers

    /** Only a founder hands out the founder role. */
    private function guardFounderRole(User $by, string $role): void
    {
        if ($role === 'fondateur' && ! $by->isFounder()) {
            throw ValidationException::withMessages([
                'role' => ['Seul le fondateur peut attribuer le rôle Fondateur.'],
            ]);
        }
    }

    /** A founder's account is managed by a founder only. */
    private function guardFounderAccount(User $by, User $member): void
    {
        if ($member->isFounder() && ! $by->isFounder()) {
            abort(response()->json(['message' => 'Seul le fondateur peut modifier le compte d\'un fondateur.'], 403));
        }
    }

    /**
     * Access email: link to choose a password, and the personal Telegram
     * invitation when the member isn't in the channel yet. The temporary
     * password itself is never written in the email: the superadmin hands it over.
     *
     * @return array{email: bool, error: ?string, telegram: bool}
     */
    private function sendAccess(User $member, User $by): array
    {
        $base = rtrim((string) config('app.url'), '/');
        $token = Password::broker('invitations')->createToken($member);
        $link = $base.'/admin/reinitialiser?'.http_build_query([
            'token'      => $token,
            'email'      => $member->email,
            'invitation' => 1,
        ]);
        $hours = intdiv((int) config('auth.passwords.invitations.expire', 72 * 60), 60);
        $role = User::ROLES[$member->role] ?? $member->role;

        $telegramLink = $this->telegramInvitation($member);
        $inChannel = $member->telegram_joined_at && ! $member->telegram_left_at;

        $lines = [
            "Bonjour {$member->name},",
            '',
            "{$by->name} vous a ouvert un accès à l'espace agence Rene Football (rôle : {$role}).",
            '',
            "Identifiant : {$member->email}",
            ...($member->isFounder() ? [
                // Founder: no temporary password exists, the link is the only way in.
                '',
                'Choisissez votre mot de passe avec ce lien :',
                $link,
                "Ce lien est valable {$hours} heures et ne sert qu'une fois. Vous seul connaîtrez ce mot de passe.",
            ] : [
                "Mot de passe : le mot de passe provisoire que {$by->name} vous a communiqué.",
                '',
                'Pour votre sécurité, choisissez dès maintenant votre propre mot de passe avec ce lien :',
                $link,
                "Ce lien est valable {$hours} heures et ne sert qu'une fois. Si vous vous connectez d'abord avec le mot de passe provisoire, il vous sera demandé de le remplacer.",
            ]),
            '',
            "Connexion : {$base}/admin/login",
        ];
        if ($telegramLink) {
            array_push($lines,
                '',
                'Alertes Telegram de l\'agence : ouvrez ce lien personnel, puis appuyez sur « Démarrer » dans Telegram :',
                $telegramLink,
                'Vous recevrez ainsi les alertes de l\'agence qui concernent votre rôle. Ce lien ne sert qu\'une fois.',
            );
        }
        array_push($lines, '', 'Rene Football');

        [$email, $error] = $this->mail($member, 'Votre accès à l\'espace agence · Rene Football', $lines);

        return ['email' => $email, 'error' => $error, 'telegram' => $telegramLink !== null || $inChannel];
    }

    /**
     * Short email with the personal bot link only, for a member who already
     * chose their password. Null when no link could be made (bot down).
     *
     * @return array{email: bool, error: ?string}|null
     */
    private function sendTelegramOnly(User $member): ?array
    {
        $link = $this->telegramInvitation($member);
        if ($link === null) {
            return null;
        }

        [$email, $error] = $this->mail($member, 'Vos alertes Telegram · Rene Football', [
            "Bonjour {$member->name},",
            '',
            'Recevez les alertes de l\'espace agence Rene Football sur Telegram.',
            'Ouvrez ce lien personnel, puis appuyez sur « Démarrer » dans Telegram :',
            $link,
            '',
            'Vous recevrez ainsi les alertes de l\'agence qui concernent votre rôle. Ce lien ne sert qu\'une fois.',
            '',
            'Rene Football',
        ]);

        return ['email' => $email, 'error' => $error];
    }

    /**
     * Sends a plain-text email; on failure returns the SMTP cause, shown to
     * the superadmin so it can be fixed.
     *
     * @param  string[]  $lines
     * @return array{0: bool, 1: ?string}
     */
    private function mail(User $member, string $subject, array $lines): array
    {
        try {
            Mail::raw(implode("\n", $lines), function ($message) use ($member, $subject) {
                $message->to($member->email, $member->name)->subject($subject);
            });
            return [true, null];
        } catch (Throwable $e) {
            Log::warning('Member email failed', ['user_id' => $member->id, 'error' => $e->getMessage()]);
            return [false, mb_substr(trim(preg_replace('/\s+/', ' ', $e->getMessage())), 0, 240)];
        }
    }

    /**
     * New personal link to the bot (the previous one stops working), or null
     * if the member already linked the bot or Telegram isn't configured.
     */
    private function telegramInvitation(User $member): ?string
    {
        if ($member->telegram_joined_at && ! $member->telegram_left_at) {
            return null;
        }
        $token = Str::random(32);
        $link = app(TelegramNotifier::class)->startLink($token);
        if ($link === null) {
            return null;
        }
        $member->forceFill([
            'telegram_start_token' => $token,
            'telegram_invited_at'  => now(),
        ])->save();

        return $link;
    }

    private function present(User $u, bool $invitationPending): array
    {
        return [
            'id'                 => $u->id,
            'name'               => $u->name,
            'email'              => $u->email,
            'role'               => $u->role,
            'invitation_pending' => $invitationPending,
            'must_change_password' => (bool) $u->must_change_password,
            'password_changed_at'  => $u->password_changed_at?->toIso8601String(),
            'telegram'           => [
                'status'     => match (true) {
                    $u->telegram_joined_at !== null && $u->telegram_left_at === null => 'joined',
                    $u->telegram_left_at !== null                                      => 'left',
                    $u->telegram_invited_at !== null                                   => 'invited',
                    default                                                            => 'none',
                },
                'invited_at' => $u->telegram_invited_at?->toIso8601String(),
                'joined_at'  => $u->telegram_joined_at?->toIso8601String(),
                'left_at'    => $u->telegram_left_at?->toIso8601String(),
            ],
            'created_at'         => $u->created_at?->toIso8601String(),
        ];
    }

    private function messages(): array
    {
        return [
            'name.required'  => 'Indiquez le nom du membre.',
            'email.required' => 'Indiquez l\'adresse e-mail du membre.',
            'email.email'    => 'Adresse e-mail invalide.',
            'email.unique'   => 'Un compte existe déjà avec cette adresse e-mail.',
            'role.required'  => 'Choisissez un rôle.',
            'role.in'        => 'Rôle inconnu.',
            'password.required' => 'Indiquez le mot de passe provisoire.',
            'password.min'      => 'Le mot de passe provisoire doit contenir au moins 10 caractères.',
            'password.letters'  => 'Le mot de passe provisoire doit contenir au moins une lettre.',
            'password.numbers'  => 'Le mot de passe provisoire doit contenir au moins un chiffre.',
        ];
    }
}
