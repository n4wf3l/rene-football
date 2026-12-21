<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\TelegramNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Who gets which alert: everyone (articles, players, birthdays), founder
 * and superadmins (logins), the founder alone (contact forms, support
 * requests). The agency chat counts as a superadmin.
 */
class TelegramAudienceTest extends TestCase
{
    use RefreshDatabase;

    private function chatsFor(string $audience): array
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => true])]);
        app(TelegramNotifier::class)->send('alerte', $audience);
        $chats = collect(Http::recorded())->map(fn ($pair) => (string) $pair[0]['chat_id'])->sort()->values()->all();
        // Reset the recorder between audiences.
        Http::swap(new \Illuminate\Http\Client\Factory());
        return $chats;
    }

    public function test_each_alert_reaches_its_roles_only(): void
    {
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '100']);
        $link = fn (string $role, int $chat) => User::factory()->role($role)->create(['telegram_user_id' => $chat, 'telegram_joined_at' => now()]);
        $link('fondateur', 201);
        $link('superadmin', 202);
        $link('admin', 203);
        $link('scout', 204);
        $link('analyst', 205);
        // Blocked the bot: never.
        User::factory()->role('scout')->create(['telegram_user_id' => 206, 'telegram_joined_at' => now(), 'telegram_left_at' => now()]);

        $this->assertSame(['100', '201', '202', '203', '204', '205'], $this->chatsFor(TelegramNotifier::EVERYONE));
        $this->assertSame(['100', '201', '202'], $this->chatsFor(TelegramNotifier::LEADERS));
        $this->assertSame(['201'], $this->chatsFor(TelegramNotifier::FOUNDER));
    }

    public function test_login_alerts_skip_the_other_roles(): void
    {
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '100']);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => true])]);
        User::factory()->role('scout')->create(['telegram_user_id' => 204, 'telegram_joined_at' => now()]);
        User::factory()->role('superadmin')->create(['email' => 'boss@ex.test', 'password' => 'secret-pass-2026', 'telegram_user_id' => 202, 'telegram_joined_at' => now()]);

        $this->postJson('/api/admin/login', ['email' => 'boss@ex.test', 'password' => 'secret-pass-2026'])->assertOk();
        $this->app->terminate();

        $chats = collect(Http::recorded())->map(fn ($pair) => (string) $pair[0]['chat_id'])->sort()->values()->all();
        $this->assertSame(['100', '202'], $chats);
    }
}
