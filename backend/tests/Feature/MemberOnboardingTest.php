<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TelegramNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A new member gets a personal Telegram invitation in their access email,
 * and the Members page shows whether they chose their password and joined
 * the channel (reported by the bot webhook).
 */
class MemberOnboardingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '-1001234']);
        Mail::fake();
        $n = 0;
        Http::fake(function (HttpRequest $request) use (&$n) {
            if (str_contains($request->url(), 'createChatInviteLink')) {
                $n++;
                return Http::response(['ok' => true, 'result' => ['invite_link' => "https://t.me/+lien$n"]]);
            }
            return Http::response(['ok' => true, 'result' => true]);
        });
        Sanctum::actingAs(User::factory()->admin()->role('superadmin')->create());
    }

    private function webhook(array $update, ?string $secret = null)
    {
        return $this->postJson('/api/telegram/webhook', $update, [
            'X-Telegram-Bot-Api-Secret-Token' => $secret ?? app(TelegramNotifier::class)->webhookSecret(),
        ]);
    }

    private function chatMember(string $status, int $userId = 555, ?string $link = null, string $chat = '-1001234'): array
    {
        return ['chat_member' => array_filter([
            'chat'            => ['id' => (int) $chat],
            'new_chat_member' => ['status' => $status, 'user' => ['id' => $userId]],
            'invite_link'     => $link ? ['invite_link' => $link] : null,
        ])];
    }

    private function memberRow(string $email): array
    {
        return collect($this->getJson('/api/admin/members')->assertOk()->json('data'))->firstWhere('email', $email);
    }

    public function test_the_new_member_is_invited_to_the_channel_and_the_list_follows_them(): void
    {
        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated()
            ->assertJsonPath('email_sent', true)
            ->assertJsonPath('telegram_invited', true)
            ->assertJsonPath('data.telegram.status', 'invited');

        Http::assertSent(fn (HttpRequest $r) => str_contains($r->url(), 'createChatInviteLink')
            && $r['chat_id'] === '-1001234' && $r['member_limit'] === 1);
        $this->assertDatabaseHas('users', ['email' => 'nina@ex.test', 'telegram_invite_link' => 'https://t.me/+lien1']);
        $this->assertNull($this->memberRow('nina@ex.test')['password_changed_at']);

        // Forged calls and other chats are ignored.
        $this->webhook($this->chatMember('member', 555, 'https://t.me/+lien1'), 'faux')->assertForbidden();
        $this->webhook($this->chatMember('member', 555, 'https://t.me/+lien1', '-999'))->assertOk();
        $this->assertSame('invited', $this->memberRow('nina@ex.test')['telegram']['status']);

        // Joins with her personal link, leaves, comes back.
        $this->webhook($this->chatMember('member', 555, 'https://t.me/+lien1'))->assertOk();
        $row = $this->memberRow('nina@ex.test');
        $this->assertSame('joined', $row['telegram']['status']);
        $this->assertNotNull($row['telegram']['joined_at']);

        $this->webhook($this->chatMember('left', 555))->assertOk();
        $this->assertSame('left', $this->memberRow('nina@ex.test')['telegram']['status']);

        $this->webhook($this->chatMember('member', 555))->assertOk();
        $this->assertSame('joined', $this->memberRow('nina@ex.test')['telegram']['status']);

        // She chooses her own password: the list shows it.
        $nina = User::where('email', 'nina@ex.test')->first();
        Sanctum::actingAs($nina);
        $this->postJson('/api/admin/password', [
            'current_password' => 'Provisoire2026', 'password' => 'MonVrai2026x', 'password_confirmation' => 'MonVrai2026x',
        ])->assertOk();
        Sanctum::actingAs(User::where('role', 'superadmin')->first());
        $row = $this->memberRow('nina@ex.test');
        $this->assertFalse($row['must_change_password']);
        $this->assertNotNull($row['password_changed_at']);
    }

    public function test_sending_the_access_again_replaces_the_telegram_link(): void
    {
        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated();
        $nina = User::where('email', 'nina@ex.test')->first();

        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()->assertJsonPath('telegram_invited', true);

        Http::assertSent(fn (HttpRequest $r) => str_contains($r->url(), 'revokeChatInviteLink') && $r['invite_link'] === 'https://t.me/+lien1');
        $this->assertSame('https://t.me/+lien2', $nina->fresh()->telegram_invite_link);

        // The old link no longer counts; the new one does.
        $this->webhook($this->chatMember('member', 555, 'https://t.me/+lien1'))->assertOk();
        $this->assertSame('invited', $this->memberRow('nina@ex.test')['telegram']['status']);
        $this->webhook($this->chatMember('member', 555, 'https://t.me/+lien2'))->assertOk();
        $this->assertSame('joined', $this->memberRow('nina@ex.test')['telegram']['status']);

        // Already in the channel: no new link.
        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()->assertJsonPath('telegram_invited', true);
        Http::assertSentCount(3); // 2 links + 1 revoke, no third link
    }
}
