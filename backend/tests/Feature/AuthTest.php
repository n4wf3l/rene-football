<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_telegram_channel_hears_about_every_back_office_login(): void
    {
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '-1001234']);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => []])]);
        $texts = fn () => collect(Http::recorded())->map(fn ($pair) => $pair[0]['text'])->values();
        $chrome = ['User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'];

        User::factory()->admin()->create([
            'name' => 'René <Jacob>', 'email' => 'rene@rene-football.test', 'password' => bcrypt('secret1234'), 'role' => 'superadmin',
        ]);

        $this->postJson('/api/admin/login', ['email' => 'rene@rene-football.test', 'password' => 'secret1234'], $chrome)->assertOk();
        $this->assertCount(1, $texts());
        $this->assertStringContainsString('Connexion au back-office', $texts()[0]);
        $this->assertStringContainsString('René &lt;Jacob&gt;', $texts()[0]);
        $this->assertStringContainsString('Superadmin', $texts()[0]);
        $this->assertStringContainsString('Chrome · Windows', $texts()[0]);
        $this->assertStringContainsString('IP : 127.0.0.1', $texts()[0]);
        $this->assertStringNotContainsString('secret1234', $texts()[0]);

        // Wrong password: one warning, then quiet for 15 minutes from that IP.
        $this->postJson('/api/admin/login', ['email' => 'rene@rene-football.test', 'password' => 'wrong-guess-1'])->assertStatus(422);
        $this->postJson('/api/admin/login', ['email' => 'rene@rene-football.test', 'password' => 'wrong-guess-2'])->assertStatus(422);
        $this->assertCount(2, $texts());
        $this->assertStringContainsString('Connexion refusée', $texts()[1]);
        $this->assertStringContainsString('Mot de passe incorrect', $texts()[1]);
        $this->assertStringNotContainsString('wrong-guess', $texts()[1]);

        // Unknown email: nothing posted.
        $this->postJson('/api/admin/login', ['email' => 'nobody@example.com', 'password' => 'x'])->assertStatus(422);
        $this->assertCount(2, $texts());
    }

    public function test_admin_login_succeeds_with_valid_credentials(): void
    {
        $user = User::factory()->admin()->create([
            'email' => 'admin@rene-football.test',
            'password' => bcrypt('secret1234'),
        ]);

        $response = $this->postJson('/api/admin/login', [
            'email' => 'admin@rene-football.test',
            'password' => 'secret1234',
        ]);

        $response->assertOk()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'is_admin']])
            ->assertJsonPath('user.email', 'admin@rene-football.test')
            ->assertJsonPath('user.is_admin', true);

        $this->assertNotEmpty($response->json('token'));
        $this->assertDatabaseHas('personal_access_tokens', [
            'tokenable_id' => $user->id,
            'name' => 'admin-spa',
        ]);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->admin()->create([
            'email' => 'admin@rene-football.test',
            'password' => bcrypt('correct'),
        ]);

        $this->postJson('/api/admin/login', [
            'email' => 'admin@rene-football.test',
            'password' => 'wrong',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_fails_with_unknown_email(): void
    {
        $this->postJson('/api/admin/login', [
            'email' => 'nobody@example.com',
            'password' => 'whatever',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_rejects_non_admin_users(): void
    {
        User::factory()->create([
            'email' => 'user@rene-football.test',
            'password' => bcrypt('secret1234'),
            'is_admin' => false,
        ]);

        $this->postJson('/api/admin/login', [
            'email' => 'user@rene-football.test',
            'password' => 'secret1234',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_validates_required_fields(): void
    {
        $this->postJson('/api/admin/login', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/admin/me')->assertStatus(401);
    }

    public function test_me_returns_user_payload_when_authenticated(): void
    {
        $user = User::factory()->admin()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/me')
            ->assertOk()
            ->assertJson([
                'id' => $user->id,
                'email' => $user->email,
                'is_admin' => true,
            ]);
    }

    public function test_logout_deletes_the_current_token(): void
    {
        $user = User::factory()->admin()->create();
        $token = $user->createToken('admin-spa', ['admin'])->plainTextToken;

        $this->assertDatabaseHas('personal_access_tokens', [
            'tokenable_id' => $user->id,
            'name' => 'admin-spa',
        ]);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/admin/logout')
            ->assertOk()
            ->assertJson(['ok' => true]);

        // Token row is gone — subsequent requests from any client would 401.
        $this->assertDatabaseMissing('personal_access_tokens', [
            'tokenable_id' => $user->id,
            'name' => 'admin-spa',
        ]);
    }

    public function test_admin_middleware_blocks_non_admin_authenticated_users(): void
    {
        $user = User::factory()->create(['is_admin' => false]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/me')
            ->assertStatus(403);
    }

    /* ---- Security hardening (added post-audit) ---- */

    public function test_login_rate_limits_ip_after_10_attempts_per_minute(): void
    {
        \Illuminate\Support\Facades\RateLimiter::clear('ip:127.0.0.1');

        // 10 legitimate 422s allowed…
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/admin/login', [
                'email' => "attacker{$i}@example.com",
                'password' => 'wrong',
            ])->assertStatus(422);
        }

        // 11th within the same minute → 429.
        $this->postJson('/api/admin/login', [
            'email' => 'attacker11@example.com',
            'password' => 'wrong',
        ])->assertStatus(429);
    }

    public function test_login_rate_limits_per_email_after_5_attempts(): void
    {
        \Illuminate\Support\Facades\RateLimiter::clear('email:target@example.com');
        \Illuminate\Support\Facades\RateLimiter::clear('ip:127.0.0.1');

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/admin/login', [
                'email' => 'target@example.com',
                'password' => "wrong{$i}",
            ])->assertStatus(422);
        }

        $this->postJson('/api/admin/login', [
            'email' => 'target@example.com',
            'password' => 'wrong-again',
        ])->assertStatus(429);
    }
}
