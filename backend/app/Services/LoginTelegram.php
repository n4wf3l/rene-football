<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Security alerts on the Telegram channel for the back-office:
 *  - every successful login (who, role, when, IP, device);
 *  - a refused login on an existing account (wrong password, or an account
 *    without back-office access), at most once per account and IP every
 *    15 minutes so a typo or a brute-force run does not flood the channel.
 * Attempts on unknown emails stay quiet (the login throttle handles them).
 * The password is never part of any message.
 */
class LoginTelegram
{
    private const FAILED_EVERY_SECONDS = 900;

    public function __construct(private TelegramNotifier $telegram)
    {
    }

    public function succeeded(User $user, Request $request): void
    {
        $this->telegram->sendAfterResponse(implode("\n", [
            "\u{1F510} <b>Connexion au back-office</b>",
            '<b>'.$this->esc($user->name).'</b> · '.$this->esc(User::ROLES[$user->role] ?? (string) $user->role),
            $this->esc($user->email),
            '',
            ...$this->context($request),
        ]), ['event' => 'login', 'user' => $user->id], TelegramNotifier::LEADERS);
    }

    public function refused(User $user, Request $request, string $reason): void
    {
        $key = 'login-refused:'.$user->id.':'.$request->ip();
        if (! Cache::add($key, true, self::FAILED_EVERY_SECONDS)) {
            return;
        }

        $this->telegram->sendAfterResponse(implode("\n", [
            "\u{26A0}\u{FE0F} <b>Connexion refusée</b>",
            '<b>'.$this->esc($user->name).'</b> · '.$this->esc($user->email),
            $this->esc($reason),
            '',
            ...$this->context($request),
            '',
            '<i>Si ce n\'est pas vous, changez le mot de passe de ce compte.</i>',
        ]), ['event' => 'login-refused', 'user' => $user->id], TelegramNotifier::LEADERS);
    }

    /** @return string[] */
    private function context(Request $request): array
    {
        $at = CarbonImmutable::now('Europe/Luxembourg');

        return [
            'Le '.$at->format('d/m/Y').' à '.$at->format('H:i').' (heure de Luxembourg)',
            'IP : '.$this->esc((string) $request->ip()),
            'Appareil : '.$this->esc($this->device((string) $request->userAgent())),
        ];
    }

    /** "Chrome · Windows" from a user agent; "inconnu" when it says nothing usable. */
    private function device(string $ua): string
    {
        $browser = match (true) {
            str_contains($ua, 'Edg/')                                   => 'Edge',
            str_contains($ua, 'OPR/')                                   => 'Opera',
            str_contains($ua, 'Firefox/')                               => 'Firefox',
            str_contains($ua, 'Chrome/') || str_contains($ua, 'CriOS/') => 'Chrome',
            str_contains($ua, 'Safari/')                                => 'Safari',
            default                                                     => null,
        };
        $os = match (true) {
            str_contains($ua, 'iPhone')                               => 'iPhone',
            str_contains($ua, 'iPad')                                 => 'iPad',
            str_contains($ua, 'Android')                              => 'Android',
            str_contains($ua, 'Windows')                              => 'Windows',
            str_contains($ua, 'Mac OS X') || str_contains($ua, 'Macintosh') => 'Mac',
            str_contains($ua, 'Linux')                                => 'Linux',
            default                                                   => null,
        };

        $parts = array_filter([$browser, $os]);

        return $parts ? implode(' · ', $parts) : 'inconnu';
    }

    private function esc(string $text): string
    {
        return htmlspecialchars($text, ENT_NOQUOTES, 'UTF-8');
    }
}
