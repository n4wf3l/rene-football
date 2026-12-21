<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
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

    public function isConfigured(): bool
    {
        return $this->token() !== '' && $this->chatId() !== '';
    }

    /**
     * Sends an HTML-formatted alert to the agency chat and to every member
     * who linked the bot (pressed Start on their personal link); true when
     * the agency chat got it.
     */
    public function send(string $html): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        $sent = $this->sendTo($this->chatId(), $html);
        foreach ($this->memberChats() as $chatId) {
            if ($chatId !== $this->chatId()) {
                $this->sendTo($chatId, $html);
            }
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

    /** Private chats of the members who linked the bot and haven't blocked it. */
    private function memberChats(): array
    {
        try {
            return User::query()
                ->where('is_admin', true)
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
    public function sendAfterResponse(string $html, array $logContext = []): void
    {
        $done = false;
        app()->terminating(function () use (&$done, $html, $logContext) {
            if ($done) {
                return;
            }
            $done = true;
            try {
                $this->send($html);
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
