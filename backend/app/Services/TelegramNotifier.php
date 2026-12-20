<?php

namespace App\Services;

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
 * The bot is an administrator of the chat: it creates a personal invitation
 * link for each new back-office member, and Telegram reports who joined to
 * the webhook (/api/telegram/webhook, registered at each deploy by the
 * maintenance bootstrap). While a webhook is set, getUpdates is refused:
 * `php artisan telegram:chats` only helps before the first deploy.
 */
class TelegramNotifier
{
    private const API = 'https://api.telegram.org/bot';

    public function isConfigured(): bool
    {
        return $this->token() !== '' && $this->chatId() !== '';
    }

    /** Sends an HTML-formatted message; true when Telegram accepted it. */
    public function send(string $html): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        try {
            $response = Http::asJson()->timeout(10)->post(self::API.$this->token().'/sendMessage', [
                'chat_id'                  => $this->chatId(),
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
     * One-person invitation link to the chat (Telegram createChatInviteLink),
     * or null when the bot can't create it (not configured, not an admin
     * allowed to invite). $name is shown to the chat admins in Telegram.
     */
    public function createInviteLink(string $name, int $validDays = 30): ?string
    {
        if (! $this->isConfigured()) {
            return null;
        }
        try {
            $response = Http::asJson()->timeout(10)->post(self::API.$this->token().'/createChatInviteLink', [
                'chat_id'      => $this->chatId(),
                'name'         => mb_substr($name, 0, 32),
                'member_limit' => 1,
                'expire_date'  => now()->addDays($validDays)->getTimestamp(),
            ]);
            $link = $response->json('result.invite_link');
            if (! $response->successful() || ! is_string($link)) {
                Log::warning('Telegram invite link refused', ['status' => $response->status(), 'body' => $response->json('description')]);
                return null;
            }
            return $link;
        } catch (Throwable $e) {
            Log::warning('Telegram invite link failed', ['error' => $e->getMessage()]);
            return null;
        }
    }

    /** Disables a link sent earlier (a new one replaces it). */
    public function revokeInviteLink(string $link): void
    {
        if (! $this->isConfigured()) {
            return;
        }
        try {
            Http::asJson()->timeout(10)->post(self::API.$this->token().'/revokeChatInviteLink', [
                'chat_id'     => $this->chatId(),
                'invite_link' => $link,
            ]);
        } catch (Throwable $e) {
            Log::info('Telegram invite link not revoked', ['error' => $e->getMessage()]);
        }
    }

    /**
     * Points Telegram's chat_member updates (joins and departures) to $url.
     * Returns a small report for the deploy log, including whether the bot
     * may create invitation links.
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
            'allowed_updates' => ['chat_member'],
        ]);
        $me = Http::timeout(10)->get(self::API.$this->token().'/getMe')->json('result.id');
        $rights = $me
            ? Http::timeout(10)->get(self::API.$this->token().'/getChatMember', ['chat_id' => $this->chatId(), 'user_id' => $me])->json('result')
            : null;

        return [
            'ok'               => (bool) $set->json('ok'),
            'webhook'          => $set->json('description'),
            'bot_status'       => $rights['status'] ?? null,
            'can_invite_users' => ($rights['status'] ?? null) === 'creator' || (bool) ($rights['can_invite_users'] ?? false),
        ];
    }

    /** Header Telegram sends back on every webhook call (derived from the token). */
    public function webhookSecret(): string
    {
        return hash_hmac('sha256', 'rene-telegram-webhook', $this->token());
    }

    public function chatIdMatches(int|string $chatId): bool
    {
        return $this->chatId() !== '' && (string) $chatId === $this->chatId();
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
