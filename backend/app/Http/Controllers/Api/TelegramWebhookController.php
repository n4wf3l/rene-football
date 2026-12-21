<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TelegramNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Receives the bot's updates, as in the DKFC project:
 *  - "/start <token>" from a member's personal link (access email): their
 *    private chat is linked and receives the agency alerts from now on; the
 *    token is cleared so a forwarded email can't be reused;
 *  - a member blocking the bot (my_chat_member "kicked"): marked as left;
 *    pressing Start again later links them back.
 * Telegram proves it is the caller with the X-Telegram-Bot-Api-Secret-Token
 * header set when the webhook was registered (TelegramNotifier::registerWebhook).
 * Always answers 200 to a genuine call, otherwise Telegram keeps retrying.
 */
class TelegramWebhookController extends Controller
{
    public function handle(Request $request, TelegramNotifier $telegram): JsonResponse
    {
        $secret = (string) $request->header('X-Telegram-Bot-Api-Secret-Token', '');
        if (! $telegram->isConfigured() || ! hash_equals($telegram->webhookSecret(), $secret)) {
            return response()->json(['ok' => false], 403);
        }

        if (is_array($message = $request->input('message'))) {
            $this->onMessage($message, $telegram);
        } elseif (is_array($change = $request->input('my_chat_member'))) {
            $this->onBlockChange($change);
        }

        return response()->json(['ok' => true]);
    }

    private function onMessage(array $message, TelegramNotifier $telegram): void
    {
        $chatId = $message['chat']['id'] ?? null;
        $text = trim((string) ($message['text'] ?? ''));
        if (! $chatId || ($message['chat']['type'] ?? '') !== 'private' || ! str_starts_with($text, '/start')) {
            return;
        }

        $linked = User::where('telegram_user_id', $chatId)->first();

        if (preg_match('/^\/start\s+([A-Za-z0-9]{16,64})$/', $text, $m)) {
            $member = User::where('telegram_start_token', $m[1])->where('is_admin', true)->first();
            if ($member) {
                $member->forceFill([
                    'telegram_user_id'     => $chatId,
                    'telegram_joined_at'   => now(),
                    'telegram_left_at'     => null,
                    'telegram_start_token' => null,
                ])->save();
                $telegram->sendTo($chatId, 'Bonjour '.e($member->name).' 👋'."\n\n"
                    .'Vous êtes relié à l\'espace agence Rene Football : vous recevrez ici ses alertes '
                    .'(demandes, questionnaires, connexions au back-office).');
                return;
            }
            if (! $linked) {
                $telegram->sendTo($chatId, 'Ce lien n\'est pas reconnu ou a déjà servi. Demandez un nouvel accès à l\'agence Rene Football.');
                return;
            }
        }

        if ($linked) {
            // Back after blocking the bot, or a plain /start: linked again.
            $linked->forceFill(['telegram_joined_at' => $linked->telegram_left_at ? now() : ($linked->telegram_joined_at ?? now()), 'telegram_left_at' => null])->save();
            $telegram->sendTo($chatId, 'Vous êtes bien relié à l\'espace agence Rene Football : les alertes arrivent ici.');
            return;
        }

        $telegram->sendTo($chatId, 'Ce bot est réservé à l\'équipe Rene Football. Ouvrez le lien personnel reçu dans votre e-mail d\'accès.');
    }

    private function onBlockChange(array $change): void
    {
        $chatId = $change['chat']['id'] ?? null;
        $status = $change['new_chat_member']['status'] ?? null;
        if (! $chatId || ($change['chat']['type'] ?? '') !== 'private' || $status !== 'kicked') {
            return;
        }
        User::where('telegram_user_id', $chatId)->whereNull('telegram_left_at')->update(['telegram_left_at' => now()]);
    }
}
