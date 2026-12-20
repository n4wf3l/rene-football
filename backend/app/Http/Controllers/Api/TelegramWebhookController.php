<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TelegramNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Receives the bot's chat_member updates for the agency channel, so the
 * Members page shows who joined with their personal invitation link and who
 * left. Telegram proves it is the caller with the X-Telegram-Bot-Api-Secret-Token
 * header set when the webhook was registered (TelegramNotifier::registerWebhook).
 * Always answers 200 to a genuine call, otherwise Telegram keeps retrying.
 */
class TelegramWebhookController extends Controller
{
    private const PRESENT = ['member', 'administrator', 'creator', 'restricted'];

    public function handle(Request $request, TelegramNotifier $telegram): JsonResponse
    {
        $secret = (string) $request->header('X-Telegram-Bot-Api-Secret-Token', '');
        if (! $telegram->isConfigured() || ! hash_equals($telegram->webhookSecret(), $secret)) {
            return response()->json(['ok' => false], 403);
        }

        $update = $request->input('chat_member');
        if (! is_array($update) || ! $telegram->chatIdMatches($update['chat']['id'] ?? '')) {
            return response()->json(['ok' => true]);
        }

        $telegramUserId = $update['new_chat_member']['user']['id'] ?? null;
        $status = $update['new_chat_member']['status'] ?? null;
        $link = $update['invite_link']['invite_link'] ?? null;
        if (! $telegramUserId || ! $status) {
            return response()->json(['ok' => true]);
        }

        if (in_array($status, self::PRESENT, true)) {
            // Joined: with their personal link, or back again later.
            $member = ($link ? User::where('telegram_invite_link', $link)->first() : null)
                ?? User::where('telegram_user_id', $telegramUserId)->first();
            if ($member && ! ($member->telegram_joined_at && ! $member->telegram_left_at)) {
                $member->forceFill([
                    'telegram_user_id'   => $telegramUserId,
                    'telegram_joined_at' => now(),
                    'telegram_left_at'   => null,
                ])->save();
            }
        } elseif (in_array($status, ['left', 'kicked'], true)) {
            User::where('telegram_user_id', $telegramUserId)
                ->whereNull('telegram_left_at')
                ->update(['telegram_left_at' => now()]);
        }

        return response()->json(['ok' => true]);
    }
}
