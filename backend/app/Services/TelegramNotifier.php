<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Sends messages from the "ReneFootball" Telegram bot to the agency chat.
 *
 * Configuration (.env, written by the deploy from GitHub Secrets):
 *   TELEGRAM_BOT_TOKEN — token given by @BotFather when the bot is created;
 *   TELEGRAM_CHAT_ID   — the chat that receives the messages (a group the
 *                        bot was added to, or a private chat with René).
 *                        `php artisan telegram:chats` lists the candidates.
 * Without both values nothing is sent and nothing fails.
 *
 * Each back-office member gets a personal link to the bot (startLink, as in
 * the DKFC project); pressing Start links their private chat and they get
 * the same alerts. Telegram reports it to the webhook (/api/telegram/webhook,
 * registered at each deploy by the maintenance bootstrap). While a webhook
 * is set, getUpdates is refused: `php artisan telegram:chats` only helps
 * before the first deploy.
 */
class TelegramNotifier
{
    private const API = 'https://api.telegram.org/bot';

    /**
     * Who gets an alert. The agency chat (TELEGRAM_CHAT_ID) counts as a
     * superadmin: it never gets the founder-only alerts.
     *   EVERYONE — the agency chat and every linked member (articles,
     *              players, birthdays);
     *   LEADERS  — the agency chat, linked founders and superadmins (logins);
     *   FOUNDER  — linked founders only (contact forms, support requests).
     */
    public const EVERYONE = 'everyone';
    public const LEADERS = 'leaders';
    public const FOUNDER = 'founder';

    private const AUDIENCE_ROLES = [
        self::EVERYONE => null,
        self::LEADERS  => ['fondateur', 'superadmin'],
        self::FOUNDER  => ['fondateur'],
    ];

    public function isConfigured(): bool
    {
        return $this->token() !== '' && $this->chatId() !== '';
    }

    /**
     * Sends an HTML-formatted alert to its audience (see EVERYONE, LEADERS,
     * FOUNDER): the agency chat when it is included, and the members who
     * linked the bot (pressed Start on their personal link) with a role in
     * it. True when at least one chat got it.
     */
    public function send(string $html, string $audience = self::EVERYONE): bool
    {
        if (! $this->isConfigured() || ! array_key_exists($audience, self::AUDIENCE_ROLES)) {
            return false;
        }

        $chats = $audience === self::FOUNDER ? [] : [$this->chatId()];
        foreach ($this->memberChats(self::AUDIENCE_ROLES[$audience]) as $chatId) {
            $chats[] = $chatId;
        }

        $sent = false;
        foreach (array_unique($chats) as $chatId) {
            $sent = $this->sendTo($chatId, $html) || $sent;
        }
        return $sent;
    }

    /** One message to one chat; true when Telegram accepted it. */
    public function sendTo(int|string $chatId, string $html): bool
    {
        if ($this->token() === '') {
            return false;
        }

        try {
            $response = Http::asJson()->timeout(10)->post(self::API.$this->token().'/sendMessage', [
                'chat_id'                  => $chatId,
                'text'                     => $html,
                'parse_mode'               => 'HTML',
                'disable_web_page_preview' => true,
            ]);
            if (! $response->successful() || ! $response->json('ok')) {
                Log::warning('Telegram message refused', ['status' => $response->status(), 'body' => $response->json('description')]);
                return false;
            }
            return true;
        } catch (Throwable $e) {
            Log::warning('Telegram message failed', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Private chats of the members who linked the bot and haven't blocked it,
     * limited to some roles (null: everyone).
     *
     * @param  string[]|null  $roles
     */
    private function memberChats(?array $roles = null): array
    {
        try {
            return User::query()
                ->where('is_admin', true)
                ->when($roles !== null, fn ($q) => $q->whereIn('role', $roles))
                ->whereNotNull('telegram_user_id')
                ->whereNotNull('telegram_joined_at')
                ->whereNull('telegram_left_at')
                ->pluck('telegram_user_id')
                ->map(fn ($id) => (string) $id)
                ->unique()
                ->values()
                ->all();
        } catch (Throwable $e) {
            return [];
        }
    }

    /**
     * Sends once the HTTP response is on its way, so a slow or broken
     * Telegram never delays nor fails the request that triggered it.
     * Each message goes out once, even if the application handles several
     * requests (tests) and runs its terminating callbacks again.
     */
    public function sendAfterResponse(string $html, array $logContext = [], string $audience = self::EVERYONE): void
    {
        $done = false;
        app()->terminating(function () use (&$done, $html, $logContext, $audience) {
            if ($done) {
                return;
            }
            $done = true;
            try {
                $this->send($html, $audience);
            } catch (Throwable $e) {
                Log::warning('Telegram deferred message failed', $logContext + ['error' => $e->getMessage()]);
            }
        });
    }

    /**
     * Personal link that opens the bot and sends it "/start <token>"
     * (t.me/<bot>?start=<token>), or null when the bot isn't configured.
     */
    public function startLink(string $token): ?string
    {
        $username = $this->botUsername();
        return $username ? "https://t.me/{$username}?start={$token}" : null;
    }

    /**
     * Gives the member a new single-use start token (the previous link stops
     * working) and returns their personal link, or null when the bot isn't
     * configured.
     */
    public function issueStartLink(User $member): ?string
    {
        $token = Str::random(32);
        $link = $this->startLink($token);
        if ($link === null) {
            return null;
        }
        $member->forceFill([
            'telegram_start_token' => $token,
            'telegram_invited_at'  => now(),
        ])->save();

        return $link;
    }

    /** The bot's @username (getMe), remembered for a day. */
    public function botUsername(): ?string
    {
        if ($this->token() === '') {
            return null;
        }
        try {
            $username = Cache::remember('telegram-bot-username', now()->addDay(), function () {
                return Http::timeout(10)->get(self::API.$this->token().'/getMe')->json('result.username') ?: null;
            });
            return is_string($username) && $username !== '' ? $username : null;
        } catch (Throwable $e) {
            Log::warning('Telegram getMe failed', ['error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Points the bot's updates (messages, blocks) to $url: members press
     * Start on their personal link, Telegram tells the site.
     *
     * @return array<string, mixed>
     */
    public function registerWebhook(string $url): array
    {
        if (! $this->isConfigured()) {
            return ['ok' => true, 'action' => 'skipped (telegram not configured)'];
        }
        $set = Http::asJson()->timeout(10)->post(self::API.$this->token().'/setWebhook', [
            'url'             => $url,
            'secret_token'    => $this->webhookSecret(),
            'allowed_updates' => ['message', 'my_chat_member'],
        ]);

        return [
            'ok'           => (bool) $set->json('ok'),
            'webhook'      => $set->json('description'),
            'bot_username' => $this->botUsername(),
            'linked'       => count($this->memberChats()),
        ];
    }

    /** Header Telegram sends back on every webhook call (derived from the token). */
    public function webhookSecret(): string
    {
        return hash_hmac('sha256', 'rene-telegram-webhook', $this->token());
    }

    /**
     * Chats that recently wrote to the bot or added it (getUpdates), to find
     * the TELEGRAM_CHAT_ID. Only needs the token.
     *
     * @return array<int, array{id: int|string, type: string, title: string}>
     */
    public function recentChats(): array
    {
        if ($this->token() === '') {
            return [];
        }
        $updates = Http::timeout(10)->get(self::API.$this->token().'/getUpdates')->json('result') ?? [];

        $chats = [];
        foreach ($updates as $update) {
            foreach (['message', 'channel_post', 'my_chat_member', 'edited_message'] as $key) {
                $chat = $update[$key]['chat'] ?? null;
                if ($chat) {
                    $chats[$chat['id']] = [
                        'id'    => $chat['id'],
                        'type'  => $chat['type'] ?? '?',
                        'title' => $chat['title'] ?? trim(($chat['first_name'] ?? '').' '.($chat['last_name'] ?? '')),
                    ];
                }
            }
        }
        return array_values($chats);
    }

    private function token(): string
    {
        return (string) config('services.telegram.bot_token', '');
    }

    private function chatId(): string
    {
        return (string) config('services.telegram.chat_id', '');
    }
}
