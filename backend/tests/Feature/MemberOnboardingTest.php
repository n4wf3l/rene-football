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
 * As in the DKFC project: the access email carries a personal link to the
 * bot; pressing Start links the member's private chat, which then gets the
 * agency alerts. The Members page shows who linked the bot.
 */
class MemberOnboardingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '111']);
        Mail::fake();
        Http::fake([
            'api.telegram.org/*/getMe' => Http::response(['ok' => true, 'result' => ['username' => 'ReneFootballBot']]),
            'api.telegram.org/*'       => Http::response(['ok' => true, 'result' => true]),
        ]);
        Sanctum::actingAs(User::factory()->admin()->role('superadmin')->create());
    }

    private function webhook(array $update, ?string $secret = null)
    {
        return $this->postJson('/api/telegram/webhook', $update, [
            'X-Telegram-Bot-Api-Secret-Token' => $secret ?? app(TelegramNotifier::class)->webhookSecret(),
        ]);
    }

    private function start(string $text, int $chatId = 555): array
    {
        return ['message' => ['chat' => ['id' => $chatId, 'type' => 'private'], 'text' => $text]];
    }

    private function memberRow(string $email): array
    {
        return collect($this->getJson('/api/admin/members')->assertOk()->json('data'))->firstWhere('email', $email);
    }

    private function sentTo(int|string $chatId, string $needle): bool
    {
        return Http::recorded(fn (HttpRequest $r) => str_contains($r->url(), 'sendMessage')
            && (string) $r['chat_id'] === (string) $chatId && str_contains($r['text'], $needle))->isNotEmpty();
    }

    public function test_the_member_presses_start_and_gets_the_alerts(): void
    {
        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated()
            ->assertJsonPath('email_sent', true)
            ->assertJsonPath('telegram_invited', true)
            ->assertJsonPath('data.telegram.status', 'invited');

        $token = User::where('email', 'nina@ex.test')->value('telegram_start_token');
        $this->assertSame(32, strlen($token));

        // Forged calls are refused; an unknown link is answered politely.
        $this->webhook($this->start("/start $token"), 'faux')->assertForbidden();
        $this->webhook($this->start('/start '.str_repeat('x', 32), 999))->assertOk();
        $this->assertTrue($this->sentTo(999, 'pas reconnu'));
        $this->assertSame('invited', $this->memberRow('nina@ex.test')['telegram']['status']);

        // Start with her personal link: linked, welcomed, token used up.
        $this->webhook($this->start("/start $token"))->assertOk();
        $this->assertTrue($this->sentTo(555, 'Bonjour Nina Scout'));
        $this->assertSame('joined', $this->memberRow('nina@ex.test')['telegram']['status']);
        $this->assertNull(User::where('email', 'nina@ex.test')->value('telegram_start_token'));

        // Someone else trying the same link later gets nothing.
        $this->webhook($this->start("/start $token", 777))->assertOk();
        $this->assertTrue($this->sentTo(777, 'pas reconnu'));

        // Alerts now reach the agency chat and Nina.
        app(TelegramNotifier::class)->send('🔐 Alerte test');
        $this->assertTrue($this->sentTo(111, 'Alerte test'));
        $this->assertTrue($this->sentTo(555, 'Alerte test'));

        // She blocks the bot: left, no more alerts. Start again: back.
        $this->webhook(['my_chat_member' => ['chat' => ['id' => 555, 'type' => 'private'], 'new_chat_member' => ['status' => 'kicked']]])->assertOk();
        $this->assertSame('left', $this->memberRow('nina@ex.test')['telegram']['status']);
        app(TelegramNotifier::class)->send('Deuxième alerte');
        $this->assertFalse($this->sentTo(555, 'Deuxième alerte'));

        $this->webhook($this->start('/start'))->assertOk();
        $this->assertSame('joined', $this->memberRow('nina@ex.test')['telegram']['status']);
    }

    public function test_sending_the_access_again_replaces_the_link(): void
    {
        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated();
        $nina = User::where('email', 'nina@ex.test')->first();
        $first = $nina->telegram_start_token;

        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()->assertJsonPath('telegram_invited', true);
        $second = $nina->fresh()->telegram_start_token;
        $this->assertNotSame($first, $second);

        $this->webhook($this->start("/start $first"))->assertOk();
        $this->assertSame('invited', $this->memberRow('nina@ex.test')['telegram']['status']);
        $this->webhook($this->start("/start $second"))->assertOk();
        $this->assertSame('joined', $this->memberRow('nina@ex.test')['telegram']['status']);

        // Already linked: no new link is made.
        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()->assertJsonPath('telegram_invited', true);
        $this->assertNull($nina->fresh()->telegram_start_token);
    }

    public function test_the_envelope_sends_only_what_is_missing(): void
    {
        $nina = User::factory()->admin()->role('scout')->create(['email' => 'nina@ex.test', 'name' => 'Nina Scout', 'must_change_password' => false]);

        // Password already chosen: a short Telegram email, nothing about passwords.
        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()
            ->assertJsonPath('sent', 'telegram')
            ->assertJsonPath('data.telegram.status', 'invited');
        $this->assertNotNull($nina->fresh()->telegram_start_token);
        $this->assertDatabaseMissing('member_invitation_tokens', ['email' => 'nina@ex.test']);

        // Linked too: nothing left to send.
        $this->webhook($this->start('/start '.$nina->fresh()->telegram_start_token))->assertOk();
        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertStatus(422)
            ->assertJsonPath('message', 'Rien à renvoyer : Nina Scout a choisi son mot de passe et reçoit déjà les alertes Telegram.');

        // Password still to choose: the whole access email.
        $nina->forceFill(['must_change_password' => true])->save();
        $this->postJson("/api/admin/members/{$nina->id}/invitation")->assertOk()->assertJsonPath('sent', 'access');
        $this->assertDatabaseHas('member_invitation_tokens', ['email' => 'nina@ex.test']);
    }

    public function test_a_member_links_their_own_telegram_without_email(): void
    {
        $me = User::where('role', 'superadmin')->first();
        $link = $this->postJson('/api/admin/telegram-link')->assertOk()->json('link');
        $this->assertStringStartsWith('https://t.me/ReneFootballBot?start=', $link);
        Mail::assertNothingSent();

        $this->webhook($this->start('/start '.substr($link, strlen('https://t.me/ReneFootballBot?start='))))->assertOk();
        $this->assertNotNull($me->fresh()->telegram_joined_at);
        $this->assertSame('joined', $this->memberRow($me->email)['telegram']['status']);

        config(['services.telegram.bot_token' => '']);
        $this->postJson('/api/admin/telegram-link')->assertStatus(502);
    }

    public function test_the_password_column_follows_the_member(): void
    {
        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated();
        $this->assertNull($this->memberRow('nina@ex.test')['password_changed_at']);

        $superadmin = User::where('role', 'superadmin')->first();
        Sanctum::actingAs(User::where('email', 'nina@ex.test')->first());
        $this->postJson('/api/admin/password', [
            'current_password' => 'Provisoire2026', 'password' => 'MonVrai2026x', 'password_confirmation' => 'MonVrai2026x',
        ])->assertOk();
        Sanctum::actingAs($superadmin);

        $row = $this->memberRow('nina@ex.test');
        $this->assertFalse($row['must_change_password']);
        $this->assertNotNull($row['password_changed_at']);
    }
}
